import { NextResponse, type NextRequest } from "next/server";
import { Prisma, type User, type Wallet } from "@prisma/client";
import { ZodError } from "zod";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function jsonError(
  message: string,
  status = 400,
  code = "BAD_REQUEST",
  details?: unknown
) {
  return NextResponse.json(
    { success: false, error: { message, code, ...(details ? { details } : {}) } },
    { status }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return jsonError(error.message, error.status, error.code, error.details);
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return jsonError(
      first?.message ?? "Data yang dikirim tidak valid.",
      422,
      "VALIDATION_ERROR",
      error.flatten().fieldErrors
    );
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return jsonError("Data sudah digunakan. Gunakan nilai lain.", 409, "DUPLICATE");
    }
    if (error.code === "P2025") {
      return jsonError("Data tidak ditemukan.", 404, "NOT_FOUND");
    }
  }
  console.error("[Wargipay API]", error);
  const message =
    process.env.NODE_ENV === "development" && error instanceof Error
      ? error.message
      : "Terjadi kesalahan pada server. Silakan coba lagi.";
  return jsonError(message, 500, "INTERNAL_ERROR");
}

type AnyContext = { params: Promise<Record<string, string>> };

export function withApi<T>(
  handler: (req: NextRequest, context: AnyContext) => Promise<T | Response>
) {
  return async (req: NextRequest, context: AnyContext): Promise<Response> => {
    try {
      const result = await handler(req, context);
      if (result instanceof Response) return result;
      return jsonOk(result);
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export type ApiUser = User & { wallet: Wallet | null };

export async function requireApiUser(): Promise<ApiUser> {
  const session = await getSession();
  if (!session) {
    throw new ApiError(401, "UNAUTHORIZED", "Sesi berakhir. Silakan masuk kembali.");
  }
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: { wallet: true },
  });
  if (!user) {
    throw new ApiError(401, "UNAUTHORIZED", "Akun tidak ditemukan.");
  }
  if (user.status === "SUSPENDED") {
    throw new ApiError(
      403,
      "ACCOUNT_SUSPENDED",
      user.suspendedReason
        ? `Akun diblokir: ${user.suspendedReason}`
        : "Akun Anda sedang diblokir. Hubungi admin Wargipay."
    );
  }
  return user;
}

export async function requireApiAdmin(): Promise<ApiUser> {
  const user = await requireApiUser();
  if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
    throw new ApiError(403, "FORBIDDEN", "Akses khusus administrator.");
  }
  return user;
}

export function getRequestMeta(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "127.0.0.1";
  return {
    ipAddress: ip,
    userAgent: req.headers.get("user-agent") ?? undefined,
  };
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Body request harus berupa JSON yang valid.");
  }
}

export function parsePage(value: string | null, fallback = 1) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export function parseLimit(value: string | null, fallback = 20, max = 100) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(Math.floor(parsed), max);
}
