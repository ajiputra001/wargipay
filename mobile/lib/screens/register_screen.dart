import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/operators.dart';
import '../core/store.dart';
import '../widgets/ui.dart';
import 'home_shell.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});
  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final name = TextEditingController();
  final phone = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  final confirm = TextEditingController();
  final pin = TextEditingController();
  final pinConfirm = TextEditingController();

  bool terms = false;
  bool loading = false;
  bool obscure = true;
  List<String> errors = [];

  @override
  void dispose() {
    name.dispose();
    phone.dispose();
    email.dispose();
    password.dispose();
    confirm.dispose();
    pin.dispose();
    pinConfirm.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    FocusScope.of(context).unfocus();
    final issues = <String>[];
    final cleanName = name.text.trim();
    final phoneDigits = normalizePhone(phone.text);
    final mail = email.text.trim();

    if (cleanName.length < 2) issues.add("Nama minimal 2 karakter.");
    if (!isValidPhone(phoneDigits)) issues.add("Nomor WhatsApp tidak valid (contoh: 08123456789).");
    if (mail.isNotEmpty && !RegExp(r"^[\w.+-]+@[\w-]+\.[\w.-]+$").hasMatch(mail)) {
      issues.add("Format email tidak valid.");
    }
    if (password.text.length < 8) issues.add("Password minimal 8 karakter.");
    if (password.text.length > 72) issues.add("Password maksimal 72 karakter.");
    if (password.text != confirm.text) issues.add("Konfirmasi password tidak sama.");
    if (!RegExp(r"^\d{6}$").hasMatch(pin.text)) issues.add("PIN harus 6 digit angka.");
    if (pin.text != pinConfirm.text) issues.add("Konfirmasi PIN tidak sama.");
    if (!terms) issues.add("Anda harus menyetujui syarat & ketentuan.");

    if (issues.isNotEmpty) {
      setState(() => errors = issues);
      return;
    }

    setState(() {
      loading = true;
      errors = [];
    });
    try {
      final store = context.read<AppStore>();
      await store.register({
        "name": cleanName,
        "phone": phoneDigits,
        if (mail.isNotEmpty) "email": mail,
        "password": password.text,
        "pin": pin.text,
        "confirmPin": pinConfirm.text,
        "terms": true,
      });
      if (!mounted) return;
      Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => const HomeShell()), (_) => false);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => errors = [e.message]);
      if (e.isNetwork) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text("Periksa koneksi internet lalu coba lagi.")));
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => errors = ["Pendaftaran gagal. Coba lagi."]);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    InputDecoration deco(String hint) => InputDecoration(
          hintText: hint,
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
          isDense: true,
        );

    return Scaffold(
      appBar: AppBar(title: const Text("Daftar Akun")),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: SectionCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Center(child: Image(image: const AssetImage("assets/brand/logo-wargipay.png"), height: 34)),
            const SizedBox(height: 14),
            TextField(
              controller: name,
              textCapitalization: TextCapitalization.words,
              decoration: deco("Nama lengkap"),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: phone,
              keyboardType: TextInputType.phone,
              decoration: deco("Nomor WhatsApp (08xx)"),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: email,
              keyboardType: TextInputType.emailAddress,
              autocorrect: false,
              decoration: deco("Email (opsional)"),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: password,
              obscureText: obscure,
              decoration: deco("Password (min. 8 karakter)").copyWith(
                suffixIcon: IconButton(
                  icon: Icon(obscure ? Icons.visibility_off : Icons.visibility, size: 20),
                  onPressed: () => setState(() => obscure = !obscure),
                ),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: confirm,
              obscureText: obscure,
              decoration: deco("Ulangi password"),
            ),
            const SizedBox(height: 10),
            Row(children: [
              Expanded(
                child: TextField(
                  controller: pin,
                  obscureText: true,
                  keyboardType: TextInputType.number,
                  maxLength: 6,
                  decoration: deco("PIN 6 digit"),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: pinConfirm,
                  obscureText: true,
                  keyboardType: TextInputType.number,
                  maxLength: 6,
                  decoration: deco("Ulangi PIN"),
                ),
              ),
            ]),
            CheckboxListTile(
              value: terms,
              onChanged: (v) => setState(() => terms = v ?? false),
              controlAffinity: ListTileControlAffinity.leading,
              contentPadding: EdgeInsets.zero,
              dense: true,
              title: const Text("Saya setuju dengan syarat & ketentuan Wargipay",
                  style: TextStyle(fontSize: 11)),
            ),
            if (errors.isNotEmpty) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration:
                    BoxDecoration(color: const Color(0xFFFEE2E2), borderRadius: BorderRadius.circular(10)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final e in errors)
                      Text("• $e", style: const TextStyle(fontSize: 10.5, color: Color(0xFFB91C1C))),
                  ],
                ),
              ),
              const SizedBox(height: 10),
            ],
            PrimaryButton(label: "Daftar", onTap: submit, loading: loading),
          ]),
        ),
      ),
    );
  }
}
