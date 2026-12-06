import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../core/updater.dart';
import '../widgets/app_ui.dart';
import 'login_page.dart';
import 'mutations_page.dart';

class AccountPage extends StatefulWidget {
  const AccountPage({super.key});

  @override
  State<AccountPage> createState() => _AccountPageState();
}

class _AccountPageState extends State<AccountPage> {
  String versionLabel = '';

  @override
  void initState() {
    super.initState();
    _loadVersion();
  }

  Future<void> _loadVersion() async {
    try {
      final info = await PackageInfo.fromPlatform();
      if (mounted) setState(() => versionLabel = 'v${info.version} (${info.buildNumber})');
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    final user = app.user;
    if (user == null) return const SizedBox.shrink();
    return Scaffold(
      appBar: AppBar(title: const Text('Akun saya')),
      body: ListView(padding: const EdgeInsets.fromLTRB(18, 4, 18, 30), children: [
        AppCard(child: Row(children: [
          AvatarCircle(name: user.name),
          const SizedBox(width: 13),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(user.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: brandNavy)),
            const SizedBox(height: 4),
            Text(user.email.isEmpty ? user.phone : user.email, style: const TextStyle(color: inkMuted, fontSize: 12)),
            const SizedBox(height: 8),
            _statusChip(user.status),
          ])),
          IconButton(onPressed: () => _editProfile(context, app), icon: const Icon(Icons.edit_outlined)),
        ])),
        const SizedBox(height: 14),
        AppCard(child: Column(children: [
          _profileRow('Nomor WhatsApp', user.phone, Icons.phone_outlined),
          const Divider(height: 24),
          _profileRow('Email', user.email.isEmpty ? 'Belum diisi' : user.email, Icons.email_outlined),
          const Divider(height: 24),
          _profileRow('Level akun', user.role, Icons.workspace_premium_outlined),
        ])),
        const SizedBox(height: 14),
        AppCard(padding: EdgeInsets.zero, child: Column(children: [
          _action(context, Icons.swap_vert_rounded, 'Mutasi saldo', 'Buku besar deposit, pembelian & refund', () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const MutationsPage()))),
          _action(context, Icons.password_outlined, 'Ubah PIN transaksi', user.pinSet ? 'Ganti PIN 6 digit' : 'Buat PIN untuk mengamankan transaksi', () => _changePinDialog(context, app)),
          _action(context, Icons.lock_outline_rounded, 'Ubah password', 'Perbarui password akun', () => _changePasswordDialog(context)),
          _action(context, Icons.support_agent_rounded, 'Bantuan Wargipay', 'Hubungi customer service', () => _help(context, app)),
        ])),
        const SizedBox(height: 14),
        AppCard(padding: EdgeInsets.zero, child: Column(children: [
          _action(context, Icons.system_update_alt_rounded, 'Versi aplikasi', versionLabel.isEmpty ? 'Memuat versi…' : '$versionLabel · periksa pembaruan', () => Updater.check(context, silent: false)),
        ])),
        const SizedBox(height: 18),
        OutlinedButton.icon(
          onPressed: () async {
            await app.logout();
            if (!context.mounted) return;
            Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const LoginPage()), (_) => false);
          },
          icon: const Icon(Icons.logout_rounded),
          label: const Text('Keluar dari akun'),
          style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFBE123C), side: const BorderSide(color: Color(0xFFFDA4AF)), minimumSize: const Size.fromHeight(50)),
        ),
        const SizedBox(height: 14),
        Center(child: Text('Wargipay Native ${versionLabel.isEmpty ? '' : '· $versionLabel'}', style: const TextStyle(color: inkMuted, fontSize: 11))),
      ]),
    );
  }

  Widget _statusChip(String status) {
    final active = status == 'ACTIVE';
    final color = active ? const Color(0xFF047857) : const Color(0xFFB45309);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: color.withOpacity(.10), borderRadius: BorderRadius.circular(99)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(active ? Icons.verified_rounded : Icons.error_outline_rounded, color: color, size: 13),
        const SizedBox(width: 4),
        Text(active ? 'Aktif' : 'Tidak aktif', style: TextStyle(color: color, fontSize: 10.5, fontWeight: FontWeight.w800)),
      ]),
    );
  }

  Widget _profileRow(String label, String value, IconData icon) => Row(children: [
        Icon(icon, color: brandBlue, size: 20),
        const SizedBox(width: 11),
        Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 12))),
        Flexible(child: Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.right, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy))),
      ]);

  Widget _action(BuildContext context, IconData icon, String title, String subtitle, VoidCallback onTap) => ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 4),
        leading: Container(width: 40, height: 40, decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(13)), child: Icon(icon, color: brandBlue, size: 20)),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
        subtitle: Text(subtitle, style: const TextStyle(color: inkMuted, fontSize: 11)),
        trailing: const Icon(Icons.chevron_right_rounded, color: inkMuted),
        onTap: onTap,
      );

  Future<void> _editProfile(BuildContext context, AppController app) async {
    final name = TextEditingController(text: app.user?.name);
    final phone = TextEditingController(text: app.user?.phone);
    final email = TextEditingController(text: app.user?.email);
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Ubah profil'),
        content: SingleChildScrollView(child: Column(children: [
          TextField(controller: name, decoration: const InputDecoration(labelText: 'Nama')),
          const SizedBox(height: 10),
          TextField(controller: phone, decoration: const InputDecoration(labelText: 'Nomor WhatsApp')),
          const SizedBox(height: 10),
          TextField(controller: email, decoration: const InputDecoration(labelText: 'Email')),
        ])),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Batal')),
          FilledButton(
            onPressed: () async {
              try {
                await Api.instance.updateProfile(name: name.text, phone: phone.text, email: email.text);
                await app.refreshHome();
                if (dialogContext.mounted) Navigator.pop(dialogContext);
              } on ApiException catch (exception) {
                if (dialogContext.mounted) {
                  ScaffoldMessenger.of(dialogContext).showSnackBar(SnackBar(content: Text(exception.message)));
                }
              }
            },
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
    name.dispose();
    phone.dispose();
    email.dispose();
  }

  Future<void> _changePinDialog(BuildContext context, AppController app) async {
    final password = TextEditingController();
    final currentPin = TextEditingController();
    final newPin = TextEditingController();
    final confirmPin = TextEditingController();
    final hasPin = app.user?.pinSet ?? false;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(hasPin ? 'Ubah PIN transaksi' : 'Buat PIN transaksi'),
        content: SingleChildScrollView(child: Column(children: [
          TextField(controller: password, obscureText: true, decoration: const InputDecoration(labelText: 'Password akun', prefixIcon: Icon(Icons.lock_outline_rounded))),
          const SizedBox(height: 10),
          if (hasPin) ...[
            TextField(controller: currentPin, obscureText: true, maxLength: 6, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'PIN saat ini', counterText: '', prefixIcon: Icon(Icons.password_outlined))),
            const SizedBox(height: 10),
          ],
          TextField(controller: newPin, obscureText: true, maxLength: 6, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'PIN baru (6 digit)', counterText: '', prefixIcon: Icon(Icons.pin_outlined))),
          const SizedBox(height: 10),
          TextField(controller: confirmPin, obscureText: true, maxLength: 6, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Ulangi PIN baru', counterText: '', prefixIcon: Icon(Icons.pin_outlined))),
        ])),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Batal')),
          FilledButton(
            onPressed: () async {
              try {
                await Api.instance.changePin(password: password.text, currentPin: hasPin ? currentPin.text : null, newPin: newPin.text, confirmPin: confirmPin.text);
                await app.refreshHome();
                if (dialogContext.mounted) Navigator.pop(dialogContext);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(hasPin ? 'PIN transaksi berhasil diubah.' : 'PIN transaksi berhasil dibuat.')));
                }
              } on ApiException catch (exception) {
                if (dialogContext.mounted) {
                  ScaffoldMessenger.of(dialogContext).showSnackBar(SnackBar(content: Text(exception.message)));
                }
              }
            },
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
    password.dispose();
    currentPin.dispose();
    newPin.dispose();
    confirmPin.dispose();
  }

  Future<void> _changePasswordDialog(BuildContext context) async {
    final current = TextEditingController();
    final next = TextEditingController();
    final confirm = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Ubah password'),
        content: SingleChildScrollView(child: Column(children: [
          TextField(controller: current, obscureText: true, decoration: const InputDecoration(labelText: 'Password saat ini', prefixIcon: Icon(Icons.lock_outline_rounded))),
          const SizedBox(height: 10),
          TextField(controller: next, obscureText: true, decoration: const InputDecoration(labelText: 'Password baru (min. 8 karakter)', prefixIcon: Icon(Icons.key_outlined))),
          const SizedBox(height: 10),
          TextField(controller: confirm, obscureText: true, decoration: const InputDecoration(labelText: 'Ulangi password baru', prefixIcon: Icon(Icons.key_outlined))),
        ])),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Batal')),
          FilledButton(
            onPressed: () async {
              try {
                await Api.instance.changePassword(currentPassword: current.text, newPassword: next.text, confirmPassword: confirm.text);
                if (dialogContext.mounted) Navigator.pop(dialogContext);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Password berhasil diubah.')));
                }
              } on ApiException catch (exception) {
                if (dialogContext.mounted) {
                  ScaffoldMessenger.of(dialogContext).showSnackBar(SnackBar(content: Text(exception.message)));
                }
              }
            },
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
    current.dispose();
    next.dispose();
    confirm.dispose();
  }

  Future<void> _help(BuildContext context, AppController app) async {
    final number = app.csWhatsapp.replaceAll(RegExp(r'\D'), '');
    if (number.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Kontak bantuan belum dikonfigurasi.')));
      return;
    }
    await launchUrl(Uri.parse('https://wa.me/$number'), mode: LaunchMode.externalApplication);
  }
}
