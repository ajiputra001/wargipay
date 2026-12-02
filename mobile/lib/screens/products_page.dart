import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/operators.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'checkout_sheet.dart';
import 'transaction_detail_page.dart';

class ProductsPage extends StatefulWidget {
  final CategoryModel category;
  const ProductsPage({super.key, required this.category});

  @override
  State<ProductsPage> createState() => _ProductsPageState();
}

class _ProductsPageState extends State<ProductsPage> {
  final target = TextEditingController();
  final search = TextEditingController();
  List<ProviderModel> providers = const [];
  List<JsonMap> brands = const [];
  List<ProductModel> products = const [];
  String? selectedOperator;
  String selectedBrand = '';
  String selectedFamily = '';
  bool loading = true;
  bool loadingProducts = false;
  String? error;
  Timer? _searchDebounce;

  bool get isPhone => const {'pulsa', 'paket-data', 'masa-aktif'}.contains(widget.category.slug);
  bool get isEwallet => widget.category.slug == 'ewallet';
  bool get isBranded => const {'game', 'streaming', 'apps'}.contains(widget.category.slug);
  bool get hasTarget => isPhone || isEwallet ? isValidPhone(target.text) : target.text.trim().length >= 3;
  bool get ready => hasTarget && (!isPhone || selectedOperator != null) && (!isBranded || selectedBrand.isNotEmpty || brands.isEmpty);

  @override
  void initState() {
    super.initState();
    target.addListener(_targetChanged);
    search.addListener(_searchChanged);
    _loadFilters();
  }

  @override
  void dispose() {
    target.removeListener(_targetChanged);
    search.removeListener(_searchChanged);
    target.dispose();
    search.dispose();
    _searchDebounce?.cancel();
    super.dispose();
  }

  Future<void> _loadFilters() async {
    try {
      final results = await Future.wait<dynamic>([
        Api.instance.providers(widget.category.slug),
        if (isBranded) Api.instance.brands(widget.category.slug) else Future.value(<JsonMap>[]),
      ]);
      if (!mounted) return;
      setState(() {
        providers = (results[0] as List<ProviderModel>).where((item) => item.inStock > 0).toList();
        brands = results[1] as List<JsonMap>;
        loading = false;
      });
      final detected = detectOperator(target.text);
      if (detected != null && providers.any((item) => item.operator == detected.id)) {
        setState(() => selectedOperator = detected.id);
      }
    } on ApiException catch (exception) {
      if (mounted) setState(() {
        loading = false;
        error = exception.message;
      });
    } catch (_) {
      if (mounted) setState(() {
        loading = false;
        error = 'Daftar pilihan belum dapat dimuat.';
      });
    }
  }

  void _targetChanged() {
    final detected = detectOperator(target.text);
    if (isPhone && detected != null && providers.any((item) => item.operator == detected.id) && selectedOperator != detected.id) {
      setState(() => selectedOperator = detected.id);
    }
    if (!ready && products.isNotEmpty) setState(() => products = const []);
  }

