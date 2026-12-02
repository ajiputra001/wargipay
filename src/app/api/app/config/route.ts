import { withApi } from "@/lib/api";
import { getAppSettings } from "@/lib/settings";
import { isAutogopayConfigured } from "@/lib/providers/autogopay";
import { isTripayConfigured } from "@/lib/providers/tripay";

export const dynamic = "force-dynamic";

/**
 * Konfigurasi ringan untuk aplikasi mobile (tanpa perlu login):
 * nama brand, tagline, dan nomor CS yang dipakai tombol bantuan.
 */
export const GET = withApi(async () => {
  const settings = await getAppSettings();
  return {
    appName: process.env.NEXT_PUBLIC_APP_NAME ?? "Wargipay",
    tagline: settings.brandTagline,
    // NEXT_PUBLIC_* di-inline saat build; CS_WHATSAPP dibaca saat runtime.
    csWhatsapp: (process.env.CS_WHATSAPP ?? process.env.NEXT_PUBLIC_CS_WHATSAPP ?? "").replace(/\D/g, ""),
    maintenance: settings.maintenanceMode,
    // Pembelian langsung (QRIS) tersedia bila salah satu gateway aktif.
    qrisEnabled: isAutogopayConfigured() || isTripayConfigured(),
  };
});
