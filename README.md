# Wargipay

Aplikasi web responsif (Mobile-First / PWA) untuk penjualan pulsa, paket data, token listrik PLN, top-up e-wallet, voucher game, pembayaran tagihan PPOB pascabayar, dan manajemen user/agen — lengkap dengan admin panel operasional.

**Mode produksi:** tidak ada akun demo, tidak ada transaksi simulasi, dan tidak ada provider palsu. Pembelian dan deposit otomatis hanya berjalan jika kredensial Digiflazz/Tripay sudah diisi dengan benar.

Stack: **Next.js App Router**, **TypeScript strict**, **Tailwind CSS**, komponen bergaya **Shadcn UI**, **Prisma + PostgreSQL**, **TanStack Query**, **Zustand**, **Zod**.

---

## 1. Status Produksi

- Data demo sudah dihapus dari seed.
- Seed hanya membuat kategori, pengaturan awal, dan **satu akun Super Admin** dari environment.
- Katalog produk **kosong sampai** admin melakukan sinkronisasi dari Digiflazz.
- Tanpa `DIGIFLAZZ_USERNAME` + `DIGIFLAZZ_API_KEY`, pembelian produk akan ditolak dengan pesan provider belum dikonfigurasi.
- Tanpa kredensial Tripay, metode deposit otomatis (QRIS/VA) disembunyikan; transfer manual tetap tersedia.
- Tidak ada tombol simulasi pembayaran, saldo palsu, atau akun contoh.

---

## 2. Fitur

### Member / Agen
- Registrasi & login nomor WhatsApp/email, PIN transaksi 6 digit (bcrypt).
- PIN salah 3x diblokir 15 menit; admin bisa reset.
- Dashboard biru responsif, kartu saldo realtime, bottom navigation.
- Auto-deteksi operator + normalisasi `+62`/`62`/`8` → `08`.
- Pulsa, paket data, masa aktif, token PLN, e-wallet, voucher game.
- Token PLN: cek ID pelanggan via Digiflazz → nama/tarif/daya → token 20 digit.
- Pascabayar: inquiry tagihan (`inq-pasca`) → bayar (`pay-pasca`) → struk.
- Deposit manual dengan kode unik, atau QRIS/VA melalui Tripay.
- Riwayat transaksi, auto-refund, buku besar mutasi saldo.
- Struk agen: edit harga jual, unduh PNG, cetak thermal 58mm, bagikan.
- Akun: profil, password, PIN, level harga, logout.

### Admin
- Dashboard analitik: saldo mengendap, deposit, omzet, profit harian/mingguan/bulanan, grafik 14 hari.
- Manajemen user: pencarian, filter role/status, detail, export CSV.
- Edit profil/level, inject/potong saldo, reset PIN/password, suspend/activate.
- Produk & markup per level (MEMBER/AGEN/VIP, fixed/percent).
- Sinkronisasi katalog & harga dari Digiflazz (prepaid + pascabayar).
- Validasi deposit manual, monitoring transaksi, manual retry, force refund.
- Audit trail setiap aksi sensitif.
- Pengaturan rekening, WhatsApp gateway, markup default, status integrasi.

---

## 3. Menjalankan

### Prasyarat
- Node.js 20+
- PostgreSQL 14+ (disarankan database managed untuk produksi)
- Akun Digiflazz Buyer + Tripay (untuk transaksi nyata)

### Development / VPS
```bash
npm install
cp .env.example .env
# edit .env: DATABASE_URL, AUTH_SECRET, ADMIN_*, provider keys

npx prisma db push          # atau: npx prisma migrate deploy
npx tsx prisma/seed.ts      # membuat kategori + admin pertama (bukan data demo)

npm run dev                 # http://localhost:3000
# atau production:
npm run build
npm start
```

Script praktis:
```bash
./start.sh          # production
./start.sh dev      # development (build .next-dev, tidak merusak .next)
./stop.sh
```

> Development memakai `.next-dev`; production memakai `.next`. Jangan mencampur keduanya.

### Build & production
```bash
npm run build
npm start
```

