import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'billing_page.dart';
import 'products_page.dart';

class ServicesPage extends StatefulWidget {
  const ServicesPage({super.key});

  @override
  State<ServicesPage> createState() => _ServicesPageState();
}

class _ServicesPageState extends State<ServicesPage> {
  String query = '';

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    final categories = app.categories.where((item) {
      final text = '${item.name} ${item.slug} ${item.description}'.toLowerCase();
      return text.contains(query.trim().toLowerCase());
    }).toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Jelajah layanan')),
      body: RefreshIndicator(
        onRefresh: () async {
          try {
            await app.refreshHome();
          } catch (_) {}
        },
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(18, 4, 18, 30),
          children: [
            const Text('Semua kebutuhan digital', style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900, color: brandNavy)),
            const SizedBox(height: 6),
            const Text('Pilih layanan, isi tujuan, lalu bayar dengan aman.', style: TextStyle(color: inkMuted, height: 1.4)),
            const SizedBox(height: 18),
            TextField(onChanged: (value) => setState(() => query = value), decoration: const InputDecoration(hintText: 'Cari pulsa, data, e-wallet...', prefixIcon: Icon(Icons.search_rounded))),
            const SizedBox(height: 22),
            if (categories.isEmpty)
              EmptyState(title: query.isEmpty ? 'Layanan belum tersedia' : 'Layanan tidak ditemukan', subtitle: query.isEmpty ? 'Coba lagi sebentar.' : 'Gunakan kata kunci lain.', onRetry: query.isEmpty ? () => app.refreshHome() : null)
            else
              ...categories.map((category) => Padding(padding: const EdgeInsets.only(bottom: 11), child: _categoryTile(context, category))),
          ],
        ),
      ),
    );
  }

  Widget _categoryTile(BuildContext context, category) => InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => category.isPostpaid ? BillingPage(category: category) : ProductsPage(category: category))),
        borderRadius: BorderRadius.circular(20),
        child: AppCard(
          padding: const EdgeInsets.all(16),
          child: Row(children: [
            Container(width: 52, height: 52, decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(17)), child: Icon(categoryIcon(category.slug), color: brandBlue, size: 25)),
            const SizedBox(width: 14),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(category.name, style: const TextStyle(fontWeight: FontWeight.w900, color: brandNavy)), const SizedBox(height: 4), Text(category.description.isEmpty ? 'Lihat produk yang tersedia.' : category.description, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: inkMuted, fontSize: 12, height: 1.3)), const SizedBox(height: 7), Text('${category.productCount} produk tersedia', style: const TextStyle(color: brandBlue, fontWeight: FontWeight.w700, fontSize: 11))])),
            const Icon(Icons.arrow_forward_ios_rounded, size: 16, color: inkMuted),
          ]),
        ),
      );
}
