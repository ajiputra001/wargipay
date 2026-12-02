import 'package:flutter/material.dart';

import '../core/format.dart';

enum ProductDetailAction { select, buy }

/// Lembar detail produk: nama lengkap, masa aktif, stok, dan deskripsi dari
/// provider (sudah dibersihkan dari HTML). Dipakai semua kategori.
Future<ProductDetailAction?> showProductDetail(
  BuildContext context, {
  required Map product,
  String? familyLabel,
}) {
  return showModalBottomSheet<ProductDetailAction>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (sheetContext) {
      final media = MediaQuery.of(sheetContext);
      return Container(
        constraints: BoxConstraints(maxHeight: media.size.height * 0.82),
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(height: 10),
              Container(
                width: 42,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey.shade300,
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
              Flexible(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(18, 14, 18, 8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        plainText(product["name"], maxLength: 160),
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, height: 1.3),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          if (familyLabel != null && familyLabel.isNotEmpty)
                            _chip(familyLabel, const Color(0xFFEFF6FF), const Color(0xFF1D4ED8)),
                          if ("${product["validity"] ?? ""}".isNotEmpty)
                            _chip("${product["validity"]}", const Color(0xFFECFDF5), const Color(0xFF047857)),
                          _chip(
                            product["inStock"] == true ? "Tersedia" : "Stok habis",
                            product["inStock"] == true ? const Color(0xFFECFDF5) : const Color(0xFFFEE2E2),
                            product["inStock"] == true ? const Color(0xFF047857) : const Color(0xFFB91C1C),
                          ),
                          if ("${product["provider"] ?? ""}" == "VIPAYMENT")
                            _chip("VIP", const Color(0xFFFDF2F8), const Color(0xFFDB2777))
                          else if ("${product["provider"] ?? ""}" == "DIGIFLAZZ")
                            _chip("H2H", const Color(0xFFEFF6FF), const Color(0xFF1D4ED8)),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF8FAFC),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: const Color(0xFFE2E8F0)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(children: [
                              Text(formatIDR(product["price"]),
                                  style: const TextStyle(
                                      fontSize: 22,
                                      fontWeight: FontWeight.w900,
                                      color: Color(0xFF1D4ED8))),
                              const Spacer(),
                              const Text("Harga untuk akun Anda",
                                  style: TextStyle(fontSize: 9, color: Colors.grey)),
                            ]),
                            if ((product["adminFee"] as num? ?? 0) > 0) ...[
                              const SizedBox(height: 2),
                              Text("Termasuk biaya layanan ${formatIDR(product["adminFee"])}",
                                  style: TextStyle(fontSize: 9, color: Colors.grey.shade600)),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      const Text("Deskripsi",
                          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900)),
                      const SizedBox(height: 6),
                      Text(
                        _description(product),
                        style: const TextStyle(fontSize: 11.5, height: 1.6, color: Color(0xFF334155)),
                      ),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 8, 18, 14),
                child: Row(children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(sheetContext, ProductDetailAction.select),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 46),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      child: const Text("Pilih", style: TextStyle(fontWeight: FontWeight.w800)),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    flex: 2,
                    child: FilledButton.icon(
                      onPressed: product["inStock"] == true
                          ? () => Navigator.pop(sheetContext, ProductDetailAction.buy)
                          : null,
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(0, 46),
                        backgroundColor: const Color(0xFF1D4ED8),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      icon: const Icon(Icons.shopping_bag_outlined, size: 18),
                      label: const Text("Beli Sekarang",
                          style: TextStyle(fontWeight: FontWeight.w900)),
                    ),
                  ),
                ]),
              ),
            ],
          ),
        ),
      );
    },
  );
}

String _description(Map product) {
  final text = plainText(product["description"], maxLength: 2000, inline: false);
  if (text.isNotEmpty) return text;
  final family = plainText(product["family"], maxLength: 80, inline: false);
  if (family.isNotEmpty) {
    return "Paket $family. Nominal dan masa aktif mengikuti ketentuan operator. "
        "Pastikan nomor tujuan benar sebelum membeli.";
  }
  return "Tidak ada deskripsi tambahan dari provider. Pastikan nomor/ID tujuan benar sebelum membeli.";
}

Widget _chip(String label, Color bg, Color fg) {
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
    decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
    child: Text(label,
        style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: fg)),
  );
}
