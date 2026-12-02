import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/api.dart';
import '../core/store.dart';
import '../core/updater.dart';
import '../widgets/ui.dart';
import 'home_shell.dart';
import 'register_screen.dart';

class LoginScreen extends StatefulWidget {
  /// Pesan yang ditampilkan sekali di atas form (mis. sesi berakhir).
  final String? notice;
  const LoginScreen({super.key, this.notice});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  static const _identifierKey = "wargipay.last_identifier";

  final identifier = TextEditingController();
  final password = TextEditingController();
  bool loading = false;
  bool obscure = true;
  bool diagnosing = false;
  String? error;
  String? detail;
  List<ServerProbe>? probes;

  @override
  void initState() {
    super.initState();
    _loadLastIdentifier();
    WidgetsBinding.instance.addPostFrameCallback((_) => Updater.check(context, force: true));
  }

  Future<void> _loadLastIdentifier() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_identifierKey);
      if (saved != null && saved.isNotEmpty && mounted) {
        identifier.text = saved;
      }
    } catch (_) {}
  }

  Future<void> _saveIdentifier(String value) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_identifierKey, value);
    } catch (_) {}
  }

  @override
  void dispose() {
    identifier.dispose();
    password.dispose();
    super.dispose();
  }

  /// Cek jalur server (domain & IP) lalu tampilkan hasilnya.
  Future<void> checkConn() async {
    if (diagnosing) return;
    setState(() => diagnosing = true);
    final results = await Api.instance.diagnose();
    if (!mounted) return;
    setState(() {
      diagnosing = false;
      probes = results;
    });
  }

  Future<void> submit() async {
    final id = identifier.text.trim();
    final pass = password.text;
    if (id.length < 4 || pass.isEmpty) {
      setState(() {
        error = "Nomor WhatsApp / email dan password wajib diisi.";
        detail = null;
      });
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      loading = true;
      error = null;
      detail = null;
    });
    try {
      final store = context.read<AppStore>();
      await store.login(id, pass);
      await _saveIdentifier(id);
      if (!mounted) return;
      if (store.isAdmin) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              "Akun admin terdeteksi — gunakan panel web untuk fitur admin. Anda tetap bisa cek saldo di app."),
        ));
      }
      Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => const HomeShell()), (_) => false);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        error = e.message;
        detail = e.detail;
      });
      if (e.isNetwork) checkConn();
    } on DioException catch (e) {
      if (!mounted) return;
      setState(() => error = "Tidak dapat terhubung ke server (${e.type.name}).");
      checkConn();
    } catch (e) {
      if (!mounted) return;
      setState(() => error = "Gagal masuk. Coba lagi.");
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            colors: [Color(0xFF1D4ED8), Color(0xFF0EA5E9)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(22),
              child: Column(children: [
                Column(children: [
                  Image(image: const AssetImage("assets/brand/logo-wargipay-dark.png"), height: 38),
                  const SizedBox(height: 2),
                  const Text("Bayar & Isi Ulang, Semudah Itu.",
                      style: TextStyle(color: Colors.white70, fontSize: 11)),
                ]),
                const SizedBox(height: 24),
                SectionCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const Text("Masuk", style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900)),
                    const SizedBox(height: 4),
                    const Text("Nomor WhatsApp atau email",
                        style: TextStyle(fontSize: 11, color: Colors.grey)),
                    if (widget.notice != null) ...[
                      const SizedBox(height: 8),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                            color: const Color(0xFFFEF3C7), borderRadius: BorderRadius.circular(10)),
                        child: Text(widget.notice!,
                            style: const TextStyle(fontSize: 10.5, color: Color(0xFF92400E))),
                      ),
                    ],
                    const SizedBox(height: 12),
                    TextField(
                      controller: identifier,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      autocorrect: false,
                      decoration: InputDecoration(
                        hintText: "08xxxxxxxxxx / email",
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: password,
                      obscureText: obscure,
                      textInputAction: TextInputAction.done,
                      onSubmitted: (_) => submit(),
                      decoration: InputDecoration(
                        hintText: "Password",
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        suffixIcon: IconButton(
                          icon: Icon(obscure ? Icons.visibility_off : Icons.visibility, size: 20),
                          onPressed: () => setState(() => obscure = !obscure),
                        ),
                      ),
                    ),
                    if (error != null) ...[
                      const SizedBox(height: 10),
                      Text(error!, style: const TextStyle(color: Color(0xFFDC2626), fontSize: 11.5)),
                      if (detail != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: Text(detail!,
                              style: const TextStyle(
                                  color: Color(0xFFB91C1C), fontSize: 9.5, height: 1.3)),
                        ),
                      Row(children: [
                        if (diagnosing)
                          const Padding(
                            padding: EdgeInsets.only(right: 6),
                            child: SizedBox(
                                width: 10,
                                height: 10,
                                child: CircularProgressIndicator(strokeWidth: 1.5)),
                          ),
                        TextButton(
                          onPressed: diagnosing ? null : checkConn,
                          style: TextButton.styleFrom(
                            padding: EdgeInsets.zero,
                            minimumSize: const Size(0, 28),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          child: Text(
                            diagnosing ? "Memeriksa jalur server…" : "Cek koneksi server",
                            style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ]),
                      if (probes != null)
                        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          for (final p in probes!)
                            Text("• ${p.label}",
                                style: TextStyle(
                                    fontSize: 9.5,
                                    color: p.ok ? const Color(0xFF15803D) : const Color(0xFFB91C1C))),
                        ]),
                    ],
                    const SizedBox(height: 16),
                    PrimaryButton(label: "Masuk", onTap: submit, loading: loading),
                    const SizedBox(height: 10),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: () => Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => const RegisterScreen())),
                        child: const Text("Daftar akun baru",
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                      ),
                    ),
                  ]),
                ),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}
