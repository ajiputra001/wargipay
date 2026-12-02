import bcrypt from "bcryptjs";
import { ApiError, readJson, requireApiUser, withApi } from "@/lib/api";
import { changePinSchema } from "@/lib/validations";
import { hashPin } from "@/lib/auth/pin";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

export const POST = withApi(async (req) => {
  const user = await requireApiUser();
  const limiter = rateLimit(`pin-change:${user.id}`, 5, 10 * 60 * 1000);
  if (!limiter.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Terlalu banyak percobaan. Coba lagi beberapa menit.");
  }

  const data = changePinSchema.parse(await readJson(req));

  const passwordValid = await verifyPassword(data.password, user.passwordHash);
  if (!passwordValid) throw new ApiError(400, "INVALID_PASSWORD", "Password akun tidak sesuai.");

  if (user.pinHash) {
    if (!data.currentPin) {
      throw new ApiError(400, "CURRENT_PIN_REQUIRED", "PIN lama wajib diisi.");
    }
    const pinValid = await bcrypt.compare(data.currentPin, user.pinHash);
    if (!pinValid) throw new ApiError(400, "INVALID_PIN", "PIN lama tidak sesuai.");
  }

  if (user.pinHash && data.currentPin === data.newPin) {
    throw new ApiError(400, "SAME_PIN", "PIN baru harus berbeda dari PIN lama.");
  }

  const pinHash = await hashPin(data.newPin);
  await prisma.user.update({
    where: { id: user.id },
    data: { pinHash, pinAttempts: 0, pinLockedUntil: null },
  });

  return {
    updated: true,
    message: user.pinHash ? "PIN transaksi berhasil diubah." : "PIN transaksi berhasil dibuat.",
  };
});
