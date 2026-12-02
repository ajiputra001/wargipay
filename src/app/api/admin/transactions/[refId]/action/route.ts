import { prisma } from "@/lib/prisma";
import {
  ApiError,
  getRequestMeta,
  readJson,
  requireApiAdmin,
  withApi,
} from "@/lib/api";
import { adminTransactionActionSchema } from "@/lib/validations";
import {
  forceRefundTransaction,
  retryTransaction,
} from "@/lib/services/transaction-service";
import { recordAudit } from "@/lib/audit";
import { serializeTransaction } from "@/lib/serializers";

export const POST = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { refId } = await context.params;
  const data = adminTransactionActionSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const existing = await prisma.transaction.findUnique({ where: { refId } });
  if (!existing) throw new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan.");

  if (data.action === "RETRY" && existing.status !== "PENDING") {
    throw new ApiError(400, "INVALID_STATUS", "Hanya transaksi PENDING yang bisa di-retry.");
  }

  const updated =
    data.action === "RETRY"
      ? await retryTransaction(refId, true)
      : await forceRefundTransaction(refId, data.reason);

  if (!updated) throw new ApiError(500, "PROCESS_FAILED", "Gagal memproses transaksi.");

  await recordAudit({
    adminId: admin.id,
    targetUserId: existing.userId,
    action: data.action === "RETRY" ? "RETRY_TRANSACTION" : "REFUND_TRANSACTION",
    oldValue: { status: existing.status, refId },
    newValue: { status: updated.status, refId, sn: updated.sn ?? null },
    reason: data.reason,
    ...meta,
  });

  return serializeTransaction(updated, true);
});
