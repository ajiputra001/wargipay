import bcrypt from "bcryptjs";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const MAX_PIN_ATTEMPTS = 3;
export const PIN_LOCK_MINUTES = 15;

export async function hashPin(pin: string) {
  return bcrypt.hash(pin, 10);
}

export async function verifyUserPin(userId: string, pin: string) {
  const result = await prisma.$transaction(async (tx) => {
    // Lock the user row so concurrent PIN attempts cannot bypass the counter.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;

    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, pinHash: true, pinAttempts: true, pinLockedUntil: true },
    });
    if (!user) return { kind: "notfound" as const };
    if (!user.pinHash) return { kind: "notset" as const };

    const now = new Date();
    if (user.pinLockedUntil && user.pinLockedUntil.getTime() > now.getTime()) {
      return {
        kind: "locked" as const,
        minutes: Math.max(1, Math.ceil((user.pinLockedUntil.getTime() - now.getTime()) / 60000)),
      };
    }

    const isLockExpired = user.pinLockedUntil && user.pinLockedUntil.getTime() <= now.getTime();
    const attempts = isLockExpired ? 0 : user.pinAttempts;
    const valid = await bcrypt.compare(pin, user.pinHash);

    if (valid) {
      await tx.user.update({
        where: { id: userId },
        data: { pinAttempts: 0, pinLockedUntil: null },
      });
      return { kind: "ok" as const };
    }

    const nextAttempts = attempts + 1;
    if (nextAttempts >= MAX_PIN_ATTEMPTS) {
      const lockedUntil = new Date(Date.now() + PIN_LOCK_MINUTES * 60 * 1000);
      await tx.user.update({
        where: { id: userId },
        data: { pinAttempts: MAX_PIN_ATTEMPTS, pinLockedUntil: lockedUntil },
      });
      return { kind: "locked" as const, minutes: PIN_LOCK_MINUTES };
    }

    await tx.user.update({
      where: { id: userId },
      data: { pinAttempts: nextAttempts, pinLockedUntil: null },
    });
    return { kind: "wrong" as const, remaining: MAX_PIN_ATTEMPTS - nextAttempts };
  });

  switch (result.kind) {
    case "notfound":
      throw new ApiError(401, "UNAUTHORIZED", "Akun tidak ditemukan.");
    case "notset":
      throw new ApiError(409, "PIN_NOT_SET", "PIN transaksi belum dibuat. Atur PIN di menu Akun.");
    case "locked":
      throw new ApiError(
        423,
        "PIN_LOCKED",
        `PIN diblokir sementara. Coba lagi dalam ${result.minutes} menit atau hubungi admin.`
      );
    case "wrong":
      throw new ApiError(
        400,
        "INVALID_PIN",
        `PIN salah. Sisa ${result.remaining} kesempatan sebelum diblokir sementara.`,
        { remaining: result.remaining }
      );
    case "ok":
      return true;
  }
}

export async function resetPinSecurity(userId: string, newPinHash: string | null) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      pinHash: newPinHash,
      pinAttempts: 0,
      pinLockedUntil: null,
    },
  });
}
