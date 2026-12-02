import { prisma } from "@/lib/prisma";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { serializeDeposit } from "@/lib/serializers";

export const GET = withApi(async (_req, context) => {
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

  // Deposit gateway yang lewat masa berlaku langsung ditandai EXPIRED
  // supaya tidak menggantung sebagai PENDING.
  if (
    deposit.status === "PENDING" &&
    deposit.provider !== "MANUAL" &&
    deposit.expiresAt.getTime() < Date.now()
  ) {
    const expired = await prisma.deposit.update({
      where: { id: deposit.id },
      data: { status: "EXPIRED", note: deposit.note ?? "Kedaluwarsa otomatis" },
      include: { user: { select: { name: true, phone: true } } },
    });
    return serializeDeposit(expired);
  }

  return serializeDeposit(deposit);
});
