import { prisma } from "@/lib/prisma";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { serializeTransaction } from "@/lib/serializers";
import { getAutogopayStatus, isAutogopayConfigured } from "@/lib/providers/autogopay";
import {
  expireStaleDirectPayments,
  markDirectPaymentPaid,
} from "@/lib/services/transaction-service";

/**
 * Sinkronkan status pembayaran langsung (QRIS) ke gateway.
 * Dipakai tombol "Cek Status" dan polling layar pembayaran; webhook tetap
 * jalur utama saat gateway menembak callback.
 */
export const POST = withApi(async (_req, context) => {
  const user = await requireApiUser();
  const { refId } = await context.params;

  await expireStaleDirectPayments();

  const transaction = await prisma.transaction.findUnique({
    where: { refId },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  if (!transaction) throw new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan.");

  const isAdmin = user.role === "ADMIN" || user.role === "SUPERADMIN";
  if (transaction.userId !== user.id && !isAdmin) {
    throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses ke transaksi ini.");
  }

  if (
    transaction.status === "AWAITING_PAYMENT" &&
    transaction.paymentProvider === "AUTOGOPAY" &&
    transaction.paymentRef &&
    isAutogopayConfigured()
  ) {
    // Gateway membalas error "Transaction pending" sebelum dibayar; itu bukan
    // kegagalan — cukup kembalikan status transaksi apa adanya.
    let status: Awaited<ReturnType<typeof getAutogopayStatus>> | null = null;
    try {
      status = await getAutogopayStatus(transaction.paymentRef);
    } catch {
      status = null;
    }
    if (status && status.status === "SUCCESS") {
      await markDirectPaymentPaid({
        refId,
        paymentRef: transaction.paymentRef,
        paidAmount: status.amount,
        method: "QRIS",
      });
    } else if (status && (status.status === "EXPIRED" || status.status === "FAILED")) {
      await prisma.transaction.update({
        where: { refId },
        data: {
          status: status.status === "EXPIRED" ? "EXPIRED" : "FAILED",
          failureReason:
            status.status === "EXPIRED"
              ? "Pembayaran kedaluwarsa"
              : "Pembayaran ditolak gateway",
        },
      });
    }
  }

  const fresh = await prisma.transaction.findUnique({
    where: { refId },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  return serializeTransaction(fresh ?? transaction);
});
