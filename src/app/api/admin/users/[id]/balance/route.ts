import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { adminBalanceSchema } from "@/lib/validations";
import { adjustWallet } from "@/lib/wallet";
import { recordAudit } from "@/lib/audit";
import { assertCanManageUser } from "@/lib/admin-guard";
import { toInt } from "@/lib/money";
import { serializeMutation } from "@/lib/serializers";
import { D } from "@/lib/money";

export const POST = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const data = adminBalanceSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const target = await prisma.user.findUnique({
    where: { id },
    include: { wallet: true },
  });
  if (!target) throw new ApiError(404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");
  if (!target.wallet) throw new ApiError(404, "WALLET_NOT_FOUND", "Dompet pengguna tidak ditemukan.");
  assertCanManageUser(admin, target);

  const result = await prisma.$transaction(async (tx) => {
    const adjustment = await adjustWallet(tx, {
      userId: target.id,
      amount: D(data.amount),
      type: "ADMIN_ADJUSTMENT",
      description:
        data.amount > 0
          ? `Inject saldo admin · ${data.reason}`
          : `Potong saldo admin · ${data.reason}`,
      referenceType: "ADMIN_ADJUSTMENT",
      referenceId: admin.id,
      metadata: { adminId: admin.id, adminName: admin.name, reason: data.reason },
    });

    await recordAudit(
      {
        adminId: admin.id,
        targetUserId: target.id,
        action: "ADJUST_BALANCE",
        oldValue: { balance: toInt(adjustment.balanceBefore) },
        newValue: { balance: toInt(adjustment.balanceAfter), delta: data.amount },
        reason: data.reason,
        ...meta,
      },
      tx
    );

    return adjustment;
  });

  return {
    balance: toInt(result.balanceAfter),
    mutation: serializeMutation(result.mutation),
  };
});
