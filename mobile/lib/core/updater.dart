import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter/material.dart';
import 'package:open_filex/open_filex.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';

/// Auto-update APK.
///
/// Alur: cek versi → unduh APK → verifikasi SHA-256 → buka installer Android.
/// APK rilis ditandatangani dengan kunci tetap, jadi installer menimpa versi
/// lama (data & sesi tetap) tanpa perlu uninstall.
///
/// Pemeriksaan berjalan:
///  - saat aplikasi dibuka (selalu, tanpa jeda),
///  - saat kembali ke depan (maks tiap 3 menit),
///  - berkala tiap 5 menit selama aplikasi terbuka,
///  - saat pengguna menarik-refresh beranda atau membuka menu Akun.
class Updater {
  static const _lastCheckKey = "wargipay.last_update_check";
  static const _remindKey = "wargipay.update_remind_at";
  static const _cacheKey = "wargipay.update_info";
  static const _installAtKey = "wargipay.install_attempt_at";
  static const _installTargetKey = "wargipay.install_target_code";
  static const _throttle = Duration(minutes: 3);

  /// Info versi baru yang tersedia; dipakai banner beranda.
  static final ValueNotifier<Map?> pending = ValueNotifier<Map?>(null);

  static bool _busy = false;
  static Timer? _timer;

  /// Selalu baca ulang dari package manager: setelah update terpasang,
  /// proses lama bisa masih hidup dan nilai lama tidak boleh dipakai.
  static Future<int> _currentCode() async {
    try {
      final info = await PackageInfo.fromPlatform();
      return int.tryParse(info.buildNumber) ?? 0;
    } catch (_) {
      return 0;
    }
  }

  // ── Cache metadata (banner instan saat aplikasi dibuka) ──────────────────

