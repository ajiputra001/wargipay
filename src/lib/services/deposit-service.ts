import { Prisma, type Deposit, type DepositMethod, type PaymentProvider, type User } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { creditWallet } from "@/lib/wallet";
import { createTripayPayment, isTripayConfigured } from "@/lib/providers/tripay";
import {
  createAutogopayPayment,
  isAutogopayConfigured,
} from "@/lib/providers/autogopay";
import { findDepositMethod, getDepositMethods } from "@/lib/settings";
import { generateRefId, generateUniqueCode } from "@/lib/utils";
import { rateLimit } from "@/lib/rate-limit";
import { D, toInt } from "@/lib/money";
import { serializeDeposit } from "@/lib/serializers";
import { recordAudit } from "@/lib/audit";
import { depositSuccessMessage, sendWhatsApp } from "@/lib/whatsapp";
import type { ApiUser } from "@/lib/api";

async function chooseUniqueCode(method: DepositMethod, amount: number) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const code = generateUniqueCode();
    const conflict = await prisma.deposit.findFirst({
      where: {
        method,
        uniqueCode: code,
        status: "PENDING",
        amount: D(amount),
      },
      select: { id: true },
    });
    if (!conflict) return code;
  }
  throw new ApiError(
    503,
    "UNIQUE_CODE_EXHAUSTED",
    "Sedang banyak deposit manual. Silakan coba lagi beberapa saat."
  );
}

/**
 * Tentukan gateway untuk sebuah metode deposit.
 * QRIS: AutoGoPay diprioritaskan, fallback Tripay.
 * Virtual Account: hanya Tripay.
 */
export function resolvePaymentProvider(method: DepositMethod): PaymentProvider | null {
  if (method === "MANUAL_BCA" || method === "MANUAL_BRI") return "MANUAL";
  if (method === "QRIS") {
    if (isAutogopayConfigured()) return "AUTOGOPAY";
    if (isTripayConfigured()) return "TRIPAY";
    return null;
  }
  return isTripayConfigured() ? "TRIPAY" : null;
}

/**
 * Tandai deposit gateway yang sudah lewat masa berlaku sebagai EXPIRED.
 * Mencegah baris PENDING "hantu" dan membuka slot QRIS baru.
 */
export async function expireStaleDeposits(userId?: string) {
  await prisma.deposit.updateMany({
    where: {
      ...(userId ? { userId } : {}),
      status: "PENDING",
      provider: { in: ["AUTOGOPAY", "TRIPAY"] },
      expiresAt: { lt: new Date() },
    },
    data: { status: "EXPIRED", note: "Kedaluwarsa otomatis" },
  });
}

/**
 * Pengaman merchant QRIS (AutoGoPay):
 * 1. Satu QRIS aktif per user — deposit dengan nominal sama akan dipakai ulang,
 *    nominal berbeda ditolak sampai QRIS lama lunas/kedaluwarsa.
 * 2. Batas generate per user & global, supaya tidak ada spam generate
 *    yang bisa membuat akun merchant GoPay diblokir.
 */
export const QRIS_MAX_GENERATE_PER_USER = 6;
export const QRIS_MAX_GENERATE_GLOBAL = 30;