Deploy ke Vercel/Railway/VPS:
- Gunakan PostgreSQL managed (Neon, Supabase, RDS, Railway).
- Set semua environment di dashboard hosting.
- Jalankan `prisma migrate deploy` + `tsx prisma/seed.ts` sekali saat pertama deploy.
- Set `NEXT_PUBLIC_APP_URL` ke domain HTTPS final.
- Pastikan endpoint webhook dapat diakses publik.

### Server VPS + Cloudflare Tunnel (setup yang dipakai sekarang)

- App Next.js listen di `0.0.0.0:3000`, Postgres lokal, `cloudflared` meneruskan
  `wargipay.ajiputra.my.id` ke origin.
- **Ingress tunnel wajib `http://localhost:3000`**, bukan `https://` — origin tidak
  memakai TLS. Salah skema ini bikin semua request 502 dan log cloudflared berbunyi
  `tls: first record does not look like a TLS handshake`, sementara aplikasi Android
  hanya menampilkan "tidak dapat terhubung ke server". Cek dengan:
  ```bash
  journalctl -u cloudflared -n 30 --no-pager | grep -E "ingress|ERR"
  curl -sS -o /dev/null -w "%{http_code}\n" https://<domain>/api/app/version
  ```
- Jalur cadangan untuk aplikasi: `iptables -t nat -A PREROUTING -p tcp --dport 80 \
  -j REDIRECT --to-ports 3000`, sehingga `http://<IP-VPS>/api/...` tetap hidup walau
  domain/tunnel bermasalah.
- Rilis APK tanpa build ulang Next.js: ganti `public/wargipay.apk`, lalu sunting
  `public/app-version.json` (version + versionCode). Endpoint `/api/app/version`
  membaca file itu saat runtime; konstanta `src/lib/app-version.ts` hanya fallback.
- Gambar unggahan (banner/broadcast) disimpan di `var/uploads` — **di luar `public/`**,
  karena Next hanya menyajikan berkas `public` yang sudah ada saat build. Penyajiannya
  lewat `/api/media/...`. Sertakan folder `var/uploads` dalam backup.

### Identitas brand (logo & ikon)

Aset logo dibangun dari satu sumber: `LOGO AJIPUTRA/wp.png` (mark WP). Skrip
`scripts/build-brand-assets.py` menghasilkan seluruh turunannya:

| Berkas | Dipakai di |
|---|---|
| `public/logo-mark.png` | mark transparan (header, struk) |
| `public/logo-mark-white.png` | mark untuk latar biru/gelap (landing) |
| `public/logo-wargipay.png` | lockup teks gelap (latar terang) |
| `public/logo-wargipay-dark.png` | lockup teks putih (latar biru/gelap) |
| `public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon.ico` | ikon web/PWA |
| `mobile/assets/brand/*` | aset di aplikasi Android |

Ikon launcher Android dibuat oleh `flutter_launcher_icons` dari
`mobile/assets/brand/app-icon.png` + foreground `logo-mark-foreground.png`
(latar putih adaptif). Setelah mengganti logo: jalankan
`python3 scripts/build-brand-assets.py`, lalu
`cd mobile && dart run flutter_launcher_icons`, build ulang web + APK.
Naikkan `CACHE` di `public/sw.js` agar ikon lama di browser pengguna terbuang.

### Logo operator & brand layanan

Logo resmi operator (Telkomsel, Indosat, Tri, AXIS, XL, Smartfren) dan layanan
streaming/e-wallet (Netflix, Bstation, Disney+ Hotstar, iQIYI, Prime Video,
Spotify, Vidio, Viu, WeTV, YouTube, DANA, GoPay, OVO) disimpan di
`mobile/assets/brand/providers/` dan dipakai komponen `ProviderLogo` pada
pemilih provider. Brand tanpa berkas otomatis memakai ubin inisial.

Regenerasi: `python3 scripts/build-provider-logos.py`
(sumber: Wikimedia Commons + ikon Play Store; daftar berkas ada di skrip).

### Sinkronisasi katalog otomatis

Produk baru dari Digiflazz / VIP Reseller masuk otomatis lewat cron:

- Endpoint: `GET|POST /api/cron/sync-products` (header `Authorization: Bearer $CRON_SECRET`,
  atau `?token=`). Tanpa token → 401. Ada lock file `var/sync.lock` agar tidak tumpang tindih.
