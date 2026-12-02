import { prisma } from "@/lib/prisma";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { serializeDeposit } from "@/lib/serializers";
import { cancelAutogopayQris } from "@/lib/providers/autogopay";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Batalkan QRIS yang masih PENDING.
 * Berguna supaya user tidak perlu menunggu 15 menit, dan supaya QRIS lama
 * tidak menumpuk (penyebab utama akun merchant diblokir provider).
 */
export const POST = withApi(async (_req, context) => {
  const user = await requireApiUser();
  const { refId } = await context.params;

  const limit = rateLimit(`qris-cancel:${user.id}`, 4, 60 * 60 * 1000);
  if (!limit.allowed) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Terlalu sering membatalkan QRIS. Coba lagi beberapa saat lagi."
    );
  }

  const deposit = await prisma.deposit.findUnique({
    where: { refId },
    include: { user: { select: { name: true, phone: true } } },
  });
  if (!deposit) throw new ApiError(404, "DEPOSIT_NOT_FOUND", "Deposit tidak ditemukan.");

  const isAdmin = user.role === "ADMIN" || user.role === "SUPERADMIN";
  if (deposit.userId !== user.id && !isAdmin) {
    throw new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses ke deposit ini.");
  }
  if (deposit.status !== "PENDING") {
    throw new ApiError(400, "INVALID_STATUS", "Deposit ini sudah tidak aktif.");
  }

  if (deposit.provider === "AUTOGOPAY" && deposit.providerRef) {
    try {
      await cancelAutogopayQris(deposit.providerRef);
    } catch (error) {
      // Kalau QRIS sudah kedaluwarsa/lunas di sisi provider, tetap tandai lokal.
      console.warn("[autogopay] cancel gagal:", error instanceof Error ? error.message : error);
    }
  }

  const updated = await prisma.deposit.update({
    where: { id: deposit.id },
    data: { status: "FAILED", note: "Dibatalkan pengguna" },
    include: { user: { select: { name: true, phone: true } } },
  });

  return serializeDeposit(updated);
});
