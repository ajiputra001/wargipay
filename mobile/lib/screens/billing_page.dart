import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'biller_checkout_page.dart';

/// Daftar biller pascabayar untuk satu kategori (PLN Pascabayar, BPJS,
/// Internet & TV, Multifinance, Tagihan E-Wallet, PDAM, …).
///
/// Mengetuk biller langsung membuka halaman cek tagihan tersendiri, sehingga
/// pengguna jelas ke mana harus mengisi data pelanggan.
class BillingPage extends StatefulWidget {
  final CategoryModel category;
  const BillingPage({super.key, required this.category});

  @override
  State<BillingPage> createState() => _BillingPageState();
}

class _BillingPageState extends State<BillingPage> {
  List<ProductModel> billers = const [];
  bool loading = true;
  String? error;
  String query = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final rows = await Api.instance.products(category: widget.category.slug);
      if (mounted) setState(() => billers = rows);
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Daftar biller belum dapat dimuat.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final words = query.trim().toLowerCase().split(RegExp(r'\s+')).where((word) => word.isNotEmpty);
    final filtered = billers.where((product) {
      final label = '${product.name} ${product.brand}'.toLowerCase();
      return words.every((word) => label.contains(word));
    }).toList();

    return Scaffold(
      appBar: AppBar(title: Text(widget.category.name)),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(18, 4, 18, 30),
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: const LinearGradient(colors: [Color(0xFF065F46), Color(0xFF059669)]),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Row(children: [
                Icon(Icons.receipt_long_rounded, color: Colors.white, size: 26),
                SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Cek dulu, baru bayar', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 15)),
                    SizedBox(height: 3),
                    Text('Pilih biller di bawah, lalu masukkan nomor pelanggan untuk melihat tagihan.', style: TextStyle(color: Colors.white70, fontSize: 11.5, height: 1.35)),
                  ]),
                ),
              ]),
            ),
            const SizedBox(height: 14),
            TextField(
              onChanged: (value) => setState(() => query = value),
              decoration: const InputDecoration(hintText: 'Cari biller…', prefixIcon: Icon(Icons.search_rounded)),
            ),
            const SizedBox(height: 16),
            if (loading)
              const Center(child: Padding(padding: EdgeInsets.all(30), child: CircularProgressIndicator()))
            else if (error != null)
              EmptyState(title: error!, subtitle: 'Periksa koneksi lalu coba lagi.', onRetry: _load)
            else if (billers.isEmpty)
              const EmptyState(icon: Icons.receipt_long_outlined, title: 'Layanan tagihan belum tersedia', subtitle: 'Belum ada biller aktif untuk kategori ini.')
            else if (filtered.isEmpty)
              const EmptyState(icon: Icons.search_off_rounded, title: 'Biller tidak ditemukan', subtitle: 'Coba kata kunci lain.')
            else ...[
              Text('${filtered.length} biller tersedia', style: const TextStyle(color: inkMuted, fontSize: 11.5, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              ...filtered.map((product) => Padding(padding: const EdgeInsets.only(bottom: 9), child: _billerTile(context, product))),
            ],
          ],
        ),
      ),
    );
  }

  Widget _billerTile(BuildContext context, ProductModel product) => InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => BillerCheckoutPage(product: product))),
        borderRadius: BorderRadius.circular(18),
        child: AppCard(
          padding: const EdgeInsets.all(15),
          child: Row(children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(14)),
              child: Icon(_billerIcon(product), color: const Color(0xFF047857), size: 22),
            ),
            const SizedBox(width: 11),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(product.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy)),
                const SizedBox(height: 3),
                Text(
                  product.adminFee > 0 ? 'Biaya admin ${formatIDR(product.adminFee)}' : 'Biaya admin mengikuti biller',
                  style: const TextStyle(color: inkMuted, fontSize: 11),
                ),
              ]),
            ),
            const Icon(Icons.chevron_right_rounded, color: inkMuted, size: 20),
          ]),
        ),
      );

  IconData _billerIcon(ProductModel product) => switch (product.type) {
        'PLN_PASCABAYAR' => Icons.bolt_rounded,
        'PDAM' => Icons.water_drop_rounded,
        'BPJS' => Icons.favorite_rounded,
        'INTERNET' => Icons.router_rounded,
        'TV' => Icons.tv_rounded,
        'PBB' => Icons.account_balance_rounded,
        'GAS' => Icons.local_fire_department_rounded,
        'MULTIFINANCE' => Icons.business_rounded,
        'E_WALLET' => Icons.account_balance_wallet_rounded,
        _ => Icons.receipt_long_rounded,
      };
}