- Server menjalankan systemd timer **tiap 30 menit**:
  `wargipay-sync.timer` → `wargipay-sync.service` (curl ke localhost, membaca `CRON_SECRET`
  dari `/opt/wargipay/.env`).
- Cakupan default: Digiflazz prepaid + VIP Reseller (game/streaming). Pascabayar manual:
  `?pasca=1`.
- Cek status: `systemctl list-timers wargipay-sync.timer` dan
  `journalctl -u wargipay-sync.service -n 20`.
- Tombol "Sinkron" di panel admin tetap ada untuk sinkronisasi manual segera.

### Rekonsiliasi transaksi yang masih diproses

- Endpoint aman: `POST /api/cron/reconcile-transactions` dengan header
  `Authorization: Bearer $CRON_SECRET`.
- Endpoint mengecek maksimal 10 transaksi `PENDING` berumur maksimal 7 hari,
  memakai referensi asli yang sama. Timeout/hasil provider yang belum jelas tetap
  `PENDING`; endpoint tidak mengirim pesanan baru dan tidak memberi status sukses
  tanpa konfirmasi provider.
- Untuk memasang timer systemd user tiap 3 menit pada host aplikasi, jalankan:
  `./scripts/install-reconcile-timer.sh` (timer menargetkan `127.0.0.1:3000`,
  atau port dari `PORT`). Cek dengan `systemctl --user list-timers wargipay-reconcile.timer`.
- Alternatifnya jalankan timer server tiap 2–5 menit, misalnya:
  `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/reconcile-transactions`.
- Transaksi `PENDING` juga dicek dari halaman detail pengguna dan bisa di-retry
  admin lewat menu **Admin → Transaksi**.
- Bila hasil pengiriman order ke provider tidak pasti, pembelian saldo dibiarkan
  `PENDING` untuk rekonsiliasi dan tidak langsung direfund. Ini mencegah risiko
  saldo kembali sementara order ternyata telah diterima provider.

### Web & aplikasi berjalan berdampingan

- Halaman member web aktif kembali: `/dashboard`, `/riwayat`, `/deposit`, `/akun`,
  `/pascabayar`, `/mutasi`, plus `/register`. Middleware hanya memeriksa sesi
  (belum login → `/login?next=…`), bukan lagi mengalihkan ke `/download`.
- Panel admin tetap dibatasi role ADMIN/SUPERADMIN; member yang membuka `/admin`
  dikembalikan ke `/dashboard`.
- Web juga mendukung pembayaran langsung per transaksi: checkout punya pilihan
  **Saldo / QRIS**, halaman `/bayar/[refId]` menampilkan QR, hitung mundur, cek status,
  dan batalkan. Transaksi *Belum dibayar* bisa dilanjutkan dari detail transaksi.

### Pembelian dengan pembayaran langsung (QRIS)

Selain potong saldo, pengguna bisa membayar per transaksi lewat QRIS:

- `POST /api/transactions/direct` — validasi produk/nomor + PIN, membuat transaksi
  `AWAITING_PAYMENT` dan QRIS dinamis (AutoGoPay, fallback Tripay). Saldo tidak dipotong.
- Webhook AutoGoPay/Tripay menandai lunas → order otomatis dikirim ke provider H2H
  (`markDirectPaymentPaid`). Idempoten; pembayaran yang telat (setelah kedaluwarsa)
  tetap diproses.
- `POST /api/transactions/[refId]/payment-sync` untuk cek status ke gateway,
  `.../payment-cancel` untuk membatalkan QRIS AutoGoPay.
- Aturan: satu QRIS aktif per pengguna, berlaku 15 menit. Jika provider gagal setelah
  dibayar, dana dikreditkan ke saldo (refund otomatis).
- Aplikasi menampilkan layar pembayaran (QR, hitung mundur, cek status, batalkan) dan
  transaksi "Belum dibayar" bisa dilanjutkan dari Riwayat.

### Sesi login (web vs aplikasi)

- **Web** memakai cookie `wgp_session` (httpOnly, 7 hari).
- **Aplikasi mobile** memakai token Bearer: respons login/register menyertakan
  `sessionToken` (JWT 30 hari). Aplikasi menyimpannya di SharedPreferences dan
  mengirim `Authorization: Bearer …` di setiap request. Server menerima keduanya
  (`getSession()` mengecek header dulu, lalu cookie), sehingga sesi tetap hidup
  walau cookie jar perangkat gagal menulis berkas.
