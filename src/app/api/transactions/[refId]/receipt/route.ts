import { prisma } from "@/lib/prisma";
import { ApiError, readJson, requireApiUser, withApi } from "@/lib/api";
import { receiptPriceSchema } from "@/lib/validations";
import { serializeTransaction } from "@/lib/serializers";

export const PATCH = withApi(async (req, context) => {
  const user = await requireApiUser();
  const { refId } = await context.params;
  const data = receiptPriceSchema.parse(await readJson(req));

  const transaction = await prisma.transaction.findUnique({ where: { refId } });
  if (!transaction) throw new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan.");
  if (transaction.userId !== user.id) {
    throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses ke transaksi ini.");
  }
  if (transaction.status !== "SUCCESS") {
    throw new ApiError(400, "INVALID_STATUS", "Struk hanya dapat diubah untuk transaksi sukses.");
  }

  const updated = await prisma.transaction.update({
    where: { id: transaction.id },
    data: { receiptPrice: data.receiptPrice },
  });
  return serializeTransaction(updated);
});
