import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/store.dart';
import '../widgets/app_ui.dart';

class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key});

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  final name = TextEditingController();
  final phone = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  final pin = TextEditingController();
  final confirmPin = TextEditingController();
  bool loading = false;
  bool agree = false;
  String? error;

  @override
  void dispose() {
    for (final controller in [name, phone, email, password, pin, confirmPin]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> submit() async {
    if (name.text.trim().length < 2 || phone.text.trim().length < 8 || password.text.length < 8 || !RegExp(r'^\d{6}$').hasMatch(pin.text) || pin.text != confirmPin.text || !agree) {
      setState(() => error = 'Lengkapi data, PIN 6 digit, password minimal 8 karakter, dan persetujuan syarat.');
      return;
    }
    setState(() {
      loading = true;
      error = null;
    });
    try {
      await context.read<AppController>().register({
        'name': name.text.trim(),
        'phone': phone.text.trim(),
        'email': email.text.trim(),
        'password': password.text,
        'pin': pin.text,
        'confirmPin': confirmPin.text,
        'terms': true,
      });
      if (mounted) Navigator.of(context).pop();
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Pendaftaran gagal. Coba lagi.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Buat akun baru')),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(20, 10, 20, 30),
          children: [
            const Text('Mulai transaksi lebih praktis', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w900)),
            const SizedBox(height: 8),
            const Text('Satu akun untuk pulsa, data, token PLN, e-wallet, dan tagihan.', style: TextStyle(color: Colors.blueGrey, height: 1.4)),
            const SizedBox(height: 22),
            AppCard(child: Column(children: [
              TextField(controller: name, textCapitalization: TextCapitalization.words, decoration: const InputDecoration(labelText: 'Nama lengkap', prefixIcon: Icon(Icons.badge_outlined))),
              const SizedBox(height: 12),
              TextField(controller: phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Nomor WhatsApp', prefixIcon: Icon(Icons.phone_outlined))),
              const SizedBox(height: 12),
              TextField(controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email (opsional)', prefixIcon: Icon(Icons.email_outlined))),
              const SizedBox(height: 12),
              TextField(controller: password, obscureText: true, decoration: const InputDecoration(labelText: 'Password', prefixIcon: Icon(Icons.lock_outline))),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(child: TextField(controller: pin, keyboardType: TextInputType.number, maxLength: 6, obscureText: true, decoration: const InputDecoration(labelText: 'PIN transaksi', counterText: '', prefixIcon: Icon(Icons.password_outlined)))),
                const SizedBox(width: 10),
                Expanded(child: TextField(controller: confirmPin, keyboardType: TextInputType.number, maxLength: 6, obscureText: true, decoration: const InputDecoration(labelText: 'Ulangi PIN', counterText: '', prefixIcon: Icon(Icons.verified_user_outlined)))),
              ]),
              const SizedBox(height: 6),
              CheckboxListTile(value: agree, onChanged: (value) => setState(() => agree = value ?? false), contentPadding: EdgeInsets.zero, controlAffinity: ListTileControlAffinity.leading, title: const Text('Saya menyetujui syarat dan ketentuan Wargipay.', style: TextStyle(fontSize: 12))),
              if (error != null) ...[
                const SizedBox(height: 8),
                Text(error!, style: const TextStyle(color: Color(0xFFBE123C), fontSize: 12)),
              ],
              const SizedBox(height: 14),
              PrimaryButton(label: 'Daftar akun', onPressed: submit, loading: loading),
            ])),
          ],
        ),
      );
}
