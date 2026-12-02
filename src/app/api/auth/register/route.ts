import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, getRequestMeta, jsonOk, readJson, withApi } from "@/lib/api";
import { registerSchema } from "@/lib/validations";
import { hashPassword } from "@/lib/auth/password";
import { hashPin } from "@/lib/auth/pin";
import { createSession, MOBILE_TOKEN_TTL_SECONDS } from "@/lib/auth/session";
import { serializeSessionUser } from "@/lib/serializers";
import { rateLimit } from "@/lib/rate-limit";
import { sendWhatsApp } from "@/lib/whatsapp";

export const POST = withApi(async (req) => {
  const { ipAddress } = getRequestMeta(req);
  const limiter = rateLimit(`register:${ipAddress}`, 8, 10 * 60 * 1000);
  if (!limiter.allowed) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Terlalu banyak percobaan registrasi. Silakan coba lagi nanti."
    );
  }

  const body = await readJson(req);
  const data = registerSchema.parse(body);

  const existingPhone = await prisma.user.findUnique({
    where: { phone: data.phone },
    select: { id: true },
  });
  if (existingPhone) {
    throw new ApiError(409, "PHONE_TAKEN", "Nomor WhatsApp sudah terdaftar. Silakan masuk.");
  }
  if (data.email) {
    const existingEmail = await prisma.user.findUnique({
      where: { email: data.email },
      select: { id: true },
    });
    if (existingEmail) {
      throw new ApiError(409, "EMAIL_TAKEN", "Email sudah terdaftar. Silakan masuk.");
    }
  }

  const [passwordHash, pinHash] = await Promise.all([
    hashPassword(data.password),
    hashPin(data.pin),
  ]);

  const user = await prisma.user.create({
    data: {
      name: data.name,
      phone: data.phone,
      email: data.email ?? null,
      passwordHash,
      pinHash,
      role: "MEMBER",
      status: "ACTIVE",
      wallet: { create: { balance: 0 } },
    },
    include: { wallet: true },
  });

  const sessionToken = await createSession(user, { tokenTtlSeconds: MOBILE_TOKEN_TTL_SECONDS });

  void sendWhatsApp({
    userId: user.id,
    phone: user.phone,
    template: "WELCOME",
    message: [
      `Halo ${user.name} 👋`,
      "",
      "Selamat datang di *Wargipay*!",
      "Akun Anda berhasil dibuat. Sekarang Anda bisa membeli pulsa, paket data, token PLN, top-up e-wallet, voucher game, dan membayar tagihan.",
      "",
      "Jangan bagikan PIN 6 digit Anda kepada siapa pun.",
    ].join("\n"),
  });

  return jsonOk({ ...serializeSessionUser(user), sessionToken }, 201);
});
