import { prisma } from "@/lib/prisma";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { serializeTransaction } from "@/lib/serializers";
import { retryTransaction } from "@/lib/services/transaction-service";

export const maxDuration = 60;

/** Check status PENDING langsung ke provider dengan ref transaksi yang sama. */
export const POST = withApi(async (_req, context) => {
  const user = await requireApiUser();
  const { refId } = await context.params;
  const transaction = await prisma.transaction.findUnique({ where: { refId } });
  if (!transaction) throw new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan.");

  const isAdmin = user.role === "ADMIN" || user.role === "SUPERADMIN";
  if (transaction.userId !== user.id && !isAdmin) {
    throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses ke transaksi ini.");
  }

  if (transaction.status !== "PENDING") return serializeTransaction(transaction, isAdmin);

  const limiter = rateLimit(`transaction-status:${user.id}`, 20, 60_000);
  if (!limiter.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Pengecekan status terlalu sering. Tunggu sebentar.");
  }

  const updated = await retryTransaction(refId);
  return serializeTransaction(updated ?? transaction, isAdmin);
});
