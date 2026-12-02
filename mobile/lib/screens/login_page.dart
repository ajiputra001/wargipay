import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'register_page.dart';

class LoginPage extends StatefulWidget {
  final String? notice;
  const LoginPage({super.key, this.notice});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final identifier = TextEditingController();
  final password = TextEditingController();
  bool obscure = true;
  bool loading = false;
  String? error;

  @override
  void dispose() {
    identifier.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (identifier.text.trim().length < 4 || password.text.isEmpty) {
      setState(() => error = 'Nomor WhatsApp/email dan password wajib diisi.');
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      loading = true;
      error = null;
    });
    try {
      await context.read<AppController>().login(identifier.text, password.text);
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Gagal masuk. Coba lagi.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(22, 32, 22, 26),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Center(child: Image.asset('assets/brand/logo-wargipay.png', height: 42)),
              const SizedBox(height: 36),
              const Text('Selamat datang kembali', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900, color: brandNavy, height: 1.1)),
              const SizedBox(height: 8),
              const Text('Masuk untuk mengelola saldo dan transaksi PPOB-mu.', style: TextStyle(color: inkMuted, fontSize: 14, height: 1.4)),
              const SizedBox(height: 26),
              if (widget.notice != null) ...[
                _notice(widget.notice!, const Color(0xFFFFFBEB), const Color(0xFF92400E), Icons.info_outline),
                const SizedBox(height: 14),
              ],
              AppCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  TextField(
                    controller: identifier,
                    keyboardType: TextInputType.emailAddress,
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(labelText: 'Nomor WhatsApp atau email', hintText: '081234567890 / email@domain.com', prefixIcon: Icon(Icons.person_outline)),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: password,
                    obscureText: obscure,
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) => submit(),
                    decoration: InputDecoration(labelText: 'Password', prefixIcon: const Icon(Icons.lock_outline), suffixIcon: IconButton(onPressed: () => setState(() => obscure = !obscure), icon: Icon(obscure ? Icons.visibility_off_outlined : Icons.visibility_outlined))),
                  ),
                  if (error != null) ...[
                    const SizedBox(height: 14),
                    _notice(error!, const Color(0xFFFFF1F2), const Color(0xFF9F1239), Icons.error_outline),
                  ],
                  const SizedBox(height: 20),
                  PrimaryButton(label: 'Masuk ke Wargipay', onPressed: submit, loading: loading),
                ]),
              ),
              const SizedBox(height: 20),
              Center(
                child: TextButton(
                  onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const RegisterPage())),
                  child: const Text('Belum punya akun? Daftar sekarang', style: TextStyle(fontWeight: FontWeight.w800)),
                ),
              ),
              const SizedBox(height: 22),
              const Center(child: Text('Aplikasi native Flutter · Wargipay', style: TextStyle(color: inkMuted, fontSize: 11))),
            ]),
          ),
        ),
      );

  Widget _notice(String message, Color background, Color foreground, IconData icon) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(16)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, color: foreground, size: 18),
          const SizedBox(width: 9),
          Expanded(child: Text(message, style: TextStyle(color: foreground, fontSize: 12, height: 1.35))),
        ]),
      );
}