- Saat pertama kali membuka versi baru, cookie lama (bila masih valid) disalin
  otomatis menjadi token — pengguna tidak perlu login ulang karena update.
- Logout menghapus token + cookie; respons 401 `UNAUTHORIZED` juga membuang token
  agar tidak dipakai ulang.

### Penandatanganan APK & pembaruan sekali klik

- APK rilis **wajib** ditandatangani kunci tetap (`mobile/android/app/wargipay-release.jks`
  + `mobile/android/key.properties`). Jangan hapus/regenerasi kunci ini: Android menolak
  update bila sidik jari sertifikat berubah (gejala: "App not installed", harus uninstall).
  Cadangan kunci ada di server `/opt/wargipay-keys/` (mode 600).
- Rilis baru:
  1. naikkan `version` di `mobile/pubspec.yaml` (mis. `1.3.1+11`),
  2. `cd mobile && flutter build apk --release`,
  3. `scripts/publish-apk.sh` — menghitung SHA-256 + ukuran, memperbarui
     `public/app-version.json`, mengunggah APK & metadata, lalu memverifikasi endpoint.
- Aplikasi memeriksa versi saat dibuka/kembali ke depan (maks tiap 30 menit), menampilkan
  banner "Pembaruan tersedia" di beranda, mengunduh dengan progres, memverifikasi
  SHA-256, lalu membuka installer Android. Data & sesi tetap karena APK dipasang menimpa.
- `minVersionCode` di metadata dipakai untuk memaksa pembaruan (dialog tidak bisa ditutup).

### Banner promo & broadcast in-app

- **Banner** (`/admin/banners`): unggah gambar (PNG/JPG/WEBP/GIF, maks 5 MB), isi judul,
  label, tautan, urutan, dan jadwal tayang. Banner aktif tampil di carousel beranda app.
- **Broadcast** (`/admin/broadcasts`): tulis judul + isi (maks 600 karakter), pilih audiens
  (semua / member / agen / VIP), lalu kirim. Aplikasi menarik broadcast saat dibuka atau
  di-refresh, memunculkan notifikasi lokal sekali, dan menyimpannya di kotak masuk.
  Tidak memerlukan Firebase/FCM.
- **Katalog streaming**: kategori `streaming` diisi dari VIP Reseller. Jalankan
  `POST /api/admin/products/sync?provider=vipayment&scope=split` (atau tombol sinkron di
  halaman Produk). Brand yang mengandung nama layanan streaming (Netflix, Spotify, Vidio,
  Disney, WeTV, dst.) dipetakan otomatis ke kategori `streaming`.


---

## 4. Environment Penting

```env
DATABASE_URL="postgresql://..."
AUTH_SECRET="hasil openssl rand -base64 32"
NEXT_PUBLIC_APP_URL="https://domain-anda.com"
NEXT_PUBLIC_CS_WHATSAPP="628xxxxxxxxxx"   # opsional

ADMIN_NAME="Administrator"
ADMIN_EMAIL="admin@domain-anda.com"
ADMIN_PHONE="08xxxxxxxxxx"
ADMIN_PASSWORD="password-kuat-minimal-10-karakter"
ADMIN_PIN="6digit"

VIPAYMENT_API_ID=""
VIPAYMENT_API_KEY=""
VIPAYMENT_BASE_URL="https://vip-reseller.co.id/api"

DIGIFLAZZ_USERNAME=""
DIGIFLAZZ_API_KEY=""
DIGIFLAZZ_WEBHOOK_SECRET="samakan-dengan-dashboard-digiflazz"
DIGIFLAZZ_BASE_URL="https://api.digiflazz.com/v1"

TRIPAY_API_KEY=""
TRIPAY_PRIVATE_KEY=""
TRIPAY_MERCHANT_CODE=""
TRIPAY_BASE_URL="https://tripay.co.id/api"

WHATSAPP_GATEWAY_URL=""
WHATSAPP_GATEWAY_TOKEN=""
WHATSAPP_GATEWAY_SENDER=""

MANUAL_BANK_BCA=""
MANUAL_BANK_BCA_NAME=""
MANUAL_BANK_BRI=""
MANUAL_BANK_BRI_NAME=""
```

