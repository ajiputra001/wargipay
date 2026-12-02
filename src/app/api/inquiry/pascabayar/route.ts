import { prisma } from "@/lib/prisma";
import { ApiError, readJson, requireApiUser, withApi } from "@/lib/api";
import { inquiryPascabayar } from "@/lib/providers/inquiry";
import { rateLimit } from "@/lib/rate-limit";
import { generateRefId } from "@/lib/utils";
import { z } from "zod";

const schema = z
  .object({
    customerNo: z.string().trim().min(6, "Nomor pelanggan minimal 6 karakter.").max(40),
    productId: z.string().optional(),
    productSlug: z.string().optional(),
  })
  .refine((value) => value.productId || value.productSlug, {
    message: "Produk tagihan wajib dipilih.",
  });

export const POST = withApi(async (req) => {
  const user = await requireApiUser();
  const limiter = rateLimit(`inquiry-bill:${user.id}`, 12, 60 * 1000);
  if (!limiter.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Terlalu banyak cek tagihan. Coba lagi sebentar.");
  }

  const data = schema.parse(await readJson(req));
  const product = await prisma.product.findFirst({
    where: {
      isActive: true,
      ...(data.productId ? { id: data.productId } : { sku: data.productSlug }),
    },
    include: { category: true, markups: true },
  });
  if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tagihan tidak ditemukan.");
  if (product.category.type !== "PASCABAYAR" && !product.requiresInquiry) {
    throw new ApiError(400, "NOT_BILLER", "Produk ini bukan layanan pascabayar.");
  }

  try {
    return await inquiryPascabayar(
      product,
      data.customerNo,
      generateRefId("TRX"),
      user.role
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      "BILL_INQUIRY_FAILED",
      error instanceof Error ? error.message : "Gagal mengecek tagihan."
    );
  }
});
