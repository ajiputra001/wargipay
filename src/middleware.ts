import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = process.env.SESSION_COOKIE_NAME?.trim() || "wgp_session";

function secretKey() {
  return new TextEncoder().encode(
    process.env.AUTH_SECRET || "wargipay-dev-secret-change-me-in-production-6f2b9a1c8d4e7f30"
  );
}

async function readSession(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return payload as { sub?: string; role?: string };
  } catch {
    return null;
  }
}

/**
 * Web dan aplikasi berjalan berdampingan:
 *  - halaman member (dashboard, riwayat, deposit, akun, pascabayar, mutasi)
 *    memerlukan login dan sekarang aktif kembali;
 *  - halaman admin hanya untuk role ADMIN/SUPERADMIN;
 *  - login/daftar bisa diakses tanpa sesi.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await readSession(req);
  const isAdmin = session?.role === "ADMIN" || session?.role === "SUPERADMIN";

  if (pathname === "/login" || pathname === "/register") {
    if (session) {
      return NextResponse.redirect(new URL(isAdmin ? "/admin" : "/dashboard", req.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Member biasa tidak boleh membuka panel admin.
  if (pathname.startsWith("/admin") && !isAdmin) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/riwayat/:path*",
    "/deposit/:path*",
    "/akun/:path*",
    "/layanan/:path*",
    "/pascabayar/:path*",
    "/bayar/:path*",
    "/mutasi",
    "/mutasi/:path*",
    "/admin/:path*",
    "/login",
    "/register",
  ],
};
