import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE =
  process.env.SESSION_COOKIE_NAME?.trim() || "wgp_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
/** Token untuk aplikasi mobile berlaku lebih lama (cookie web tetap 7 hari). */
export const MOBILE_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;

export type SessionPayload = {
  sub: string;
  name: string;
  phone: string;
  email: string | null;
  role: UserRole;
  pinSet: boolean;
};

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET belum dikonfigurasi (minimal 16 karakter).");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionPayload,
  ttlSeconds: number = SESSION_TTL_SECONDS
) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload.sub || !payload.role) return null;
    return {
      sub: String(payload.sub),
      name: String(payload.name ?? ""),
      phone: String(payload.phone ?? ""),
      email: payload.email ? String(payload.email) : null,
      role: payload.role as UserRole,
      pinSet: Boolean(payload.pinSet),
    };
  } catch {
    return null;
  }
}

export async function createSession(
  user: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    role: UserRole;
    pinHash: string | null;
  },
  options: { tokenTtlSeconds?: number } = {}
) {
  const token = await signSessionToken(
    {
      sub: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      pinSet: Boolean(user.pinHash),
    },
    options.tokenTtlSeconds ?? SESSION_TTL_SECONDS
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Secure hanya saat diaktifkan eksplisit (deploy di belakang HTTPS).
    // Default false agar aplikasi mobile & akses http LAN tetap bisa login.
    secure: process.env.SESSION_SECURE_COOKIE === "1",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return token;
}

export async function destroySession() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  // Aplikasi mobile mengirim token lewat header (tidak bergantung cookie
  // storage yang bisa gagal di perangkat). Web tetap memakai cookie.
  try {
    const headerStore = await headers();
    const authorization = headerStore.get("authorization");
    if (authorization?.toLowerCase().startsWith("bearer ")) {
      const bearer = authorization.slice(7).trim();
      if (bearer) return verifySessionToken(bearer);
    }
  } catch {
    // di luar request context — lanjut ke cookie
  }

  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  return prisma.user.findUnique({
    where: { id: session.sub },
    include: { wallet: true },
  });
}

/** Guard for server components / layouts. Redirects unauthenticated users. */
export async function requireUser(nextPath = "/dashboard") {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: { wallet: true },
  });
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (user.status === "SUSPENDED") redirect("/suspend");
  return user;
}

/** Guard for admin layouts/pages. */
export async function requireAdminUser(nextPath = "/admin") {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: { wallet: true },
  });
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (user.status === "SUSPENDED") redirect("/suspend");
  if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/dashboard");
  return user;
}
