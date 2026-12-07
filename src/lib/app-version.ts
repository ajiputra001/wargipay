/**
 * Metadata distribusi APK native.
 * Perbarui angka ini setiap merilis APK baru.
 */
export const APP_VERSION = {
  version: "2.0.8",
  versionCode: 36,
  url: "/api/app/download",
  notes: [
    "Pipeline 'sat set': server mem-ping provider otomatis 8-110 detik setelah order — tidak menunggu cron/webhook",
    "Halaman detail kini mem-ping provider langsung saat status PENDING (tiap 12 detik)",
    "Cron rekonsiliasi diperketat dari 3 menit menjadi 1 menit",
  ],
  minVersionCode: 0,
  sha256: "6c8a5dfa37f425c74cefc6b820fc34f5de7be93ce649ad42a65d320d96ef29bb",
  size: 60745049,
  releasedAt: "2026-12-07",
};
