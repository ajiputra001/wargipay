import { prisma } from "@/lib/prisma";
import { ApiError, getRequestMeta, jsonOk, readJson, withApi } from "@/lib/api";
import { loginSchema } from "@/lib/validations";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, MOBILE_TOKEN_TTL_SECONDS } from "@/lib/auth/session";
import { serializeSessionUser } from "@/lib/serializers";
import { normalizePhone } from "@/lib/utils";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";

export const POST = withApi(async (req) => {
  const { ipAddress } = getRequestMeta(req);
  const ipLimit = rateLimit(`login-ip:${ipAddress}`, 20, 5 * 60 * 1000);
  if (!ipLimit.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Terlalu banyak percobaan login. Coba lagi beberapa menit.");
  }

  const body = await readJson(req);
  const { identifier, password } = loginSchema.parse(body);
  const trimmed = identifier.trim();
  const phone = normalizePhone(trimmed);
  const isEmail = trimmed.includes("@");

  const keyLimit = rateLimit(`login-key:${trimmed.toLowerCase()}`, 8, 5 * 60 * 1000);
  if (!keyLimit.allowed) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Terlalu banyak percobaan untuk akun ini. Silakan tunggu 5 menit."
    );
  }

  const user = await prisma.user.findFirst({
    where: isEmail
      ? { email: trimmed.toLowerCase() }
      : { phone: { in: [phone, trimmed.replace(/\D/g, "")] } },
    include: { wallet: true },
  });

  if (!user) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Nomor/email atau password salah.");
  }
  if (user.status === "SUSPENDED") {
    throw new ApiError(
      403,
      "ACCOUNT_SUSPENDED",
      user.suspendedReason
        ? `Akun diblokir: ${user.suspendedReason}`
        : "Akun Anda diblokir. Hubungi admin Wargipay."
    );
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Nomor/email atau password salah.");
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
    include: { wallet: true },
  });

  const sessionToken = await createSession(updated, { tokenTtlSeconds: MOBILE_TOKEN_TTL_SECONDS });
  resetRateLimit(`login-key:${trimmed.toLowerCase()}`);

  // Token juga dikembalikan di body untuk aplikasi mobile (Bearer auth).
  return jsonOk({ ...serializeSessionUser(updated), sessionToken });
});
