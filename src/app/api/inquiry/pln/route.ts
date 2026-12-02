import { ApiError, readJson, requireApiUser, withApi } from "@/lib/api";
import { inquirySchema } from "@/lib/validations";
import { inquiryPLN } from "@/lib/providers/inquiry";
import { rateLimit } from "@/lib/rate-limit";

export const POST = withApi(async (req) => {
  const user = await requireApiUser();
  const limiter = rateLimit(`inquiry-pln:${user.id}`, 12, 60 * 1000);
  if (!limiter.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Terlalu banyak cek ID. Coba lagi sebentar.");
  }
  const { customerNo } = inquirySchema.parse(await readJson(req));
  try {
    return await inquiryPLN(customerNo);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      "PLN_INQUIRY_FAILED",
      error instanceof Error ? error.message : "Gagal mengecek ID pelanggan."
    );
  }
});
