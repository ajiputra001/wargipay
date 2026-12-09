import 'package:flutter/material.dart';

import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';

/// Detail paket sebelum membeli: deskripsi dari provider, masa aktif, grup
/// paket, harga, dan status stok. Tombol beli menetap di bawah.
class ProductDetailSheet extends StatelessWidget {
  final ProductModel product;
  final VoidCallback onBuy;

  const ProductDetailSheet({super.key, required this.product, required this.onBuy});

  @override
  Widget build(BuildContext context) {
    final description = plainText(product.description);
    final fallback = product.family.isNotEmpty
        ? 'Paket ${product.family}. Nominal dan masa aktif mengikuti ketentuan operator.'
        : 'Nominal dan masa aktif mengikuti ketentuan operator.';

    return SafeArea(
      child: Container(
        constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * .84),
        decoration: const BoxDecoration(color: appBackground, borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const SizedBox(height: 10),
          Container(width: 42, height: 4, decoration: BoxDecoration(color: const Color(0xFFCBD5E1), borderRadius: BorderRadius.circular(99))),

          // Header produk
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 14),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(15)),
                child: Padding(padding: const EdgeInsets.all(8), child: OperatorMark(operator: product.operator, size: 30)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(product.name, style: const TextStyle(fontWeight: FontWeight.w900, color: brandNavy, fontSize: 16, height: 1.25)),
                  const SizedBox(height: 4),
                  Row(children: [
                    Flexible(child: Text(product.categoryName, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: inkMuted, fontSize: 11.5))),
                    if (is5GProduct(product)) ...[const SizedBox(width: 6), const FiveGBadge()],
                  ]),
                ]),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: product.inStock ? const Color(0xFFECFDF5) : const Color(0xFFFFF1F2),
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Text(
                  product.inStock ? 'Tersedia' : 'Stok habis',
                  style: TextStyle(color: product.inStock ? const Color(0xFF047857) : const Color(0xFFBE123C), fontSize: 10, fontWeight: FontWeight.w800),
                ),
              ),
            ]),
          ),
          const Divider(height: 1),

          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                // Harga
                AppCard(
                  padding: const EdgeInsets.all(16),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        const Text('Harga', style: TextStyle(color: inkMuted, fontSize: 11.5)),
                        const SizedBox(height: 3),
                        Text(formatIDR(product.price), style: const TextStyle(color: brandBlue, fontSize: 25, fontWeight: FontWeight.w900, height: 1)),
                      ]),
                    ),
                    if (product.adminFee > 0)
                      Text('sudah termasuk\nbiaya layanan ${formatIDR(product.adminFee)}', textAlign: TextAlign.right, style: const TextStyle(color: inkMuted, fontSize: 10, height: 1.4)),
                  ]),
                ),
                const SizedBox(height: 18),

                _sectionTitle('Rincian paket'),
                const SizedBox(height: 8),
                AppCard(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                  child: Column(children: [
                    if (product.family.isNotEmpty) _infoRow('Grup paket', product.family),
                    if (product.validity.isNotEmpty) _infoRow('Masa aktif', product.validity),
                    _infoRow('Operator', operatorLabel(product.operator)),
                    _infoRow('Provider', 'WARGIPAY DIGITAL NUSANTARA'),
                    if (product.requiresZone) _infoRow('Zone ID', 'Wajib diisi saat pembelian'),
                  ]),
                ),
                const SizedBox(height: 18),

                _sectionTitle('Deskripsi'),
                const SizedBox(height: 8),
                Text(
                  description.isEmpty ? fallback : description,
                  style: const TextStyle(color: Color(0xFF475569), fontSize: 12.5, height: 1.55),
                ),
                const SizedBox(height: 16),
                const Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Icon(Icons.info_outline_rounded, size: 14, color: inkMuted),
                  SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Pastikan nomor/ID tujuan benar. Kesalahan input bukan tanggung jawab Wargipay.',
                      style: TextStyle(color: inkMuted, fontSize: 10, height: 1.4),
                    ),
                  ),
                ]),
              ]),
            ),
          ),

          // Tombol beli menetap di bawah
          Container(
            padding: EdgeInsets.fromLTRB(20, 12, 20, MediaQuery.of(context).viewInsets.bottom + 14),
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
            ),
            child: PrimaryButton(
              label: product.inStock ? 'Beli Sekarang' : 'Stok habis',
              icon: Icons.shopping_bag_outlined,
              onPressed: product.inStock ? onBuy : null,
            ),
          ),
        ]),
      ),
    );
  }

  Widget _sectionTitle(String title) => Text(title, style: const TextStyle(fontWeight: FontWeight.w900, color: brandNavy, fontSize: 13.5));

  Widget _infoRow(String label, String value) {
    // Nilai panjang (mis. "WARGIPAY DIGITAL NUSANTARA") diletakkan di baris
    // sendiri agar tidak meluber ke pojok kanan.
    final stacked = value.length > 26;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: stacked
          ? Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(label, style: const TextStyle(color: inkMuted, fontSize: 12)),
              const SizedBox(height: 3),
              Text(value, style: const TextStyle(color: brandNavy, fontWeight: FontWeight.w700, fontSize: 12, height: 1.4)),
            ])
          : Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 12))),
              const SizedBox(width: 12),
              Flexible(
                child: Text(value, textAlign: TextAlign.right, style: const TextStyle(color: brandNavy, fontWeight: FontWeight.w700, fontSize: 12, height: 1.35)),
              ),
            ]),
    );
  }
}