Jika database sudah memiliki admin, seed tidak akan mengubah password admin. Ganti password lewat menu Akun setelah login pertama.

---

## 5. Bootstrap Admin

Seed **tidak** membuat akun demo. Saat database masih kosong:

1. Isi `ADMIN_*` di `.env`.
2. Jalankan:
   ```bash
   npx tsx prisma/seed.ts
   ```
3. Login memakai `ADMIN_EMAIL` atau `ADMIN_PHONE` + `ADMIN_PASSWORD`, lalu PIN `ADMIN_PIN`.
4. Segera ganti password dan PIN dari menu Akun.

Jika admin sudah ada, seed hanya memastikan kategori dan pengaturan awal tersedia.

---

## 6. Integrasi Provider H2H

Aplikasi mendukung **dua provider H2H sekaligus**. Provider ditentukan per produk
(`Product.provider`), sehingga VIP Reseller dan Digiflazz bisa berjalan bersamaan.
Semua transaksi melewati router `src/lib/providers/index.ts`.

| Jenis produk | VIP Reseller | Digiflazz |
| --- | --- | --- |
| Pulsa, paket data, masa aktif, e-wallet, game, token PLN | ✅ | ✅ |
| Pascabayar (PLN/PDAM/BPJS/internet/TV) + inquiry tagihan | — | ✅ |
| Cek ID pelanggan PLN sebelum beli token | — | ✅ |

### 6.1 VIP Reseller (VIPayment)

1. Isi `VIPAYMENT_API_ID` dan `VIPAYMENT_API_KEY` (dashboard vip-reseller.co.id → menu API).
2. **Whitelist IP server** di dashboard → Pengaturan API. Tanpa whitelist semua request ditolak
   dengan pesan `IP x.x.x.x is not permitted`. Cek IP publik server:
   ```bash
   curl -s https://api.ipify.org
   ```
3. Daftarkan URL callback:
   ```
   https://domain-anda.com/api/webhooks/vipayment
   ```
   Signature callback yang diverifikasi: `X-Client-Signature: md5(API_ID + API_KEY)`.
4. Sinkron katalog: **Admin → Produk & Markup → Sinkron H2H**, atau
   `POST /api/admin/products/sync?provider=vipayment` (pakai `all` untuk keduanya).
5. Diagnostik: `npm run provider:check` atau **Admin → Pengaturan → Tes Koneksi Provider**
   (menampilkan saldo dan pesan error mentah provider).

Catatan teknis:

- Request `application/x-www-form-urlencoded`: `key`, `sign`, `type`, `service`, `data_no`
  (+ `data_zone` untuk game). Endpoint: `/api/prepaid`, `/api/game-feature`, `/api/profile`.
- `sign` bersifat statis: `md5(API_ID + API_KEY)` (beda dengan Digiflazz yang per-transaksi).
- VIP membuat `trxid` sendiri → disimpan di `Transaction.providerRef` dan dipakai untuk cek status
  maupun mencocokkan callback.
- Pemetaan status: `waiting`/`processing` → `PENDING`, `success` → `SUCCESS`,
  `error` → `FAILED` (+ refund hanya setelah status gagal terkonfirmasi provider).
- SKU katalog VIP diberi prefix `VP-` supaya tidak bentrok dengan SKU Digiflazz pada kolom unik
  `Product.sku`. Kode asli tetap di `Product.providerSku`.
- Produk pascabayar tidak diimpor dari VIP karena provider ini belum menyediakan API inquiry tagihan.

**Grup paket otomatis.** Nama produk provider dirapikan menjadi grup yang mudah dicari
(Indosat: Freedom, Freedom Combo, Freedom Longlife, Jabodetabek, Mini, Apps, Gift Data,
Umroh & Haji, Reguler; Telkomsel: By.U, OMG!, Orbit, Ilmupedia, Combo Sakti, dst).
Aturannya ada di `src/lib/product-family.ts` dan disimpan di kolom `Product.family` saat sinkronisasi.
Halaman paket data menampilkan grup dulu (jumlah paket + harga mulai), baru daftar paketnya.

