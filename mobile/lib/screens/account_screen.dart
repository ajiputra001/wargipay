import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/store.dart';
import '../core/updater.dart';
import 'login_screen.dart';

class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key});
  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  String version = "";
  int totalTransactions = 0;

  @override
  void initState() {
    super.initState();
    _loadVersion();
    _loadStats();
  }

  Future<void> _loadVersion() async {
    try {
      final info = await PackageInfo.fromPlatform();
      if (mounted) setState(() => version = "v${info.version} (${info.buildNumber})");
    } catch (_) {}
  }

  Future<void> _loadStats() async {
    try {
      final data = await Api.instance.transactions();
      if (mounted) {
        setState(() => totalTransactions = (data["total"] as num?)?.toInt() ?? 0);
      }
    } catch (_) {}
  }

  Future<void> _openUrl(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  Future<void> _openCs() async {
    final number = "${context.read<AppStore>().config?["csWhatsapp"] ?? ""}".replaceAll(RegExp(r"\D"), "");
    if (number.isEmpty) return;
    await _openUrl("https://wa.me/$number");
  }

  String get _level {
    final role = "${context.read<AppStore>().user?["role"] ?? "MEMBER"}";
    switch (role) {
      case "VIP":
        return "PREMIUM";
      case "AGEN":
        return "AGEN";
      case "ADMIN":
      case "SUPERADMIN":
        return "ADMIN";
      default:
        return "MEMBER";
    }
  }

  // ── Ganti password ────────────────────────────────────────────────────────
  Future<void> changePassword() async {
    final current = TextEditingController();
    final next = TextEditingController();
    final confirm = TextEditingController();
    String? dialogError;
    bool saving = false;

    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setDialogState) => AlertDialog(
          title: const Text("Ganti Password",
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            TextField(
                controller: current,
                obscureText: true,
                decoration: const InputDecoration(labelText: "Password saat ini")),
            const SizedBox(height: 8),
            TextField(
                controller: next,
                obscureText: true,
                decoration: const InputDecoration(labelText: "Password baru (min. 8)")),
            const SizedBox(height: 8),
            TextField(
                controller: confirm,
                obscureText: true,
                decoration: const InputDecoration(labelText: "Ulangi password baru")),
            if (dialogError != null) ...[
              const SizedBox(height: 10),
              Text(dialogError!,
                  style: const TextStyle(fontSize: 10.5, color: Color(0xFFB91C1C))),
            ],
          ]),
          actions: [
            TextButton(
                onPressed: saving ? null : () => Navigator.pop(dialogContext),
                child: const Text("Batal")),
            FilledButton(
              onPressed: saving
                  ? null
                  : () async {
                      final message = next.text.length < 8
                          ? "Password baru minimal 8 karakter."
                          : next.text != confirm.text
                              ? "Konfirmasi password tidak sama."
                              : null;
                      if (message != null) {
                        setDialogState(() => dialogError = message);
                        return;
                      }
                      setDialogState(() {
                        saving = true;
                        dialogError = null;
                      });
                      try {
                        await Api.instance.changePassword(current.text, next.text, confirm.text);
                        if (!dialogContext.mounted) return;
                        Navigator.pop(dialogContext);
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text("Password berhasil diubah.")));
                        }
                      } on ApiException catch (e) {
                        setDialogState(() => dialogError = e.message);
                      } catch (_) {
                        setDialogState(() => dialogError = "Gagal menyimpan. Coba lagi.");
                      } finally {
                        setDialogState(() => saving = false);
                      }
                    },
              child: saving
                  ? const SizedBox(
                      width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text("Simpan"),
            ),
          ],
        ),
      ),
    );
    current.dispose();
    next.dispose();
    confirm.dispose();
  }

  // ── Ganti PIN ─────────────────────────────────────────────────────────────
  Future<void> changePin() async {
    final password = TextEditingController();
    final oldPin = TextEditingController();
    final newPin = TextEditingController();
    final confirm = TextEditingController();
    String? dialogError;
    bool saving = false;
    final pinSet = context.read<AppStore>().user?["pinSet"] == true;

    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setDialogState) => AlertDialog(
          title: Text(pinSet ? "Ganti PIN Transaksi" : "Buat PIN Transaksi",
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            TextField(
                controller: password,
                obscureText: true,
                decoration: const InputDecoration(labelText: "Password akun")),
            if (pinSet) ...[
              const SizedBox(height: 8),
              TextField(
                  controller: oldPin,
                  obscureText: true,
                  keyboardType: TextInputType.number,
                  maxLength: 6,
                  decoration: const InputDecoration(labelText: "PIN lama", counterText: "")),
            ],
            const SizedBox(height: 8),
            TextField(
                controller: newPin,
                obscureText: true,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration:
                    const InputDecoration(labelText: "PIN baru (6 digit)", counterText: "")),
            const SizedBox(height: 8),
            TextField(
                controller: confirm,
                obscureText: true,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration:
                    const InputDecoration(labelText: "Ulangi PIN baru", counterText: "")),
            if (dialogError != null) ...[
              const SizedBox(height: 10),
              Text(dialogError!,
                  style: const TextStyle(fontSize: 10.5, color: Color(0xFFB91C1C))),
            ],
          ]),
          actions: [
            TextButton(
                onPressed: saving ? null : () => Navigator.pop(dialogContext),
                child: const Text("Batal")),
            FilledButton(
              onPressed: saving
                  ? null
                  : () async {
                      final message = !RegExp(r"^\d{6}$").hasMatch(newPin.text)
                          ? "PIN baru harus 6 digit angka."
                          : newPin.text != confirm.text
                              ? "Konfirmasi PIN tidak sama."
                              : (pinSet && !RegExp(r"^\d{6}$").hasMatch(oldPin.text))
                                  ? "PIN lama harus 6 digit angka."
                                  : null;
                      if (message != null) {
                        setDialogState(() => dialogError = message);
                        return;
                      }
                      setDialogState(() {
                        saving = true;
                        dialogError = null;
                      });
                      try {
                        await Api.instance.changePin(
                          password: password.text,
                          currentPin: pinSet ? oldPin.text : null,
                          newPin: newPin.text,
                          confirmPin: confirm.text,
                        );
                        if (!dialogContext.mounted) return;
                        Navigator.pop(dialogContext);
                        if (mounted) {
                          final store = context.read<AppStore>();
                          store.user = {...?store.user, "pinSet": true};
                          store.refreshMe().catchError((_) {});
                          ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text("PIN berhasil disimpan.")));
                        }
                      } on ApiException catch (e) {
                        setDialogState(() => dialogError = e.message);
                      } catch (_) {
                        setDialogState(() => dialogError = "Gagal menyimpan. Coba lagi.");
                      } finally {
                        setDialogState(() => saving = false);
                      }
                    },
              child: saving
                  ? const SizedBox(
                      width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text("Simpan"),
            ),
          ],
        ),
      ),
    );
    password.dispose();
    oldPin.dispose();
    newPin.dispose();
    confirm.dispose();
  }

  Future<void> _showProfile() async {
    final user = context.read<AppStore>().user;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text("Akun Saya", style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
        content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          _kv("Nama", "${user?["name"] ?? "-"}"),
          _kv("Nomor", "${user?["phone"] ?? "-"}"),
          if ("${user?["email"] ?? ""}".isNotEmpty) _kv("Email", "${user?["email"]}"),
          _kv("Level", _level),
          _kv("Status", "${user?["status"] ?? "ACTIVE"}"),
          _kv("Total transaksi", "$totalTransactions"),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text("Tutup")),
        ],
      ),
    );
  }

  Widget _kv(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(children: [
        SizedBox(
            width: 110,
            child: Text(label, style: TextStyle(fontSize: 11, color: Colors.grey.shade600))),
        Expanded(
            child: Text(value,
                style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700))),
      ]),
    );
  }

  Future<void> _logout() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text("Keluar?", style: TextStyle(fontWeight: FontWeight.w900)),
        content: const Text("Anda perlu masuk kembali untuk memakai aplikasi.",
            style: TextStyle(fontSize: 11.5)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text("Batal")),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text("Keluar")),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    await context.read<AppStore>().logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const LoginScreen()), (_) => false);
  }

  @override
  Widget build(BuildContext context) {
    final store = context.watch<AppStore>();
    final user = store.user;

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: () async {
          try {
            await store.refreshMe();
            await store.refreshWallet();
            await _loadStats();
          } catch (_) {}
        },
        child: ListView(
          padding: EdgeInsets.zero,
          children: [
            _header(store, user),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 14, 14, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _sectionLabel("AKUN"),
                  const SizedBox(height: 8),
                  _card([
                    _row(Icons.account_circle, const Color(0xFF1D4ED8), "Akun Saya",
                        "Pengaturan data akun", _showProfile),
                    _row(Icons.lock_outline, const Color(0xFF1E88E5), "Password",
                        "Ganti password akun", changePassword),
                    _row(Icons.pin_outlined, const Color(0xFF7C3AED),
                        user?["pinSet"] == true ? "PIN & Password" : "Buat PIN Transaksi",
                        "Keamanan transaksi", changePin),
                    _row(Icons.verified_user_outlined, const Color(0xFF059669), "Status Akun",
                        "${user?["status"] ?? "ACTIVE"}", () {
                      ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text("Akun aktif dan terverifikasi.")));
                    }),
                    _row(Icons.stars_outlined, const Color(0xFFD97706), "Total Transaksi",
                        "$totalTransactions transaksi", () {}),
                  ]),
                  const SizedBox(height: 16),
                  _sectionLabel("LAINNYA"),
                  const SizedBox(height: 8),
                  _card([
                    _row(Icons.support_agent, const Color(0xFF16A34A), "Pusat Bantuan",
                        "CS Wargipay via WhatsApp", _openCs),
                    _row(Icons.chat_outlined, const Color(0xFF25D366), "Saluran WhatsApp",
                        "Info & promo terbaru", _openCs),
                    ValueListenableBuilder<Map?>(
                      valueListenable: Updater.pending,
                      builder: (context, info, _) {
                        final available = info != null;
                        return _row(
                          Icons.system_update,
                          const Color(0xFF0891B2),
                          available ? "Perbarui ke versi ${info["version"]}" : "Versi Aplikasi",
                          version.isEmpty ? "Cek pembaruan aplikasi" : version,
                          () => available
                              ? Updater.promptInstall(context)
                              : Updater.check(context, silent: false, force: true),
                        );
                      },
                    ),
                    _row(Icons.description_outlined, const Color(0xFF64748B), "Syarat & Ketentuan",
                        "Baca aturan sebelum transaksi",
                        () => _openUrl("https://wargipay.ajiputra.my.id")),
                  ]),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    height: 46,
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(
                          backgroundColor: const Color(0xFFDC2626),
                          shape:
                              RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
                      onPressed: _logout,
                      icon: const Icon(Icons.logout, size: 18),
                      label: const Text("KELUAR", style: TextStyle(fontWeight: FontWeight.w900)),
                    ),
                  ),
                  const SizedBox(height: 22),
                  Center(
                    child: Column(children: [
                      Text("WARGIPAY DIGITAL NUSANTARA",
                          style: TextStyle(
                              fontSize: 10,
                              letterSpacing: 3,
                              fontWeight: FontWeight.w800,
                              color: Colors.grey.shade400)),
                      const SizedBox(height: 4),
                      RichText(
                        text: TextSpan(
                          style: TextStyle(fontSize: 9.5, color: Colors.grey.shade400),
                          children: [
                            const TextSpan(text: "Powered by "),
                            TextSpan(
                                text: "Ajiputra-tech",
                                style: TextStyle(
                                    fontWeight: FontWeight.w900,
                                    color: Colors.blue.shade400)),
                          ],
                        ),
                      ),
                      const SizedBox(height: 20),
                    ]),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _header(AppStore store, Map? user) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF1E88E5), Color(0xFF1565C0), Color(0xFF0D47A1)],
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
        ),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(26)),
      ),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
      child: SafeArea(
        bottom: false,
        child: Column(children: [
          Row(children: [
            const Spacer(),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                  color: Colors.white24, borderRadius: BorderRadius.circular(99)),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.receipt_long, size: 12, color: Colors.white),
                const SizedBox(width: 4),
                Text("$totalTransactions Trx",
                    style: const TextStyle(
                        color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w800)),
              ]),
            ),
          ]),
          CircleAvatar(
            radius: 36,
            backgroundColor: Colors.white,
            child: CircleAvatar(
              radius: 32,
              backgroundColor: const Color(0xFFE2E8F0),
              child: Text(initialsOf(user?["name"]),
                  style: const TextStyle(
                      fontSize: 22, fontWeight: FontWeight.w900, color: Color(0xFF475569))),
            ),
          ),
          const SizedBox(height: 8),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            Flexible(
              child: Text(store.displayName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                      color: Colors.white, fontSize: 16, fontWeight: FontWeight.w900)),
            ),
            const SizedBox(width: 4),
            const Icon(Icons.verified, size: 15, color: Color(0xFF69F0AE)),
          ]),
          const SizedBox(height: 5),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            const Icon(Icons.mail_outline, size: 11, color: Colors.white70),
            const SizedBox(width: 4),
            Flexible(
              child: Text("${user?["email"] ?? user?["phone"] ?? "-"}",
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Colors.white70, fontSize: 10)),
            ),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                  color: const Color(0xFFFFD54F), borderRadius: BorderRadius.circular(99)),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.workspace_premium, size: 10, color: Color(0xFF5D4037)),
                const SizedBox(width: 3),
                Text(_level,
                    style: const TextStyle(
                        fontSize: 8, fontWeight: FontWeight.w900, color: Color(0xFF5D4037))),
              ]),
            ),
          ]),
        ]),
      ),
    );
  }

  Widget _sectionLabel(String text) => Text(text,
      style: const TextStyle(
          fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1.2, color: Color(0xFF64748B)));

  Widget _card(List<Widget> children) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(children: children),
    );
  }

  Widget _row(IconData icon, Color color, String title, String subtitle, VoidCallback onTap) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            child: Icon(icon, color: Colors.white, size: 18),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
              Text(subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600)),
            ]),
          ),
          const Icon(Icons.chevron_right, size: 18, color: Colors.grey),
        ]),
      ),
    );
  }
}
