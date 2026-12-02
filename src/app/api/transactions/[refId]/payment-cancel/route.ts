import { prisma } from "@/lib/prisma";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { serializeTransaction } from "@/lib/serializers";
import { cancelAutogopayQris, isAutogopayConfigured } from "@/lib/providers/autogopay";

/**
 * Batalkan pembayaran QRIS yang belum dibayar.
 * Hanya didukung AutoGoPay (punya endpoint cancel resmi). Tripay tidak
 * menyediakan pembatalan, jadi QR dibiarkan kedaluwarsa sendiri.
 */
export const POST = withApi(async (_req, context) => {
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
  if (transaction.status !== "AWAITING_PAYMENT") {
    throw new ApiError(400, "INVALID_STATUS", "Transaksi ini tidak sedang menunggu pembayaran.");
  }
  if (transaction.paymentProvider !== "AUTOGOPAY") {
    throw new ApiError(
      400,
      "CANCEL_UNSUPPORTED",
      "Pembayaran ini tidak dapat dibatalkan. Biarkan kedaluwarsa otomatis."
    );
  }
  if (transaction.paymentRef && isAutogopayConfigured()) {
    try {
      await cancelAutogopayQris(transaction.paymentRef);
    } catch {
      // QRIS mungkin sudah kedaluwarsa / sudah dibayar — lanjut tandai batal.
    }
  }

  const updated = await prisma.transaction.update({
    where: { refId },
    data: { status: "EXPIRED", failureReason: "Dibatalkan oleh pengguna" },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });

  return serializeTransaction(updated);
});