async function assertQrisGenerationAllowed(user: User, amount: number) {
  await expireStaleDeposits(user.id);

  const active = await prisma.deposit.findFirst({
    where: {
      userId: user.id,
      provider: "AUTOGOPAY",
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true, phone: true } } },
  });

  if (active) {
    const activeAmount = Math.round(Number(active.totalAmount));
    if (activeAmount === Math.round(amount)) {
      // Pakai QRIS yang sama — tidak ada request generate baru ke provider.
      return { reuse: serializeDeposit(active) };
    }
    throw new ApiError(
      409,
      "ACTIVE_QRIS_EXISTS",
      `Masih ada QRIS aktif Rp${activeAmount.toLocaleString("id-ID")} (${active.refId}) yang belum dibayar. ` +
        "Selesaikan pembayaran itu, atau tunggu 15 menit sampai kedaluwarsa, sebelum membuat QRIS baru."
    );
  }

  const perUser = rateLimit(`qris-generate:user:${user.id}`, QRIS_MAX_GENERATE_PER_USER, 60 * 60 * 1000);
  if (!perUser.allowed) {
    throw new ApiError(
      429,
      "QRIS_RATE_LIMITED",
      `Terlalu banyak pembuatan QRIS (maksimal ${QRIS_MAX_GENERATE_PER_USER}/jam). Coba lagi dalam ${Math.ceil(
        perUser.retryAfterSeconds / 60
      )} menit.`
    );
  }
  const global = rateLimit("qris-generate:global", QRIS_MAX_GENERATE_GLOBAL, 60 * 1000);
  if (!global.allowed) {
    throw new ApiError(
      429,
      "QRIS_RATE_LIMITED",
      "Permintaan QRIS sedang tinggi. Coba lagi dalam 1 menit."
    );
  }

  return { reuse: null as ReturnType<typeof serializeDeposit> | null };
}

export async function createDeposit(params: {
  user: User;
  amount: number;
  method: DepositMethod;
}) {
  const { user, amount, method } = params;
  const methods = await getDepositMethods();
  const methodConfig = findDepositMethod(method, methods);
  if (!methodConfig) {
    throw new ApiError(400, "INVALID_METHOD", "Metode deposit tidak tersedia.");
  }

  const refId = generateRefId("DEP");
  const provider = resolvePaymentProvider(method);
  if (!provider) {
    throw new ApiError(
      503,
      "PAYMENT_GATEWAY_NOT_CONFIGURED",
      "Pembayaran otomatis belum tersedia. Gunakan transfer manual atau hubungi admin."
    );
  }
  const isManual = provider === "MANUAL";

  // Guard merchant QRIS: pakai ulang QRIS aktif atau tolak generate berulang.
  if (provider === "AUTOGOPAY") {
    const gate = await assertQrisGenerationAllowed(user, amount);
    if (gate.reuse) return gate.reuse;
  }

  const uniqueCode = isManual ? await chooseUniqueCode(method, amount) : 0;
  const totalAmount = isManual ? amount + uniqueCode : amount;
  const expiresAt = new Date(Date.now() + (isManual ? 24 : 1) * 60 * 60 * 1000);

  let deposit = await prisma.deposit.create({
    data: {
      refId,
      userId: user.id,
      method,
      provider,
      amount: D(amount),
      uniqueCode,
      totalAmount: D(totalAmount),
      status: "PENDING",
      expiresAt,
      instructions: isManual
        ? [
            `1. Transfer tepat Rp${totalAmount.toLocaleString("id-ID")} ke rekening berikut:`,
            `   Bank ${methodConfig.short} · ${methodConfig.account || "Hubungi admin"}`,
            `   a.n. ${methodConfig.accountName || "Wargipay"}`,
            `2. Nominal Rp${amount.toLocaleString("id-ID")} + kode unik ${uniqueCode}.`,
            "3. Simpan bukti transfer.",
            "4. Deposit divalidasi admin maksimal 1x24 jam pada hari kerja.",
          ].join("\n")
        : undefined,
    },
  });

  if (!isManual) {
    try {
      if (provider === "AUTOGOPAY") {
        const payment = await createAutogopayPayment({ amount });
        deposit = await prisma.deposit.update({
          where: { id: deposit.id },
          data: {
            providerRef: payment.providerRef,
            payUrl: payment.payUrl,
            qrString: payment.qrString,
            instructions: payment.instructions,
            expiresAt: payment.expiresAt,
          },
        });
      } else {
        const payment = await createTripayPayment({
          refId,
          amount,
          method,
          customer: { name: user.name, email: user.email, phone: user.phone },
        });
        deposit = await prisma.deposit.update({
          where: { id: deposit.id },
          data: {
            providerRef: payment.providerRef,
            payUrl: payment.payUrl,
            vaNumber: payment.vaNumber,
            qrString: payment.qrString,
            instructions: payment.instructions,
            expiresAt: payment.expiresAt,
          },
        });
      }
    } catch (error) {
      await prisma.deposit.update({
        where: { id: deposit.id },
        data: {
          status: "FAILED",
          note: error instanceof Error ? error.message : "Gagal membuat pembayaran.",
        },
      });
      throw new ApiError(
        502,
        "PAYMENT_CREATE_FAILED",
        error instanceof Error ? error.message : "Gagal membuat pembayaran."
      );
    }
  }

  return serializeDeposit(deposit);
}

