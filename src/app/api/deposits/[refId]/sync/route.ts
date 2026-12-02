import { prisma } from "@/lib/prisma";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { serializeDeposit } from "@/lib/serializers";
import {
  completeDepositFromProvider,
} from "@/lib/services/deposit-service";
import { getAutogopayStatus, isAutogopayConfigured } from "@/lib/providers/autogopay";

/**
 * Cek status deposit langsung ke gateway (dipakai tombol "Cek Status"),
 * berguna saat webhook belum terpasang (mis. pengembangan lokal).
 */
export const POST = withApi(async (_req, context) => {
  const user = await requireApiUser();
  const { refId } = await context.params;

  const deposit = await prisma.deposit.findUnique({
    where: { refId },
    include: { user: { select: { name: true, phone: true } } },
  });
  if (!deposit) throw new ApiError(404, "DEPOSIT_NOT_FOUND", "Deposit tidak ditemukan.");

  const isAdmin = user.role === "ADMIN" || user.role === "SUPERADMIN";
  if (deposit.userId !== user.id && !isAdmin) {
    throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses ke deposit ini.");
  }

  if (
    deposit.provider === "AUTOGOPAY" &&
    deposit.status === "PENDING" &&
    deposit.providerRef &&
    isAutogopayConfigured()
  ) {
    const status = await getAutogopayStatus(deposit.providerRef);
    if (status.status !== "PENDING") {
      const updated = await completeDepositFromProvider({
        refId: deposit.refId,
        providerRef: deposit.providerRef,
        status: status.status === "SUCCESS" ? "SUCCESS" : status.status === "EXPIRED" ? "EXPIRED" : "FAILED",
        note: "Status disinkronkan manual dari AutoGoPay",
      });
      if (updated) return updated;
    }
  }

  const fresh = await prisma.deposit.findUnique({
    where: { refId },
    include: { user: { select: { name: true, phone: true } } },
  });
  return serializeDeposit(fresh ?? deposit);
});