  void _searchChanged() {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 350), () {
      if (ready) _loadProducts();
    });
    setState(() {});
  }

  Future<void> _loadProducts() async {
    if (!ready) return;
    setState(() {
      loadingProducts = true;
      error = null;
    });
    try {
      final rows = await Api.instance.products(
        category: widget.category.slug,
        operator: selectedOperator,
        brand: selectedBrand.isEmpty ? null : selectedBrand,
        family: selectedFamily.isEmpty ? null : selectedFamily,
        search: search.text.trim().isEmpty ? null : search.text.trim(),
      );
      if (mounted) setState(() => products = rows);
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Produk belum dapat dimuat.');
    } finally {
      if (mounted) setState(() => loadingProducts = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(widget.category.name)),
        body: RefreshIndicator(
          onRefresh: () async {
            await _loadFilters();
            if (ready) await _loadProducts();
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(18, 4, 18, 32),
            children: [
              Text(widget.category.description.isEmpty ? 'Pilih tujuan dan produk yang kamu butuhkan.' : widget.category.description, style: const TextStyle(color: inkMuted, height: 1.4)),
              const SizedBox(height: 18),
              _targetSection(),
              const SizedBox(height: 16),
              if (loading)
                const Center(child: Padding(padding: EdgeInsets.all(32), child: CircularProgressIndicator()))
              else if (error != null && providers.isEmpty && brands.isEmpty)
                EmptyState(title: error!, subtitle: 'Periksa koneksi lalu coba lagi.', onRetry: _loadFilters)
              else ...[
                if (providers.isNotEmpty) _providerSection(),
                if (isBranded && brands.isNotEmpty) _brandSection(),
                const SizedBox(height: 18),
                SectionTitle('Pilih produk'),
                const SizedBox(height: 10),
                if (!ready)
                  const EmptyState(icon: Icons.touch_app_outlined, title: 'Lengkapi tujuan transaksi', subtitle: 'Isi nomor atau ID, lalu pilih operator/brand untuk melihat produk.')
                else if (loadingProducts)
                  const Center(child: Padding(padding: EdgeInsets.all(28), child: CircularProgressIndicator()))
                else if (error != null)
                  EmptyState(title: error!, subtitle: 'Coba muat ulang daftar produk.', onRetry: _loadProducts)
                else if (products.isEmpty)
                  const EmptyState(icon: Icons.inventory_2_outlined, title: 'Produk belum tersedia', subtitle: 'Belum ada produk berstok untuk pilihan ini.')
                else
                  ...products.map((product) => Padding(padding: const EdgeInsets.only(bottom: 9), child: ProductTile(product: product, onTap: () => _showProduct(product)))),
              ],
            ],
          ),
        ),
      );

  Widget _targetSection() => AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Tujuan transaksi', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: brandNavy)),
          const SizedBox(height: 5),
          const Text('Pastikan nomor atau ID tujuan sudah benar.', style: TextStyle(color: inkMuted, fontSize: 12)),
          const SizedBox(height: 14),
          TextField(
            controller: target,
            keyboardType: isPhone || isEwallet ? TextInputType.phone : TextInputType.text,
            inputFormatters: isPhone || isEwallet ? [FilteringTextInputFormatter.allow(RegExp(r'[0-9+\s-]'))] : null,
            decoration: InputDecoration(labelText: isPhone || isEwallet ? 'Nomor HP tujuan' : 'ID / akun tujuan', hintText: isPhone || isEwallet ? '08xxxxxxxxxx' : 'Masukkan ID tujuan', prefixIcon: Icon(isPhone || isEwallet ? Icons.phone_android_rounded : Icons.badge_outlined)),
          ),
          if (isPhone && target.text.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(detectOperator(target.text) == null ? 'Operator belum dikenali. Pilih operator di bawah.' : '${operatorLabel(detectOperator(target.text)!.id)} terdeteksi dari nomor tujuan.', style: TextStyle(color: detectOperator(target.text) == null ? const Color(0xFFB45309) : const Color(0xFF047857), fontSize: 12, fontWeight: FontWeight.w700)),
          ],
        ]),
      );

  Widget _providerSection() => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('Pilih operator / provider', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
        const SizedBox(height: 9),
        Wrap(spacing: 8, runSpacing: 8, children: providers.map((provider) {
          final active = selectedOperator == provider.operator;
          return ChoiceChip(label: Text(operatorLabel(provider.operator)), selected: active, onSelected: (_) { setState(() => selectedOperator = provider.operator); _loadProducts(); });
        }).toList()),
      ]);

  Widget _brandSection() => Padding(
        padding: const EdgeInsets.only(top: 16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Pilih brand layanan', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
          const SizedBox(height: 9),
          DropdownButtonFormField<String>(
            initialValue: selectedBrand.isEmpty ? null : selectedBrand,
            decoration: const InputDecoration(hintText: 'Pilih brand'),
            items: brands.map((item) { final value = jsonString(item['brand']); return DropdownMenuItem(value: value, child: Text('$value (${jsonInt(item['inStock'])})')); }).toList(),
            onChanged: (value) { setState(() => selectedBrand = value ?? ''); if (ready) _loadProducts(); },
          ),
        ]),
      );

  Future<void> _showProduct(ProductModel product) async {
    final transaction = await showModalBottomSheet<TransactionModel>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => CheckoutSheet(product: product, customerNo: target.text.trim()),
    );
    if (transaction != null && mounted) {
      context.read<AppController>().refreshBalance();
      await Navigator.of(context).push(MaterialPageRoute(builder: (_) => TransactionDetailPage(transaction: transaction)));
    }
  }
}