async function notifyDepositSuccess(deposit: {
  userId: string;
  refId: string;
  totalAmount: Prisma.Decimal;
  method: string;
  user: { name: string; phone: string };
  walletBalance: Prisma.Decimal;
}) {
  void sendWhatsApp({
    userId: deposit.userId,
    phone: deposit.user.phone,
    template: "DEPOSIT_SUCCESS",
    message: depositSuccessMessage({
      name: deposit.user.name,
      refId: deposit.refId,
      amount: toInt(deposit.totalAmount),
      balance: toInt(deposit.walletBalance),
      method: deposit.method,
    }),
  });
}

/**
 * Admin manual validation. Locks the deposit row, so double-clicking Approve
 * can never credit the wallet twice.
 */
export async function approveDeposit(params: {
  refId: string;
  admin: ApiUser;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; status: string; userId: string }>>`
      SELECT "id", "status"::text AS "status", "userId"
      FROM "Deposit"
      WHERE "refId" = ${params.refId}
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) throw new ApiError(404, "DEPOSIT_NOT_FOUND", "Deposit tidak ditemukan.");

    const deposit = await tx.deposit.findUnique({
      where: { id: row.id },
      include: { user: { select: { name: true, phone: true, id: true } } },
    });
    if (!deposit) throw new ApiError(404, "DEPOSIT_NOT_FOUND", "Deposit tidak ditemukan.");
    if (deposit.status === "SUCCESS") {
      return { deposit, alreadyProcessed: true, balanceAfter: null };
    }
    if (deposit.status !== "PENDING") {
      throw new ApiError(400, "INVALID_STATUS", `Deposit berstatus ${deposit.status} tidak dapat disetujui.`);
    }

    const credit = await creditWallet(tx, {
      userId: deposit.userId,
      amount: deposit.totalAmount,
      type: "DEPOSIT",
      description: `Deposit ${deposit.refId} disetujui admin`,
      referenceType: "DEPOSIT",
      referenceId: deposit.refId,
      metadata: {
        method: deposit.method,
        provider: deposit.provider,
        approvedBy: params.admin.id,
      },
    });

    const updated = await tx.deposit.update({
      where: { id: deposit.id },
      data: {
        status: "SUCCESS",
        paidAt: new Date(),
        approvedById: params.admin.id,
        note: params.reason ?? deposit.note,
      },
      include: { user: { select: { name: true, phone: true, id: true } } },
    });

    await recordAudit(
      {
        adminId: params.admin.id,
        targetUserId: deposit.userId,
        action: "APPROVE_DEPOSIT",
        oldValue: { status: deposit.status },
        newValue: { status: "SUCCESS", depositRef: deposit.refId, amount: toInt(deposit.totalAmount) },
        reason: params.reason ?? "Validasi deposit manual",
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx
    );

    return { deposit: updated, alreadyProcessed: false, balanceAfter: credit.balanceAfter };
  });

  if (!result.alreadyProcessed && result.balanceAfter) {
    await notifyDepositSuccess({
      userId: result.deposit.userId,
      refId: result.deposit.refId,
      totalAmount: result.deposit.totalAmount,
      method: result.deposit.method,
      user: result.deposit.user,
      walletBalance: result.balanceAfter,
    });
  }

  return {
    deposit: serializeDeposit(result.deposit),
    alreadyProcessed: result.alreadyProcessed,
  };
}

export async function rejectDeposit(params: {
  refId: string;
  admin: ApiUser;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; status: string; userId: string }>>`
      SELECT "id", "status"::text AS "status", "userId"
      FROM "Deposit"
      WHERE "refId" = ${params.refId}
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) throw new ApiError(404, "DEPOSIT_NOT_FOUND", "Deposit tidak ditemukan.");
    const deposit = await tx.deposit.findUnique({
      where: { id: row.id },
      include: { user: { select: { name: true, phone: true, id: true } } },
    });
    if (!deposit) throw new ApiError(404, "DEPOSIT_NOT_FOUND", "Deposit tidak ditemukan.");
    if (deposit.status === "SUCCESS") {
      throw new ApiError(409, "ALREADY_SUCCESS", "Deposit sudah disetujui dan masuk ke saldo.");
    }
    if (deposit.status !== "PENDING") {
      throw new ApiError(400, "INVALID_STATUS", "Deposit ini sudah diproses.");
    }
    const updated = await tx.deposit.update({
      where: { id: deposit.id },
      data: {
        status: "FAILED",
        approvedById: params.admin.id,
        note: params.reason ?? "Ditolak admin",
      },
      include: { user: { select: { name: true, phone: true, id: true } } },
    });

    await recordAudit(
      {
        adminId: params.admin.id,
        targetUserId: deposit.userId,
        action: "REJECT_DEPOSIT",
        oldValue: { status: deposit.status },
        newValue: { status: "FAILED", depositRef: deposit.refId, amount: toInt(deposit.totalAmount) },
        reason: params.reason ?? "Ditolak admin",
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx
    );
    return updated;
  });
  return serializeDeposit(result);
}