  /// Tampilkan banner langsung dari metadata terakhir, tanpa menunggu jaringan.
  static Future<void> primeFromCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_cacheKey);
      if (raw == null || raw.isEmpty) return;
      final cached = Map<String, dynamic>.from(jsonDecode(raw) as Map);
      final latest = (cached["versionCode"] as num?)?.toInt() ?? 0;
      if (latest > await _currentCode()) pending.value = cached;
    } catch (_) {}
  }

  static Future<void> _saveCache(Map data) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_cacheKey, jsonEncode(data));
    } catch (_) {}
  }

  static Future<void> _clearCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_cacheKey);
    } catch (_) {}
  }

  // ── Verifikasi setelah installer ditutup ─────────────────────────────────

  static Future<void> _markInstallAttempt(int targetCode) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_installAtKey, DateTime.now().millisecondsSinceEpoch);
      await prefs.setInt(_installTargetKey, targetCode);
    } catch (_) {}
  }

  static Future<void> _clearInstallAttempt() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_installAtKey);
      await prefs.remove(_installTargetKey);
    } catch (_) {}
  }

  /// Dipanggil saat aplikasi kembali ke depan (setelah installer Android).
  /// Kalau versi terpasang belum berubah, beri penjelasan + tawaran ulang.
  static Future<void> onResume(BuildContext context) async {
    final current = await _currentCode();
    final info = pending.value;

    if (info != null) {
      final latest = (info["versionCode"] as num?)?.toInt() ?? 0;
      if (current >= latest) {
        // Berhasil diperbarui — bersihkan banner & cache.
        pending.value = null;
        await _clearCache();
        await _clearInstallAttempt();
        return;
      }
    }

    try {
      final prefs = await SharedPreferences.getInstance();
      final at = prefs.getInt(_installAtKey) ?? 0;
      final target = prefs.getInt(_installTargetKey) ?? 0;
      if (at > 0 && target > current) {
        final age = DateTime.now().difference(DateTime.fromMillisecondsSinceEpoch(at));
        // Beri jeda: installer mungkin masih terbuka.
        if (age > const Duration(seconds: 15) && age < const Duration(minutes: 30)) {
          await _clearInstallAttempt();
          if (!context.mounted) return;
          await _showInstallFailed(context, target);
          return;
        }
      }
    } catch (_) {}

    if (!context.mounted) return;
    await check(context);
  }

  static Future<void> _showInstallFailed(BuildContext context, int targetCode) async {
    final url = "${pending.value?["url"] ?? ""}";
    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Row(children: [
          Icon(Icons.error_outline, color: Color(0xFFDC2626)),
          SizedBox(width: 8),
          Expanded(
            child: Text("Pembaruan belum terpasang",
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
          ),
        ]),
        content: const Text(
          "Installer ditutup sebelum pembaruan selesai, atau pemasangan ditolak sistem.\n\n"
          "Coba lagi, dan pastikan izin \"Instal aplikasi tidak dikenal\" untuk Wargipay aktif. "
          "Jika tetap gagal, unduh manual dari situs lalu pasang.",
          style: TextStyle(fontSize: 11.5, height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.pop(dialogContext);
              if (pending.value != null) downloadAndInstall(context, pending.value!);
            },
            child: const Text("Coba Lagi"),
          ),
          FilledButton(
            onPressed: () {
              Navigator.pop(dialogContext);
              _openUrl(url);
            },
            child: const Text("Unduh Manual"),
          ),
        ],
      ),
    );
  }

  // ── Pemeriksaan ──────────────────────────────────────────────────────────

  /// Ambil metadata versi terbaru tanpa dialog (dipakai timer & refresh).
  static Future<void> refreshQuiet() async {
    if (_busy) return;
    _busy = true;
    try {
      final current = await _currentCode();
      final data = await Api.instance.appVersion();
      final latest = (data["versionCode"] as num?)?.toInt() ?? 0;
      if (latest > current) {
        pending.value = data;
        await _saveCache(data);
      } else {
        pending.value = null;
        await _clearCache();
      }
    } catch (_) {
      // diamkan: banner yang sudah ada tetap tampil.
    } finally {
      _busy = false;
    }
  }

  static Future<void> check(
    BuildContext context, {
    bool silent = true,
    bool force = false,
    // Saat aplikasi dibuka, tampilkan popup untuk versi baru tanpa menunggu
    // jeda "ingatkan nanti". Jeda tetap berlaku untuk cek berkala.
    bool promptOnBoot = false,
  }) async {
    if (_busy) return;
    _busy = true;
    try {
      final current = await _currentCode();

      if (force || !await _checkedRecently()) {
        final data = await Api.instance.appVersion();
        await _rememberCheck();
        final latest = (data["versionCode"] as num?)?.toInt() ?? 0;
        if (latest > current) {
          pending.value = data;
          await _saveCache(data);
        } else {
          pending.value = null;
          await _clearCache();
          if (!silent && context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text("Aplikasi sudah versi terbaru.")));
          }
          return;
        }
      }

      final data = pending.value;
      if (data == null) return;

      final minCode = (data["minVersionCode"] as num?)?.toInt() ?? 0;
      final mandatory = current < minCode;

      if (!context.mounted) return;
      if (mandatory) {
        await _showDialog(context, data, mandatory: true);
        return;
      }
      if (!silent) {
        await _showDialog(context, data, mandatory: false);
        return;
      }
      if (!promptOnBoot && await _remindedRecently()) return;
      if (!context.mounted) return;
      await _showDialog(context, data, mandatory: false);
    } catch (_) {
      if (!silent && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text("Gagal memeriksa pembaruan. Coba lagi nanti.")));
      }
    } finally {
      _busy = false;
    }
  }

  /// Cek berkala setiap 5 menit selama aplikasi terbuka.
  static void startPeriodic() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(minutes: 5), (_) => refreshQuiet());
  }

  static void stopPeriodic() {
    _timer?.cancel();
    _timer = null;
  }

  /// Dipanggil dari banner beranda: langsung tawarkan pembaruan.
  static Future<void> promptInstall(BuildContext context) async {
    var data = pending.value;
    if (data == null) {
      await refreshQuiet();
      data = pending.value;
    }
    if (data == null) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text("Aplikasi sudah versi terbaru.")));
      }
      return;
    }
    if (!context.mounted) return;
    await _showDialog(context, data, mandatory: false);
  }

  // ── Throttle & pengingat ──────────────────────────────────────────────────

  static Future<bool> _checkedRecently() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final last = prefs.getInt(_lastCheckKey) ?? 0;
      final at = DateTime.fromMillisecondsSinceEpoch(last);
      return DateTime.now().difference(at) < _throttle;
    } catch (_) {
      return false;
    }
  }

  static Future<void> _rememberCheck() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_lastCheckKey, DateTime.now().millisecondsSinceEpoch);
    } catch (_) {}
  }

  static Future<bool> _remindedRecently() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final at = prefs.getInt(_remindKey) ?? 0;
      return DateTime.now().difference(DateTime.fromMillisecondsSinceEpoch(at)) <
          const Duration(hours: 1);
    } catch (_) {
      return false;
    }
  }

  static Future<void> _remindLater() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_remindKey, DateTime.now().millisecondsSinceEpoch);
    } catch (_) {}
  }

  // ── Dialog ────────────────────────────────────────────────────────────────

  static Future<void> _showDialog(
    BuildContext context,
    Map data, {
    required bool mandatory,
  }) async {
    final version = "${data["version"] ?? ""}";
    final notes = (data["notes"] as List?)?.map((e) => "• $e").join("\n") ?? "";
    final size = (data["size"] as num?)?.toInt() ?? 0;
    final sizeLabel = size > 0 ? " · ${(size / 1024 / 1024).toStringAsFixed(1)} MB" : "";

    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      barrierDismissible: !mandatory,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Row(children: [
          Icon(mandatory ? Icons.system_update_alt : Icons.system_update,
              color: const Color(0xFF1D4ED8)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(mandatory ? "Pembaruan Wajib" : "Pembaruan Tersedia",
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
          ),
        ]),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text("Versi $version$sizeLabel",
                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
              if (notes.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(notes,
                    style: const TextStyle(fontSize: 11, height: 1.5, color: Colors.black87)),
              ],
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                    color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(10)),
                child: const Row(children: [
                  Icon(Icons.verified_user_outlined, size: 16, color: Color(0xFF1D4ED8)),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                        "Update dipasang menimpa aplikasi lama — akun, saldo, dan data tetap aman. Tidak perlu uninstall.",
                        style: TextStyle(fontSize: 10, height: 1.4, color: Color(0xFF1E3A8A))),
                  ),
                ]),
              ),
            ],
          ),
        ),
        actions: [
          if (!mandatory)
            TextButton(
              onPressed: () {
                _remindLater();
                Navigator.pop(dialogContext);
              },
              child: const Text("Nanti"),
            ),
          FilledButton.icon(
            onPressed: () {
              Navigator.pop(dialogContext);
              downloadAndInstall(context, data);
            },
            icon: const Icon(Icons.download, size: 16),
            label: const Text("Perbarui Sekarang"),
          ),
        ],
      ),
    );
  }

  static Future<void> _showError(BuildContext context, String message, String manualUrl) async {
    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text("Pembaruan Gagal", style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
        content: Text(message, style: const TextStyle(fontSize: 11.5, height: 1.5)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text("Tutup"),
          ),
          if (manualUrl.isNotEmpty)
            FilledButton(
              onPressed: () {
                Navigator.pop(dialogContext);
                _openUrl(manualUrl);
              },
              child: const Text("Unduh Manual"),
            ),
        ],
      ),
    );
  }

  static Future<void> _openUrl(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  // ── Unduh & pasang ────────────────────────────────────────────────────────

  static Future<void> downloadAndInstall(BuildContext context, Map data) async {
    final version = "${data["version"] ?? ""}";
    final url = "${data["url"] ?? ""}";
    final expectedSha = "${data["sha256"] ?? ""}".toLowerCase();
    final expectedSize = (data["size"] as num?)?.toInt() ?? 0;

    final progress = ValueNotifier<double>(0);
    var closed = false;

    void closeProgress() {
      if (closed) return;
      closed = true;
      Navigator.of(context, rootNavigator: true).pop();
    }

    if (!context.mounted) return;
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text("Mengunduh pembaruan…",
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
        content: ValueListenableBuilder<double>(
          valueListenable: progress,
          builder: (_, value, __) => Column(mainAxisSize: MainAxisSize.min, children: [
            LinearProgressIndicator(value: value <= 0 ? null : value),
            const SizedBox(height: 10),
            Text(
              value <= 0
                  ? "Menyiapkan…"
                  : "${(value * 100).toStringAsFixed(0)}% · versi $version",
              style: const TextStyle(fontSize: 11, color: Colors.grey),
            ),
          ]),
        ),
      ),
    );

    var path = "";
    try {
      final dir = await getTemporaryDirectory();
      path = "${dir.path}/wargipay-$version.apk";

      // Tambahkan versi di query agar cache Cloudflare/CDN tidak menyajikan
      // APK lama (penyebab update "tidak pernah berhasil").
      final bustedUrl =
          url.contains("?") ? "$url&v=$version" : "$url?v=$version";

      Object? lastError;
      for (var attempt = 1; attempt <= 2; attempt++) {
        try {
          await Api.instance.downloadApk(bustedUrl, path, onProgress: (received, total) {
            if (total > 0) progress.value = received / total;
          });
          lastError = null;
          break;
        } catch (error) {
          lastError = error;
          progress.value = 0;
          if (attempt == 1) await Future.delayed(const Duration(seconds: 2));
        }
      }
      if (lastError != null) throw lastError;

      final file = File(path);
      if (!await file.exists()) throw Exception("File unduhan tidak ditemukan.");
      final length = await file.length();
      if (length < 5 * 1024 * 1024) throw Exception("Ukuran file tidak wajar (${length ~/ 1024} KB).");
      if (expectedSize > 0 && length != expectedSize) {
        throw Exception("Ukuran file tidak sesuai ($length ≠ $expectedSize byte).");
      }
      if (expectedSha.length == 64) {
        final digest = await sha256.bind(file.openRead()).first;
        if (digest.toString() != expectedSha) {
          throw Exception("Berkas unduhan rusak (SHA-256 tidak cocok).");
        }
      }

      if (!context.mounted) return;
      closeProgress();

      // Catat percobaan + tunda dialog sejenak agar tidak langsung muncul lagi
      // saat pengguna kembali dari installer.
      await _markInstallAttempt((data["versionCode"] as num?)?.toInt() ?? 0);
      await _remindLater();

      final result = await OpenFilex.open(path);
      if (result.type != ResultType.done && context.mounted) {
        await _showError(
          context,
          "Installer tidak bisa dibuka (${result.message}).\n\n"
              "Pastikan izin \"Instal aplikasi tidak dikenal\" untuk Wargipay sudah aktif, "
              "lalu coba lagi. APK sudah tersimpan di:\n$path",
          url,
        );
      }
    } catch (error) {
      if (!context.mounted) return;
      closeProgress();
      await _showError(
        context,
        "Gagal mengunduh pembaruan.\n\n${error is ApiException ? error.message : error}\n\n"
            "Periksa koneksi lalu coba lagi, atau unduh manual dari situs.",
        url,
      );
    } finally {
      progress.dispose();
    }
  }
}