**Rekonsiliasi PENDING.** Jika webhook belum terpasang (mis. saat pengembangan lokal),
buka **Admin → Transaksi → Cek Status Pending**. Endpoint `POST /api/admin/transactions/reconcile`
mengecek transaksi PENDING dalam 7 hari terakhir langsung ke provider
(Digiflazz memakai `ref_id`, VIP Reseller memakai `trxid`). Timeout dan status yang belum
jelas dibiarkan PENDING; hanya status final dari provider yang menyelesaikan transaksi/refund.

### 6.2 Digiflazz

Isi `DIGIFLAZZ_USERNAME` dan `DIGIFLAZZ_API_KEY` dari dashboard Digiflazz, lalu restart aplikasi.

### Sinkronisasi katalog
Login admin → **Produk & Markup** → **Sinkron H2H**.

Sistem memanggil:
- `POST /v1/price-list` dengan `cmd: "prepaid"`
- `POST /v1/price-list` dengan `cmd: "pasca"`

Produk yang belum ada akan dibuat otomatis; harga modal diperbarui; markup yang sudah diatur admin tidak ditimpa.

### Transaksi
- Prabayar: `POST /v1/transaction` (`buyer_sku_code`, `customer_no`, `ref_id`, signature MD5).
- Pascabayar inquiry: `commands: "inq-pasca"`.
- Pascabayar bayar: `commands: "pay-pasca"` dengan `ref_id` yang sama.
- Cek status pascabayar: `commands: "status-pasca"`.
- Cek saldo H2H: `POST /v1/cek-saldo`.

### Webhook
Daftarkan URL:
```
https://domain-anda.com/api/webhooks/digiflazz
```Set secret yang sama dengan `DIGIFLAZZ_WEBHOOK_SECRET`.

Verifikasi yang dipakai:
```
X-Hub-Signature: sha1=HMAC_SHA1(rawBody, DIGIFLAZZ_WEBHOOK_SECRET)
```
Webhook idempoten: hanya transisi `PENDING` → `SUCCESS`/`FAILED`; callback berulang tidak menambah saldo.

---

## 7. Payment Gateway

Dua gateway deposit otomatis didukung, dan bisa aktif bersamaan:

| Gateway | Metode | Webhook |
| --- | --- | --- |
| AutoGoPay (autogopay.site) | QRIS GoPay/ShopeePay/Interactive + payment link | `/api/webhooks/autogopay` |
| Tripay | Virtual Account (QRIS opsional) | `/api/webhooks/tripay` |

QRIS otomatis memakai **AutoGoPay** bila `AUTOGOPAY_API_KEY` terisi; kalau tidak, fallback ke Tripay.
Transfer manual selalu tersedia.

### 7.1 AutoGoPay (QRIS)

Isi `AUTOGOPAY_API_KEY` dari dashboard autogopay.site (menu Autentikasi), dan opsional
`AUTOGOPAY_BASE_URL` (default `https://v1-gateway.autogopay.site`).

- Generate QRIS: `POST /qris/generate` body `{ amount }` → `transaction_id`, `qr_string`, `qr_url`, `checkout_url`.
- `transaction_id` AutoGoPay disimpan di `Deposit.providerRef` karena API tidak menerima `order_id` kita.
- Webhook: header `X-Signature: HMAC_SHA256(rawBody, AUTOGOPAY_API_KEY)`, event `transaction.received`, status `PAID`.
- Daftarkan callback di dashboard: `https://domain-anda.com/api/webhooks/autogopay`.
- Whitelist IP server opsional (Pengaturan → Whitelist IP).
- Tombol **Cek Status** pada halaman deposit memanggil `POST /api/deposits/[refId]/sync`
  (cek `POST /qris/status`) — berguna bila webhook belum aktif.
- Jangan generate QRIS berulang untuk deposit yang sama (aturan provider).

### 7.2 Tripay (Virtual Account)

Isi:
- `TRIPAY_API_KEY`
- `TRIPAY_PRIVATE_KEY`
- `TRIPAY_MERCHANT_CODE`
- `TRIPAY_BASE_URL` (`https://tripay.co.id/api` production / sandbox sesuai akun)