/**
 * Idempotent provider callback finalizer (Tripay).
 * Only PENDING deposits transition; repeated callbacks are no-ops.
 */
export async function completeDepositFromProvider(params: {
  refId: string;
  providerRef?: string;
  status: "SUCCESS" | "FAILED" | "EXPIRED";
  note?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; status: string; userId: string }>>`
      SELECT "id", "status"::text AS "status", "userId"
      FROM "Deposit"
      WHERE "refId" = ${params.refId}
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) return { deposit: null, credited: false };
    if (row.status !== "PENDING") {
      const existing = await tx.deposit.findUnique({ where: { id: row.id } });
      return { deposit: existing, credited: false };
    }

    const deposit = await tx.deposit.findUnique({
      where: { id: row.id },
      include: { user: { select: { name: true, phone: true, id: true } } },
    });
    if (!deposit) return { deposit: null, credited: false };

    if (params.status === "SUCCESS") {
      const credit = await creditWallet(tx, {
        userId: deposit.userId,
        amount: deposit.totalAmount,
        type: "DEPOSIT",
        description: `Deposit ${deposit.refId} via ${deposit.provider}`,
        referenceType: "DEPOSIT",
        referenceId: deposit.refId,
        metadata: { method: deposit.method, providerRef: params.providerRef },
      });
      const updated = await tx.deposit.update({
        where: { id: deposit.id },
        data: {
          status: "SUCCESS",
          paidAt: new Date(),
          providerRef: params.providerRef ?? deposit.providerRef,
        },
        include: { user: { select: { name: true, phone: true, id: true } } },
      });
      return { deposit: updated, credited: true, balanceAfter: credit.balanceAfter };
    }

    const updated = await tx.deposit.update({
      where: { id: deposit.id },
      data: {
        status: params.status,
        providerRef: params.providerRef ?? deposit.providerRef,
        note: params.note ?? deposit.note,
      },
      include: { user: { select: { name: true, phone: true, id: true } } },
    });
    return { deposit: updated, credited: false };
  });

  if (!result.deposit) return null;
  if (result.credited && result.balanceAfter) {
    const creditedDeposit = await prisma.deposit.findUnique({
      where: { refId: result.deposit.refId },
      include: { user: { select: { name: true, phone: true, id: true } } },
    });
    if (creditedDeposit?.user) {
      await notifyDepositSuccess({
        userId: creditedDeposit.userId,
        refId: creditedDeposit.refId,
        totalAmount: creditedDeposit.totalAmount,
        method: creditedDeposit.method,
        user: creditedDeposit.user,
        walletBalance: result.balanceAfter,
      });
    }
  }
  return serializeDeposit(result.deposit);
}

export function depositBillNumber(deposit: Deposit) {
  return deposit.vaNumber ?? deposit.qrString ?? deposit.refId;
}
