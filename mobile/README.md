# Wargipay Native

Aplikasi native Flutter generasi baru untuk Wargipay PPOB.

## Prinsip aplikasi

- Native Android Flutter, bukan WebView dan bukan PWA.
- Backend, akun, saldo, katalog, transaksi, dan provider tetap memakai API
  produksi Wargipay.
- Package ID tetap `id.wargipay.wargipay_app` agar versi `2.0.0+28` dapat
  menggantikan APK Wargipay sebelumnya.
- Tidak ada auto-installer APK lama. Distribusi rilis dilakukan melalui kanal
  Android resmi atau APK yang dibangun dari source ini.

## Menjalankan

```bash
flutter pub get
flutter analyze
flutter build apk --release
```

Backend production default: `https://wargipay.ajiputra.my.id`.
