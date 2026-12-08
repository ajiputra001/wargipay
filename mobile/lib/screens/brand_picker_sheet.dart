import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';

/// Sheet pencarian brand (game/streaming/apps) — daftar dengan jumlah produk
/// berstok, filter server-side agar ribuan brand tetap ringan.
class BrandPickerSheet extends StatefulWidget {
  final String categorySlug;
  final String initial;

  const BrandPickerSheet({super.key, required this.categorySlug, required this.initial});

  @override
  State<BrandPickerSheet> createState() => _BrandPickerSheetState();
}

class _BrandPickerSheetState extends State<BrandPickerSheet> {
  final search = TextEditingController();
  Timer? debounce;
  List<JsonMap> brands = const [];
  bool loading = true;
  String? error;

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    debounce?.cancel();
    search.dispose();
    super.dispose();
  }

  Future<void> load({String? query}) async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final rows = await Api.instance.brands(widget.categorySlug, search: query);
      if (mounted) setState(() => brands = rows);
    } catch (_) {
      if (mounted) setState(() => error = 'Daftar brand belum dapat dimuat.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void _onSearchChanged(String value) {
    debounce?.cancel();
    debounce = Timer(const Duration(milliseconds: 300), () => load(query: value.trim()));
  }

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Container(
          height: MediaQuery.of(context).size.height * .78,
          decoration: const BoxDecoration(color: appBackground, borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
          child: Column(children: [
            Center(child: Container(width: 42, height: 4, margin: const EdgeInsets.only(top: 12), decoration: BoxDecoration(color: const Color(0xFFCBD5E1), borderRadius: BorderRadius.circular(99)))),
            const SizedBox(height: 14),
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 20),
              child: SizedBox(width: double.infinity, child: Text('Pilih brand', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: brandNavy))),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 6),
              child: TextField(
                controller: search,
                onChanged: _onSearchChanged,
                decoration: const InputDecoration(hintText: 'Cari brand…', prefixIcon: Icon(Icons.search_rounded)),
              ),
            ),
            Expanded(
              child: loading
                  ? const Center(child: CircularProgressIndicator())
                  : error != null
                      ? EmptyState(title: error!, subtitle: 'Coba lagi.', onRetry: () => load())
                      : brands.isEmpty
                          ? const EmptyState(icon: Icons.search_off_rounded, title: 'Brand tidak ditemukan', subtitle: 'Coba kata kunci lain.')
                          : ListView.separated(
                              padding: const EdgeInsets.fromLTRB(18, 6, 18, 20),
                              itemCount: brands.length,
                              separatorBuilder: (_, __) => const SizedBox(height: 8),
                              itemBuilder: (context, index) {
                                final brand = jsonString(brands[index]['brand']);
                                final inStock = jsonInt(brands[index]['inStock']);
                                return InkWell(
                                  onTap: () => Navigator.of(context).pop(brand),
                                  borderRadius: BorderRadius.circular(16),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                                    decoration: BoxDecoration(
                                      color: brand == widget.initial ? const Color(0xFFEFF6FF) : Colors.white,
                                      borderRadius: BorderRadius.circular(16),
                                      border: Border.all(color: brand == widget.initial ? brandBlue : const Color(0xFFE2E8F0), width: brand == widget.initial ? 1.5 : 1),
                                    ),
                                    child: Row(children: [
                                      Expanded(child: Text(brand, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy))),
                                      const SizedBox(width: 8),
                                      Text('$inStock produk', style: const TextStyle(color: inkMuted, fontSize: 11)),
                                      const SizedBox(width: 6),
                                      const Icon(Icons.chevron_right_rounded, color: inkMuted, size: 18),
                                    ]),
                                  ),
                                );
                              },
                            ),
            ),
          ]),
        ),
      );
}
