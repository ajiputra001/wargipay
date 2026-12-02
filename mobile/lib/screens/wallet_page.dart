import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/format.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'deposit_page.dart';
import 'mutations_page.dart';

class WalletPage extends StatelessWidget {
  const WalletPage({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    return Scaffold(
      appBar: AppBar(title: const Text('Saldo Wargipay')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 4, 18, 30),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF1D4ED8), Color(0xFF0EA5E9)]),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Saldo tersedia', style: TextStyle(color: Colors.white70)),
              const SizedBox(height: 7),
              Text(formatIDR(app.balance), style: const TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.w900)),
              const SizedBox(height: 18),
              Row(children: [
                Expanded(child: FilledButton.tonalIcon(onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const DepositPage())), icon: const Icon(Icons.add_rounded), label: const Text('Isi saldo'))),
                const SizedBox(width: 9),
                Expanded(child: OutlinedButton.icon(onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const MutationsPage())), icon: const Icon(Icons.swap_vert_rounded, color: Colors.white), label: const Text('Mutasi', style: TextStyle(color: Colors.white)))),
              ]),
            ]),
          ),
          const SizedBox(height: 22),
          const SectionTitle('Ringkasan saldo'),
          const SizedBox(height: 10),
          AppCard(child: Column(children: [
            _stat('Saldo aktif', formatIDR(app.balance), Icons.account_balance_wallet_outlined, brandBlue),
            const Divider(height: 25),
            _stat('Level akun', app.user?.role ?? 'MEMBER', Icons.workspace_premium_outlined, const Color(0xFFB45309)),
            const Divider(height: 25),
            _stat('Status akun', app.user?.status == 'ACTIVE' ? 'Aktif' : (app.user?.status ?? '-'), Icons.verified_user_outlined, const Color(0xFF047857)),
          ])),
          const SizedBox(height: 18),
          const AppCard(
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(Icons.shield_outlined, color: brandBlue),
              SizedBox(width: 11),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Saldo aman dan tercatat', style: TextStyle(fontWeight: FontWeight.w800)),
                SizedBox(height: 4),
                Text('Setiap deposit, pembelian, dan refund dicatat di buku mutasi akunmu.', style: TextStyle(color: inkMuted, fontSize: 12, height: 1.4)),
              ])),
            ]),
          ),
        ],
      ),
    );
  }

  Widget _stat(String label, String value, IconData icon, Color color) => Row(children: [
        Container(width: 40, height: 40, decoration: BoxDecoration(color: color.withOpacity(.10), borderRadius: BorderRadius.circular(13)), child: Icon(icon, color: color, size: 20)),
        const SizedBox(width: 11),
        Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 13))),
        Text(value, style: const TextStyle(fontWeight: FontWeight.w900, color: brandNavy)),
      ]);
}
