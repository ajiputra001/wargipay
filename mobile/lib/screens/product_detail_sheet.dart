import 'package:flutter/material.dart';

import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';

/// Detail paket sebelum membeli: deskripsi lengkap dari provider, masa aktif,
/// grup paket, harga, dan status stok. Tombol beli membuka dialog PIN.
class ProductDetailSheet extends StatelessWidget {
  final ProductModel product;
  final VoidCallback onBuy;

  const ProductDetailSheet({super.key, required this.product, required this.onBuy});

  @override
  Widget build(BuildContext context) {
    final description = plainText(product.description);
    final fallback = product.family.isNotEmpty
        ? 'Paket ${product.family}. Nominal dan masa aktif mengikuti ketentuan operator. Pastikan nomor/ID tujuan benar sebelum membeli.'
        : 'Tidak ada deskripsi tambahan dari provider. Pastikan nomor/ID tujuan benar sebelum membeli.';

    return SafeArea(
      child: Container(
        constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * .82),
        decoration: const BoxDecoration(color: appBackground, borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
            child: Column(children: [
              Container(width: 42, height: 4, decoration: BoxDecoration(color: const Color(0xFFCBD5E1), borderRadius: BorderRadius.circular(99))),
              const SizedBox(height: 16),
              Row(children: [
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
                    Text(product.categoryName, style: const TextStyle(color: inkMuted, fontSize: 11.5)),
                  ]),
                ),
              ]),
            ]),
          ),
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Wrap(spacing: 6, runSpacing: 6, children: [
                  if (product.family.isNotEmpty) _chip(product.family, const Color(0xFFEFF6FF), brandBlue),
                  if (product.validity.isNotEmpty) _chip(product.validity, const Color(0xFFF1F5F9), const Color(0xFF475569)),
                  if (is5GProduct(product)) const FiveGBadge(),
                  _chip(
                    product.inStock ? 'Tersedia' : 'Stok habis',
                    product.inStock ? const Color(0xFFECFDF5) : const Color(0xFFFFF1F2),
                    product.inStock ? const Color(0xFF047857) : const Color(0xFFBE123C),
                  ),
                ]),
                const SizedBox(height: 16),
                AppCard(
                  child: Row(children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        const Text('Harga', style: TextStyle(color: inkMuted, fontSize: 11.5)),
                        const SizedBox(height: 4),
                        Text(formatIDR(product.price), style: const TextStyle(color: brandBlue, fontSize: 24, fontWeight: FontWeight.w900, height: 1)),
                      ]),
                    ),
                    if (product.adminFee > 0)
                      Text('termasuk biaya layanan\n${formatIDR(product.adminFee)}', textAlign: TextAlign.right, style: const TextStyle(color: inkMuted, fontSize: 10)),
                  ]),
                ),
                const SizedBox(height: 14),
                const Text('Informasi paket', style: TextStyle(fontWeight: FontWeight.w900, color: brandNavy, fontSize: 14)),
                const SizedBox(height: 8),
                Text(description.isEmpty ? fallback : description, style: const TextStyle(color: Color(0xFF475569), fontSize: 12.5, height: 1.55)),
                const SizedBox(height: 14),
                AppCard(
                  child: Column(children: [
                    _row('Operator', operatorLabel(product.operator)),
                    if (product.family.isNotEmpty) ...[const Divider(height: 18), _row('Grup paket', product.family)],
                    if (product.validity.isNotEmpty) ...[const Divider(height: 18), _row('Masa aktif', product.validity)],
                    const Divider(height: 18),
                    _row('Provider', product.provider == 'DIGIFLAZZ' ? 'Digiflazz H2H' : product.provider == 'VIPAYMENT' ? 'VIP Reseller' : product.provider),
                    if (product.requiresZone) ...[const Divider(height: 18), _row('Zone ID', 'Wajib diisi saat pembelian')],
                  ]),
                ),
                const SizedBox(height: 16),
                PrimaryButton(
                  label: product.inStock ? 'Beli Sekarang' : 'Stok habis',
                  icon: Icons.shopping_bag_outlined,
                  onPressed: product.inStock ? onBuy : null,
                ),
                const SizedBox(height: 8),
                const Center(
                  child: Text(
                    'Pastikan nomor/ID tujuan benar. Kesalahan input bukan tanggung jawab Wargipay.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: inkMuted, fontSize: 10, height: 1.4),
                  ),
                ),
              ]),
            ),
          ),
        ]),
      ),
    );
  }

  Widget _chip(String label, Color background, Color foreground) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(99)),
        child: Text(label, style: TextStyle(color: foreground, fontSize: 10.5, fontWeight: FontWeight.w800)),
      );

  Widget _row(String label, String value) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 12))),
        const SizedBox(width: 10),
        Flexible(child: Text(value, textAlign: TextAlign.right, style: const TextStyle(color: brandNavy, fontWeight: FontWeight.w700, fontSize: 12))),
      ]);
}
