import { Prisma, type WalletMutationType } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { D } from "@/lib/money";
import { prisma } from "@/lib/prisma";

type Tx = Prisma.TransactionClient;

type MutationInput = {
  userId: string;
  amount: Prisma.Decimal | number | string;
  type: WalletMutationType;
  description: string;
  referenceType?: string;
  referenceId?: string;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Row-level lock: SELECT ... FOR UPDATE on the wallet row.
 * MUST be called inside prisma.$transaction so the lock is held until commit.
 */
export async function lockWallet(tx: Tx, userId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string; balance: string }>>`
    SELECT "id", "balance"::text AS "balance"
    FROM "Wallet"
    WHERE "userId" = ${userId}
    FOR UPDATE
  `;
  if (!rows[0]) {
    throw new ApiError(404, "WALLET_NOT_FOUND", "Dompet pengguna tidak ditemukan.");
  }
  return {
    id: rows[0].id,
    balance: new Prisma.Decimal(rows[0].balance),
  };
}

async function applyMutation(
  tx: Tx,
  input: MutationInput,
  currentBalance: Prisma.Decimal,
  walletId: string
) {
  const amount = D(input.amount);
  if (amount.isZero()) {
    throw new ApiError(400, "INVALID_AMOUNT", "Nominal mutasi tidak boleh 0.");
  }
  const balanceAfter = currentBalance.add(amount);
  if (balanceAfter.isNegative()) {
    throw new ApiError(400, "INSUFFICIENT_BALANCE", "Saldo tidak mencukupi untuk transaksi ini.");
  }

  const wallet = await tx.wallet.update({
    where: { id: walletId },
    data: { balance: balanceAfter },
  });

  const mutation = await tx.walletMutation.create({
    data: {
      walletId,
      userId: input.userId,
      type: input.type,
      amount,
      balanceBefore: currentBalance,
      balanceAfter,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      description: input.description,
      metadata: input.metadata,
    },
  });

  return { wallet, mutation, balanceBefore: currentBalance, balanceAfter };
}

/** Debit (positive amount) with row lock. Returns updated wallet + mutation. */
export async function debitWallet(tx: Tx, input: MutationInput) {
  const { id, balance } = await lockWallet(tx, input.userId);
  const amount = D(input.amount);
  if (amount.lte(0)) {
    throw new ApiError(400, "INVALID_AMOUNT", "Nominal debit harus lebih dari 0.");
  }
  if (balance.lt(amount)) {
    throw new ApiError(
      400,
      "INSUFFICIENT_BALANCE",
      "Saldo Wargipay tidak mencukupi. Silakan lakukan deposit terlebih dahulu."
    );
  }
  return applyMutation(tx, { ...input, amount: amount.neg() }, balance, id);
}

/** Credit (positive amount) with row lock. */
export async function creditWallet(tx: Tx, input: MutationInput) {
  const { id, balance } = await lockWallet(tx, input.userId);
  const amount = D(input.amount);
  if (amount.lte(0)) {
    throw new ApiError(400, "INVALID_AMOUNT", "Nominal kredit harus lebih dari 0.");
  }
  return applyMutation(tx, { ...input, amount }, balance, id);
}

/**
 * Admin adjustment: positive amount injects balance, negative amount cuts balance.
 * Protected by the same row-level lock used by purchases.
 */
export async function adjustWallet(tx: Tx, input: MutationInput) {
  const { id, balance } = await lockWallet(tx, input.userId);
  const amount = D(input.amount);
  const result = await applyMutation(tx, { ...input, amount }, balance, id);
  return result;
}

export async function getWalletSnapshot(userId: string) {
  const wallet = await prisma.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new ApiError(404, "WALLET_NOT_FOUND", "Dompet tidak ditemukan.");
  const mutations = await prisma.walletMutation.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  return { wallet, mutations };
}