Tanpa kredensial Tripay, Virtual Account disembunyikan; QRIS tetap bisa lewat AutoGoPay.

Daftarkan callback:
```
https://domain-anda.com/api/webhooks/tripay
```
Verifikasi:
```
X-Callback-Signature = HMAC_SHA256(rawBody, TRIPAY_PRIVATE_KEY)
```
Deposit hanya diproses sekali (row lock + status `PENDING`).

---

## 8. WhatsApp Gateway (Opsional)

Isi `WHATSAPP_GATEWAY_URL` dan `WHATSAPP_GATEWAY_TOKEN`. Helper di `src/lib/whatsapp.ts` mengirim notifikasi deposit/transaksi dan menyimpan setiap percobaan di `NotificationLog`.

Sesuaikan format payload dengan gateway yang dipakai (Fonnte, Wablas, WATZAP, WA Business API, dll.).

---

## 9. Keamanan & Konsistensi Data

- Session JWT httpOnly, cookie Secure di production.
- Password bcrypt 12 rounds; PIN bcrypt 10 rounds.
- PIN attempt counter dan lock tersimpan di database.
- Login/register/transaksi dibatasi rate limiter; untuk multi-instance produksi gunakan Redis.
- Setiap pembelian, refund, deposit, dan penyesuaian saldo memakai:
  - `prisma.$transaction`
  - `SELECT ... FOR UPDATE` pada baris wallet
  - pencatatan `balance_before` / `balance_after`
- Ref unik: `WGP-TRX-...`, `WGP-DEP-...`.
- Idempotency key pada transaksi.
- Webhook Tripay & Digiflazz idempoten.
- `AdminAuditLog` mencatat admin, target, aksi, nilai lama/baru, alasan, IP, dan waktu.
- Admin tidak dapat memblokir/mengubah role sendiri secara sembarangan; role admin hanya dapat dikelola Super Admin.

---

## 10. Logo Brand

Logo yang dipakai saat ini tersimpan di:

- `public/logo-wargipay.png` — logo lengkap (transparan) untuk background terang.
- `public/logo-mark.png` — mark W untuk background gelap, struk, dan favicon.
- `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, `public/favicon.ico` — ikon PWA/favicon.

Logo diterapkan di landing page, login/register, dashboard member, sidebar admin, struk, favicon, dan manifest PWA. Untuk mengganti logo, timpa file di atas lalu jalankan ulang build.

---

## 11. Struktur Singkat

```
src/
├── app/
│   ├── (member)/          # dashboard, layanan, pascabayar, deposit, riwayat, mutasi, akun
│   ├── admin/             # dashboard, users, products, deposits, transactions, audit, settings
│   ├── api/               # auth, wallet, transactions, deposits, inquiry, admin, webhooks
│   ├── login, register, suspend/
│   └── page.tsx
├── components/            # member, admin, auth, ui
├── lib/
│   ├── auth/              # session, password, PIN
│   ├── providers/         # Digiflazz, Tripay, inquiry
│   ├── services/          # transaksi, deposit, catalog sync
│   ├── wallet.ts          # row-lock debit/credit/adjust
│   └── money.ts           # Decimal & markup
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts            # bootstrap produksi (tanpa demo)
│   └── migrations/
└── types/api.ts
```

---

## 12. Checklist Sebelum Publik

- [ ] `AUTH_SECRET` acak minimal 32 karakter.
- [ ] `NEXT_PUBLIC_APP_URL` domain HTTPS.
- [ ] `ADMIN_*` diisi; password & PIN diganti setelah login.
- [ ] Database backup otomatis.
- [ ] Digiflazz username/API key valid + saldo deposit cukup.
- [ ] Produk sudah disinkronkan dan markup dicek untuk MEMBER/AGEN/VIP.
- [ ] Tripay production aktif; callback URL terdaftar.
- [ ] `DIGIFLAZZ_WEBHOOK_SECRET` sama dengan dashboard Digiflazz.
- [ ] Rekening manual diisi di `/admin/settings`.
- [ ] WhatsApp gateway diuji (opsional).
- [ ] Uji transaksi kecil dengan nominal nyata sebelum promosi.
- [ ] Rate limiter multi-instance (Redis) bila deploy lebih dari satu instance.

---

© Wargipay
