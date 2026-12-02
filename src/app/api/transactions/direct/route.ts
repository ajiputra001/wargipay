import { ApiError, getRequestMeta, readJson, requireApiUser, withApi } from "@/lib/api";
import { purchaseSchema } from "@/lib/validations";
import { createDirectPurchase } from "@/lib/services/transaction-service";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

/**
 * Beli produk dengan pembayaran langsung (QRIS/VA) tanpa top-up saldo.
 * Respons menyertakan qrString/payUrl/expiresAt untuk layar pembayaran.
 */
export const POST = withApi(async (req) => {
  const user = await requireApiUser();
  const limiter = rateLimit(`direct-purchase:${user.id}`, 10, 60 * 1000);
  if (!limiter.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Terlalu banyak permintaan pembayaran. Coba lagi sebentar.");
  }

  const input = purchaseSchema.parse(await readJson(req));
  const { ipAddress } = getRequestMeta(req);

  const transaction = await createDirectPurchase({ user, input, ipAddress });
  return { transaction };
});
