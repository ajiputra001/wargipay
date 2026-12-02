/**
 * Metadata versi aplikasi mobile.
 * Perbarui angka ini setiap merilis APK baru — aplikasi Flutter akan
 * membandingkan versionCode dengan versi terpasang dan menawarkan update.
 */
export const APP_VERSION = {
  version: "1.7.7",
  versionCode: 27,
  url: "/api/app/download",
  notes: [
    "Deskripsi produk dari provider dibersihkan — tidak ada lagi tag HTML berantakan",
    "Nama & deskripsi produk dipotong rapi (maks 2 baris) di daftar produk",
    "Pembaruan sekali klik: unduh + pasang langsung dari aplikasi",
    "APK ditandatangani kunci tetap — update berikutnya tanpa uninstall",
  ],
  minVersionCode: 0,
  sha256: "",
  size: 0,
  releasedAt: "2026-11-19",
};
