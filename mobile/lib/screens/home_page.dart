import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/format.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'billing_page.dart';
import 'deposit_page.dart';
import 'products_page.dart';
import 'transaction_detail_page.dart';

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
            padding: const EdgeInsets.fromLTRB(18, 20, 18, 30),
            sliver: SliverList(delegate: SliverChildListDelegate([
              _quickActions(context, app),
              const SizedBox(height: 22),
              if (app.banners.isNotEmpty) ...[
                PromoCarousel(banners: app.banners),
                const SizedBox(height: 25),
              ],
              SectionTitle('Layanan pilihan', action: 'Lihat semua', onAction: () => onNavigate(1)),
              const SizedBox(height: 12),
              _categories(context, app),
              const SizedBox(height: 24),
              SectionTitle('Transaksi terbaru', action: 'Lihat riwayat', onAction: () => onNavigate(2)),
              const SizedBox(height: 12),
              if (app.recentTransactions.isEmpty)
                const EmptyState(icon: Icons.receipt_long_outlined, title: 'Belum ada transaksi', subtitle: 'Transaksi yang kamu lakukan akan muncul di sini.')
              else
                ...app.recentTransactions.take(3).map((transaction) => Padding(padding: const EdgeInsets.only(bottom: 9), child: _transactionTile(context, transaction))),
              const SizedBox(height: 10),
              if (app.broadcasts.isNotEmpty) _broadcastCard(context, app.broadcasts.first),
            ])),
          ),
        ],
      ),
    );
  }

  Widget _hero(BuildContext context, AppController app) => Container(
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 24),
        decoration: const BoxDecoration(
          gradient: LinearGradient(colors: [Color(0xFF1D4ED8), Color(0xFF0EA5E9)], begin: Alignment.topLeft, end: Alignment.bottomRight),
          borderRadius: BorderRadius.vertical(bottom: Radius.circular(30)),
        ),
        child: SafeArea(
          bottom: false,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              const Expanded(child: Text('Wargipay', style: TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w900))),
              IconButton(onPressed: () => _openHelp(context, app), icon: const Icon(Icons.support_agent_rounded, color: Colors.white)),
              IconButton(onPressed: () => onNavigate(4), icon: const Icon(Icons.person_outline_rounded, color: Colors.white)),
            ]),
            const SizedBox(height: 14),
            Text('Halo, ${app.user?.firstName ?? 'Pengguna'} 👋', style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900)),
            const SizedBox(height: 4),
            const Text('Mau isi ulang apa hari ini?', style: TextStyle(color: Colors.white70, fontSize: 13)),
            const SizedBox(height: 18),
            Container(
              padding: const EdgeInsets.all(17),
              decoration: BoxDecoration(color: Colors.white.withOpacity(.15), borderRadius: BorderRadius.circular(22), border: Border.all(color: Colors.white24)),
              child: Row(children: [
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('Saldo Wargipay', style: TextStyle(color: Colors.white70, fontSize: 12)),
                  const SizedBox(height: 5),
                  Text(formatIDR(app.balance), style: const TextStyle(color: Colors.white, fontSize: 25, fontWeight: FontWeight.w900)),
                ])),
                FilledButton.tonalIcon(onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const DepositPage())), icon: const Icon(Icons.add_rounded, size: 18), label: const Text('Isi saldo')),
              ]),
            ),
          ]),
        ),
      );

  Widget _quickActions(BuildContext context, AppController app) => SizedBox(
        height: 88,
        child: ListView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          children: [
            _quickAction(context, Icons.smartphone_rounded, 'Pulsa', const Color(0xFFEFF6FF), () => _openCategory(context, app, 'pulsa')),
            _quickAction(context, Icons.wifi_rounded, 'Paket data', const Color(0xFFECFEFF), () => _openCategory(context, app, 'paket-data')),
            _quickAction(context, Icons.bolt_rounded, 'Token PLN', const Color(0xFFFFFBEB), () => _openCategory(context, app, 'pln')),
            _quickAction(context, Icons.account_balance_wallet_rounded, 'E-Wallet', const Color(0xFFF5F3FF), () => _openCategory(context, app, 'ewallet')),
            _quickAction(context, Icons.sports_esports_rounded, 'Game', const Color(0xFFFDF2F8), () => _openCategory(context, app, 'game')),
            _quickAction(context, Icons.receipt_long_rounded, 'Tagihan', const Color(0xFFECFDF5), () => _openCategory(context, app, 'pascabayar')),
          ],
        ),
      );

  Widget _quickAction(BuildContext context, IconData icon, String label, Color color, VoidCallback onTap) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: Container(
          width: 82,
          margin: const EdgeInsets.only(right: 11),
          child: Column(children: [
          Container(width: 54, height: 54, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(18), boxShadow: const [BoxShadow(color: Color(0x100F172A), blurRadius: 8, offset: Offset(0, 3))]), child: Icon(icon, color: brandBlue, size: 25)),
          const SizedBox(height: 7),
          Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800)),
        ])),
      );

  Widget _categories(BuildContext context, AppController app) {
    final categories = app.categories.take(8).toList();
    if (categories.isEmpty) return const EmptyState(title: 'Layanan belum tersedia', subtitle: 'Tarik layar ke bawah untuk memuat ulang katalog.');
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: categories.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, mainAxisSpacing: 10, crossAxisSpacing: 10, childAspectRatio: 1.25),
      itemBuilder: (context, index) {
        final category = categories[index];
        return InkWell(
          onTap: () => _openCategory(context, app, category.slug),
          borderRadius: BorderRadius.circular(20),
          child: AppCard(
            padding: const EdgeInsets.all(14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(width: 38, height: 38, decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(13)), child: Icon(categoryIcon(category.slug), color: brandBlue, size: 20)),
              const Spacer(),
              Text(category.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy)),
              const SizedBox(height: 3),
              Text('${category.productCount} produk tersedia', style: const TextStyle(color: inkMuted, fontSize: 11)),
            ]),
          ),
        );
      },
    );
  }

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
