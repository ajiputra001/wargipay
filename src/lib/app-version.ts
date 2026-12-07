/**
 * Metadata distribusi APK native.
 * Perbarui angka ini setiap merilis APK baru.
 */
export const APP_VERSION = {
  version: "2.0.7",
  versionCode: 35,
  url: "/api/app/download",
  notes: [
    "Kolom nomor HP kini pintar: nomor gaya WhatsApp (+62823-7746-xxx, 62…, spasi/strip/kurung) otomatis dikonversi ke 08xxxxxxxxxx",
    "Nomor yang dikirim ke checkout selalu bersih — tidak ada lagi +62/strip yang menyebabkan gagal",
    "Deteksi operator & pesan bantuan kini memakai nomor yang sudah dirapikan",
  ],
  minVersionCode: 0,
  sha256: "b9a2665b9902d4b2ff37227c5c1eb7870c0e312acc5dec8ef704898f3860ba31",
  size: 60745049,
  releasedAt: "2026-12-07",
};
