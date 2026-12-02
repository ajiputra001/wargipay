/**
 * Validasi environment saat server production dijalankan.
 * Tidak berjalan di browser / edge runtime.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production") return;

  const errors: string[] = [];
  const secret = process.env.AUTH_SECRET?.trim();

  if (!secret || secret.length < 32) {
    errors.push("AUTH_SECRET wajib diisi minimal 32 karakter (openssl rand -base64 32).");
  }
  if (!process.env.DATABASE_URL) {
    errors.push("DATABASE_URL belum diisi.");
  }

  if (errors.length > 0) {
    throw new Error(`[Wargipay] Konfigurasi production tidak valid:\n- ${errors.join("\n- ")}`);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  if (!appUrl || appUrl.includes("localhost")) {
    console.warn("[Wargipay] NEXT_PUBLIC_APP_URL belum memakai domain publik. Set sebelum deploy.");
  }
  if (
    !process.env.VIPAYMENT_API_ID ||
    !process.env.VIPAYMENT_API_KEY
  ) {
    console.warn("[Wargipay] VIP Reseller belum dikonfigurasi — produk prabayar VIP tidak bisa dibeli.");
  }
  if (!process.env.DIGIFLAZZ_USERNAME || !process.env.DIGIFLAZZ_API_KEY) {
    console.warn(
      "[Wargipay] Digiflazz belum dikonfigurasi — produk pascabayar & inquiry PLN dinonaktifkan."
    );
  }
  if (!process.env.AUTOGOPAY_API_KEY && (!process.env.TRIPAY_API_KEY || !process.env.TRIPAY_PRIVATE_KEY || !process.env.TRIPAY_MERCHANT_CODE)) {
    console.warn(
      "[Wargipay] AutoGoPay & Tripay belum dikonfigurasi — deposit otomatis dinonaktifkan (hanya transfer manual)."
    );
  }
}
