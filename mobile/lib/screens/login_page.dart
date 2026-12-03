import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/store.dart';
import '../core/theme.dart';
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
  final identifierFocus = FocusNode();
  final passwordFocus = FocusNode();
  bool obscure = true;
  bool loading = false;
  String? error;

  @override
  void dispose() {
    identifier.dispose();
    password.dispose();
    identifierFocus.dispose();
    passwordFocus.dispose();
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
      if (mounted) setState(() => error = 'Gagal masuk. Periksa koneksi lalu coba lagi.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: appBackground,
        body: Column(children: [
          _header(),
          Expanded(
            child: SingleChildScrollView(
              physics: const ClampingScrollPhysics(),
              child: Transform.translate(
                offset: const Offset(0, -26),
                child: Container(
                  decoration: const BoxDecoration(color: appBackground, borderRadius: BorderRadius.vertical(top: Radius.circular(34))),
                  padding: const EdgeInsets.fromLTRB(22, 34, 22, 28),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const Text('Masuk ke akun', style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900, color: brandNavy, height: 1.05)),
                    const SizedBox(height: 6),
                    const Text('Kelola saldo, transaksi, dan tagihan PPOB dalam satu aplikasi.', style: TextStyle(color: inkMuted, fontSize: 13, height: 1.45)),
                    const SizedBox(height: 26),
                    if (widget.notice != null) ...[
                      _notice(widget.notice!, const Color(0xFFFFFBEB), const Color(0xFF92400E), Icons.info_outline_rounded),
                      const SizedBox(height: 16),
                    ],
                    _field(
                      controller: identifier,
                      node: identifierFocus,
                      label: 'Nomor WhatsApp / Email',
                      hint: '081234567890 atau email@domain.com',
                      icon: Icons.alternate_email_rounded,
                      keyboard: TextInputType.emailAddress,
                      action: TextInputAction.next,
                    ),
                    const SizedBox(height: 15),
                    _field(
                      controller: password,
                      node: passwordFocus,
                      label: 'Password',
                      hint: 'Masukkan password akun',
                      icon: Icons.lock_outline_rounded,
                      keyboard: TextInputType.visiblePassword,
                      action: TextInputAction.done,
                      obscure: obscure,
                      onToggleVisibility: () => setState(() => obscure = !obscure),
                      onSubmitted: (_) => submit(),
                    ),
                    const SizedBox(height: 10),
                    if (error != null) ...[
                      _notice(error!, const Color(0xFFFFF1F2), const Color(0xFF9F1239), Icons.error_outline_rounded),
                      const SizedBox(height: 14),
                    ],
                    _loginButton(),
                    const SizedBox(height: 22),
                    _dividerWithText('Belum punya akun?'),
                    const SizedBox(height: 16),
                    OutlinedButton.icon(
                      onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const RegisterPage())),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size.fromHeight(52),
                        side: const BorderSide(color: Color(0xFFCBD5E1)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                      ),
                      icon: const Icon(Icons.person_add_alt_rounded, size: 19),
                      label: const Text('Daftar akun baru', style: TextStyle(fontWeight: FontWeight.w800)),
                    ),
                    const SizedBox(height: 26),
                    _trustRow(),
                  ]),
                ),
              ),
            ),
          ),
        ]),
      );

  Widget _header() => Container(
        width: double.infinity,
        padding: const EdgeInsets.only(top: 0, bottom: 60),
        decoration: const BoxDecoration(
          gradient: LinearGradient(colors: [Color(0xFF102A72), Color(0xFF2563EB), Color(0xFF0EA5E9)], begin: Alignment.topLeft, end: Alignment.bottomRight),
        ),
        child: SafeArea(
          bottom: false,
          child: Column(children: [
            const SizedBox(height: 22),
            Image.asset('assets/brand/logo-wargipay-dark.png', height: 34),
            const SizedBox(height: 10),
            const Text('Bayar & Isi Ulang, Semudah Itu.', style: TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600)),
            const SizedBox(height: 26),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              _heroChip(Icons.shield_outlined, 'Terenkripsi'),
              const SizedBox(width: 8),
              _heroChip(Icons.bolt_rounded, 'Instan 24/7'),
              const SizedBox(width: 8),
              _heroChip(Icons.workspace_premium_outlined, 'Harga Agen'),
            ]),
          ]),
        ),
      );

  Widget _heroChip(IconData icon, String label) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
        decoration: BoxDecoration(color: Colors.white.withOpacity(.14), borderRadius: BorderRadius.circular(99), border: Border.all(color: Colors.white24)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, color: Colors.white, size: 13),
          const SizedBox(width: 5),
          Text(label, style: const TextStyle(color: Colors.white, fontSize: 10.5, fontWeight: FontWeight.w700)),
        ]),
      );

  Widget _field({
    required TextEditingController controller,
    required FocusNode node,
    required String label,
    required String hint,
    required IconData icon,
    required TextInputType keyboard,
    required TextInputAction action,
    bool obscure = false,
    VoidCallback? onToggleVisibility,
    ValueChanged<String>? onSubmitted,
  }) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: brandNavy)),
        const SizedBox(height: 8),
        TextField(
          controller: controller,
          focusNode: node,
          keyboardType: keyboard,
          textInputAction: action,
          obscureText: obscure,
          onSubmitted: onSubmitted,
          decoration: InputDecoration(
            hintText: hint,
            prefixIcon: Icon(icon, size: 20),
            suffixIcon: onToggleVisibility != null
                ? IconButton(onPressed: onToggleVisibility, icon: Icon(obscure ? Icons.visibility_off_outlined : Icons.visibility_outlined, size: 20))
                : null,
          ),
        ),
      ]);

  Widget _loginButton() => DecoratedBox(
        decoration: BoxDecoration(
          gradient: const LinearGradient(colors: [Color(0xFF2563EB), Color(0xFF0EA5E9)]),
          borderRadius: BorderRadius.circular(16),
          boxShadow: const [BoxShadow(color: Color(0x331D4ED8), blurRadius: 16, offset: Offset(0, 6))],
        ),
        child: ElevatedButton(
          onPressed: loading ? null : submit,
          style: ElevatedButton.styleFrom(
            minimumSize: const Size.fromHeight(54),
            backgroundColor: Colors.transparent,
            shadowColor: Colors.transparent,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          ),
          child: loading
              ? const Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white)),
                  SizedBox(width: 12),
                  Text('Memeriksa akun…', style: TextStyle(fontWeight: FontWeight.w800)),
                ])
              : const Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Text('Masuk ke Wargipay', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
                  SizedBox(width: 8),
                  Icon(Icons.arrow_forward_rounded, size: 18),
                ]),
        ),
      );

  Widget _dividerWithText(String text) => Row(children: [
        const Expanded(child: Divider(color: Color(0xFFE2E8F0))),
        Padding(padding: const EdgeInsets.symmetric(horizontal: 12), child: Text(text, style: const TextStyle(color: inkMuted, fontSize: 11.5))),
        const Expanded(child: Divider(color: Color(0xFFE2E8F0))),
      ]);

  Widget _trustRow() => Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        Icon(Icons.verified_user_outlined, color: Colors.blue.shade300, size: 14),
        const SizedBox(width: 6),
        const Text('Transaksi diamankan PIN 6 digit & enkripsi end-to-end', style: TextStyle(color: inkMuted, fontSize: 10.5)),
      ]);

  Widget _notice(String message, Color background, Color foreground, IconData icon) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(14)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, color: foreground, size: 18),
          const SizedBox(width: 10),
          Expanded(child: Text(message, style: TextStyle(color: foreground, fontSize: 12, height: 1.4, fontWeight: FontWeight.w600))),
        ]),
      );
}
