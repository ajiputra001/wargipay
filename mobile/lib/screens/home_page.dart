import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/format.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import '../widgets/update_banner.dart';
import 'billing_page.dart';
import 'deposit_page.dart';
import 'products_page.dart';
import 'transaction_detail_page.dart';

const _weekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const _months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

String _todayLabel() {
  final now = DateTime.now();
  return '${_weekdays[now.weekday - 1]}, ${now.day} ${_months[now.month - 1]} ${now.year}';
}

class HomePage extends StatelessWidget {
  final ValueChanged<int> onNavigate;
  const HomePage({super.key, required this.onNavigate});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    return RefreshIndicator(
      onRefresh: () async {
        try {
          await app.refreshHome();
        } catch (_) {}
      },
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverToBoxAdapter(child: _hero(context, app)),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 30),
            sliver: SliverList(delegate: SliverChildListDelegate([
              const UpdateBanner(),
              _quickActions(context, app),
              if (app.banners.isNotEmpty) ...[
                const SizedBox(height: 24),
                PromoCarousel(banners: app.banners),
              ],
              const SizedBox(height: 24),
              SectionTitle('Transaksi terbaru', action: 'Lihat riwayat', onAction: () => onNavigate(2)),
              const SizedBox(height: 12),
              if (app.recentTransactions.isEmpty)
                const EmptyState(icon: Icons.receipt_long_outlined, title: 'Belum ada transaksi', subtitle: 'Transaksi yang kamu lakukan akan muncul di sini.')
              else
                ...app.recentTransactions.take(4).map((transaction) => Padding(padding: const EdgeInsets.only(bottom: 9), child: _transactionTile(context, transaction))),
              if (app.broadcasts.isNotEmpty) ...[
                const SizedBox(height: 12),
                _broadcastCard(context, app.broadcasts.first),
              ],
            ])),
          ),
        ],
      ),
    );
  }

  Widget _hero(BuildContext context, AppController app) => Container(
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 26),
        decoration: const BoxDecoration(
          gradient: LinearGradient(colors: [Color(0xFF102A72), Color(0xFF2563EB), Color(0xFF0EA5E9)], begin: Alignment.topLeft, end: Alignment.bottomRight),
          borderRadius: BorderRadius.vertical(bottom: Radius.circular(32)),
        ),
        child: SafeArea(
          bottom: false,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              const Expanded(child: Text('Wargipay', style: TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w900))),
              _headerAction(Icons.support_agent_rounded, () => _openHelp(context, app)),
              const SizedBox(width: 8),
              _headerAction(Icons.person_outline_rounded, () => onNavigate(4)),
            ]),
            const SizedBox(height: 14),
            Row(children: [
              Text('Halo, ${app.user?.firstName ?? 'Pengguna'} 👋', style: const TextStyle(color: Colors.white, fontSize: 23, fontWeight: FontWeight.w900)),
              const SizedBox(width: 10),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(color: Colors.white.withOpacity(.18), borderRadius: BorderRadius.circular(99)),
                child: Text(_levelLabel(app.user?.role ?? 'MEMBER'), style: const TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w900, letterSpacing: .4)),
              ),
            ]),
            const SizedBox(height: 3),
            Text(_todayLabel(), style: const TextStyle(color: Colors.white70, fontSize: 11.5)),
            const SizedBox(height: 17),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(color: Colors.white.withOpacity(.14), borderRadius: BorderRadius.circular(24), border: Border.all(color: Colors.white24)),
              child: Column(children: [
                Row(children: [
                  Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(color: Colors.white.withOpacity(.18), borderRadius: BorderRadius.circular(14)),
                    child: const Icon(Icons.account_balance_wallet_outlined, color: Colors.white, size: 22),
                  ),
                  const SizedBox(width: 12),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const Text('Saldo Wargipay', style: TextStyle(color: Colors.white70, fontSize: 11)),
                    const SizedBox(height: 3),
                    Text(formatIDR(app.balance), style: const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w900, height: 1)),
                  ])),
                  FilledButton.tonalIcon(
                    onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const DepositPage())),
                    style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: brandBlue),
                    icon: const Icon(Icons.add_rounded, size: 18),
                    label: const Text('Isi saldo', style: TextStyle(fontWeight: FontWeight.w900)),
                  ),
                ]),
                const SizedBox(height: 14),
                Row(children: [
                  Expanded(child: _heroStat(_transactionCountLabel(app), 'Transaksi')),
                  const SizedBox(width: 10),
                  Expanded(child: _heroStat('${app.categories.length}', 'Layanan')),
                  const SizedBox(width: 10),
                  Expanded(child: _heroStat('24/7', 'Otomatis')),
                ]),
              ]),
            ),
          ]),
        ),
      );

  Widget _heroStat(String value, String label) => Container(
        padding: const EdgeInsets.symmetric(vertical: 9),
        decoration: BoxDecoration(color: Colors.white.withOpacity(.10), borderRadius: BorderRadius.circular(13)),
        child: Column(children: [
          Text(value, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 13)),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(color: Colors.white60, fontSize: 9.5)),
        ]),
      );

  Widget _headerAction(IconData icon, VoidCallback onTap) => Container(
        decoration: BoxDecoration(color: Colors.white.withOpacity(.12), shape: BoxShape.circle),
        child: IconButton(onPressed: onTap, icon: Icon(icon, color: Colors.white, size: 20), visualDensity: VisualDensity.compact),
      );

  String _transactionCountLabel(AppController app) {
    final total = app.recentTransactions.length;
    return total >= 20 ? '20+' : '$total';
  }

  String _levelLabel(String role) => switch (role) {
        'VIP' => 'VIP',
        'AGEN' => 'AGEN',
        'ADMIN' => 'ADMIN',
        'SUPERADMIN' => 'ADMIN',
        _ => 'MEMBER',
      };

  Widget _quickActions(BuildContext context, AppController app) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Row(children: [
      const Expanded(child: Text('Isi ulang cepat', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: brandNavy))),
      TextButton(onPressed: () => onNavigate(1), child: const Text('Semua layanan', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12))),
    ]),
    const SizedBox(height: 10),
    SizedBox(
      height: 92,
      child: ListView(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        children: [
          _quickAction(context, Icons.smartphone_rounded, 'Pulsa', const Color(0xFFEFF6FF), () => _openCategory(context, app, 'pulsa')),
          _quickAction(context, Icons.wifi_rounded, 'Paket Data', const Color(0xFFECFEFF), () => _openCategory(context, app, 'paket-data')),
          _quickAction(context, Icons.bolt_rounded, 'Token PLN', const Color(0xFFFFFBEB), () => _openCategory(context, app, 'pln')),
          _quickAction(context, Icons.account_balance_wallet_rounded, 'E-Wallet', const Color(0xFFF5F3FF), () => _openCategory(context, app, 'ewallet')),
          _quickAction(context, Icons.sports_esports_rounded, 'Game', const Color(0xFFFDF2F8), () => _openCategory(context, app, 'game')),
          _quickAction(context, Icons.receipt_long_rounded, 'Tagihan', const Color(0xFFECFDF5), () => _openCategory(context, app, 'pascabayar')),
        ],
      ),
    ),
  ]);

  Widget _quickAction(BuildContext context, IconData icon, String label, Color color, VoidCallback onTap) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: Container(
          width: 84,
          margin: const EdgeInsets.only(right: 11),
          child: Column(children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                color: color,
                borderRadius: BorderRadius.circular(19),
                boxShadow: const [BoxShadow(color: Color(0x140F172A), blurRadius: 10, offset: Offset(0, 4))],
              ),
              child: Icon(icon, color: brandBlue, size: 26),
            ),
            const SizedBox(height: 7),
            Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800)),
          ]),
        ),
      );

  Widget _transactionTile(BuildContext context, TransactionModel transaction) => InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => TransactionDetailPage(refId: transaction.refId))),
        borderRadius: BorderRadius.circular(18),
        child: AppCard(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
          child: Row(children: [
            Container(width: 42, height: 42, decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(14)), child: const Icon(Icons.receipt_long_rounded, color: brandBlue)),
            const SizedBox(width: 11),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(transaction.productName, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800)), const SizedBox(height: 4), Text('${transaction.customerNo} · ${formatDate(transaction.createdAt)}', style: const TextStyle(color: inkMuted, fontSize: 11))])),
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [Text(formatIDR(transaction.sellPrice), style: const TextStyle(fontWeight: FontWeight.w900, color: brandBlue)), const SizedBox(height: 5), StatusPill(transaction.status)]),
          ]),
        ),
      );

  Widget _broadcastCard(BuildContext context, JsonMap item) => AppCard(
        color: const Color(0xFFEEF2FF),
        child: Row(children: [
          const Icon(Icons.campaign_rounded, color: brandBlue),
          const SizedBox(width: 12),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(jsonString(item['title'], 'Info Wargipay'), style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy)), const SizedBox(height: 3), Text(jsonString(item['body']), maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: inkMuted, fontSize: 12))])),
        ]),
      );

  void _openCategory(BuildContext context, AppController app, String slug) {
    final category = app.categories.where((item) => item.slug == slug).firstWhere((item) => true, orElse: () => CategoryModel(id: '', name: categoryLabel(slug), slug: slug, type: slug == 'pascabayar' ? 'PASCABAYAR' : 'PRABAYAR', description: '', icon: '', productCount: 0));
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => category.isPostpaid ? BillingPage(category: category) : ProductsPage(category: category)));
  }

  Future<void> _openHelp(BuildContext context, AppController app) async {
    final number = app.csWhatsapp.replaceAll(RegExp(r'\D'), '');
    if (number.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Kontak bantuan belum dikonfigurasi.')));
      return;
    }
    await launchUrl(Uri.parse('https://wa.me/$number'), mode: LaunchMode.externalApplication);
  }
}
