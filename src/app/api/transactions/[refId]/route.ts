import { prisma } from "@/lib/prisma";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { serializeTransaction } from "@/lib/serializers";

export const GET = withApi(async (_req, context) => {
  const user = await requireApiUser();
  const { refId } = await context.params;
  const transaction = await prisma.transaction.findUnique({
    where: { refId },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  if (!transaction) throw new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan.");

  const isAdmin = user.role === "ADMIN" || user.role === "SUPERADMIN";
  if (transaction.userId !== user.id && !isAdmin) {
    throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses ke transaksi ini.");
  }

  return serializeTransaction(transaction, isAdmin);
});
