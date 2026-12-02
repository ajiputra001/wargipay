import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'login_page.dart';
import 'mutations_page.dart';

class AccountPage extends StatelessWidget {
  const AccountPage({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    final user = app.user;
    if (user == null) return const SizedBox.shrink();
    return Scaffold(
      appBar: AppBar(title: const Text('Akun saya')),
      body: ListView(padding: const EdgeInsets.fromLTRB(18, 4, 18, 30), children: [
        AppCard(child: Row(children: [AvatarCircle(name: user.name), const SizedBox(width: 13), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(user.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: brandNavy)), const SizedBox(height: 4), Text(user.email.isEmpty ? user.phone : user.email, style: const TextStyle(color: inkMuted, fontSize: 12)), const SizedBox(height: 7), StatusPill(user.status == 'ACTIVE' ? 'SUCCESS' : user.status)])), IconButton(onPressed: () => _editProfile(context, app), icon: const Icon(Icons.edit_outlined))])),
        const SizedBox(height: 14),
        AppCard(child: Column(children: [_profileRow('Nomor WhatsApp', user.phone, Icons.phone_outlined), const Divider(height: 24), _profileRow('Level akun', user.role, Icons.workspace_premium_outlined), const Divider(height: 24), _profileRow('PIN transaksi', user.pinSet ? 'Aktif' : 'Belum dibuat', Icons.password_outlined)])),
        const SizedBox(height: 14),
        AppCard(padding: EdgeInsets.zero, child: Column(children: [
          _action(context, Icons.swap_vert_rounded, 'Mutasi saldo', 'Lihat buku besar akun', () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const MutationsPage()))),
          _action(context, Icons.support_agent_rounded, 'Bantuan Wargipay', 'Hubungi customer service', () => _help(context, app)),
          _action(context, Icons.shield_outlined, 'Privasi & keamanan', 'Data akun tetap terlindungi', () => _showSecurity(context)),
        ])),
        const SizedBox(height: 18),
        OutlinedButton.icon(onPressed: () async { await app.logout(); if (context.mounted) Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const LoginPage()), (_) => false); }, icon: const Icon(Icons.logout_rounded), label: const Text('Keluar dari akun'), style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFBE123C), side: const BorderSide(color: Color(0xFFFDA4AF)), minimumSize: const Size.fromHeight(50))),
        const SizedBox(height: 18),
        const Center(child: Text('Wargipay Native · v2.0.0+28', style: TextStyle(color: inkMuted, fontSize: 11))),
      ]),
    );
  }

  Widget _profileRow(String label, String value, IconData icon) => Row(children: [Icon(icon, color: brandBlue, size: 20), const SizedBox(width: 11), Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 12))), Text(value, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy))]);

  Widget _action(BuildContext context, IconData icon, String title, String subtitle, VoidCallback onTap) => ListTile(contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 4), leading: Container(width: 40, height: 40, decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(13)), child: Icon(icon, color: brandBlue, size: 20)), title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)), subtitle: Text(subtitle, style: const TextStyle(color: inkMuted, fontSize: 11)), trailing: const Icon(Icons.chevron_right_rounded, color: inkMuted), onTap: onTap);

  Future<void> _editProfile(BuildContext context, AppController app) async {
    final name = TextEditingController(text: app.user?.name);
    final phone = TextEditingController(text: app.user?.phone);
    final email = TextEditingController(text: app.user?.email);
    await showDialog<void>(context: context, builder: (_) => AlertDialog(title: const Text('Ubah profil'), content: SingleChildScrollView(child: Column(children: [TextField(controller: name, decoration: const InputDecoration(labelText: 'Nama')), const SizedBox(height: 10), TextField(controller: phone, decoration: const InputDecoration(labelText: 'Nomor WhatsApp')), const SizedBox(height: 10), TextField(controller: email, decoration: const InputDecoration(labelText: 'Email'))])), actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Batal')), FilledButton(onPressed: () async { try { await Api.instance.updateProfile(name: name.text, phone: phone.text, email: email.text); await app.refreshHome(); if (context.mounted) Navigator.pop(context); } on ApiException catch (exception) { if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(exception.message))); } }, child: const Text('Simpan'))]));
    name.dispose();
    phone.dispose();
    email.dispose();
  }

  Future<void> _help(BuildContext context, AppController app) async {
    final number = app.csWhatsapp.replaceAll(RegExp(r'\D'), '');
    if (number.isEmpty) { ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Kontak bantuan belum dikonfigurasi.'))); return; }
    await launchUrl(Uri.parse('https://wa.me/$number'), mode: LaunchMode.externalApplication);
  }

  void _showSecurity(BuildContext context) => showDialog<void>(context: context, builder: (_) => const AlertDialog(title: Text('Keamanan aplikasi'), content: Text('Wargipay Native berkomunikasi langsung dengan API HTTPS produksi dan melindungi transaksi dengan PIN 6 digit.')));
}
