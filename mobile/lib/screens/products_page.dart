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
import 'brand_picker_sheet.dart';
import 'checkout_sheet.dart';
import 'product_detail_sheet.dart';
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
  List<JsonMap> families = const [];
  List<ProductModel> products = const [];
  JsonMap? plnInquiry;
  String? selectedOperator;
  String selectedBrand = '';
  String selectedFamily = '';
  bool only5G = false;
  bool loading = true;
  bool loadingProducts = false;
  bool checkingInquiry = false;
  String? error;
  Timer? _searchDebounce;
  Timer? _targetDebounce;

  bool get isPhone => const {'pulsa', 'paket-data', 'masa-aktif'}.contains(widget.category.slug);
  bool get isEwallet => widget.category.slug == 'ewallet';
  bool get isPln => widget.category.slug == 'pln';
  bool get isBranded => const {'game', 'streaming', 'apps'}.contains(widget.category.slug);
  bool get needsProvider => isPhone || isEwallet;
  bool get hasTarget => isPhone || isEwallet
      ? isValidPhone(target.text)
      : isPln
          ? RegExp(r'^\d{11,12}$').hasMatch(target.text.replaceAll(RegExp(r'\D'), ''))
          : target.text.trim().length >= 3;

  /// Nomor tujuan yang dikirim ke checkout: selalu dinormalisasi ke 08…
  /// agar format WhatsApp (+62823-7746-xxxx) tidak ikut terkirim mentah.
  String get customerNoValue {
    final raw = target.text.trim();
    return isPhone || isEwallet ? normalizePhone(raw) : raw;
  }

  /// Konversi otomatis nomor gaya WhatsApp ke format 08…
  /// - "+62823-7746-12345" → "0823774612345"
  /// - "62823774612345"    → "0823774612345"
  /// - "0823-7746-1234"    → "082377461234"
  /// - "823774612345"      → "0823774612345"
  /// Hanya bekerja pada nomor yang sudah lengkap, jadi tidak mengganggu
  /// pengguna yang sedang mengetik manual.
  String? _smartPhoneFormat(String raw) {
    final hasSeparator = RegExp(r'[+\s\-.()]').hasMatch(raw);
    final digits = raw.replaceAll(RegExp(r'\D'), '');
    if (digits.isEmpty) return null;

    if (RegExp(r'^62\d{9,13}$').hasMatch(digits)) return '0${digits.substring(2)}';
    if (RegExp(r'^8\d{9,12}$').hasMatch(digits) && !raw.trimLeft().startsWith('0')) return '0$digits';
    if (hasSeparator && RegExp(r'^0\d{8,13}$').hasMatch(digits)) return digits;
    return null;
  }

  void _applySmartPhoneFormat() {
    final converted = _smartPhoneFormat(target.text);
    if (converted != null && converted != target.text) {
      target.value = TextEditingValue(text: converted, selection: TextSelection.collapsed(offset: converted.length));
    }
  }

  bool get ready => hasTarget && (!needsProvider || selectedOperator != null) && (!isBranded || selectedBrand.isNotEmpty || brands.isEmpty);

  bool _is5G(ProductModel product) => is5GProduct(product);
  bool get has5GVariant => products.any(_is5G);
  List<ProductModel> get visibleProducts => only5G ? products.where(_is5G).toList() : products;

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
    _targetDebounce?.cancel();
    super.dispose();
  }

  Future<void> _loadFilters() async {
    try {
      // Chip operator hanya relevan untuk kategori berbasis nomor/HP dan
      // dompet digital. Kategori lain (game, streaming, eSIM, gas, PLN)
      // tidak butuh pemilihan operator sama sekali.
      final results = await Future.wait<dynamic>([
        if (needsProvider) Api.instance.providers(widget.category.slug) else Future.value(<ProviderModel>[]),
        if (isBranded) Api.instance.brands(widget.category.slug) else Future.value(<JsonMap>[]),
      ]);
      if (!mounted) return;
      final loaded = (results[0] as List<ProviderModel>).where((item) => item.inStock > 0).toList()
        ..sort((a, b) {
          final aOther = a.operator == 'OTHER' ? 1 : 0;
          final bOther = b.operator == 'OTHER' ? 1 : 0;
          return aOther - bOther;
        });
      setState(() {
        providers = loaded;
        brands = results[1] as List<JsonMap>;
        loading = false;
      });
      // Pintar: otomatis pilih provider dari nomor yang sudah terisi, atau bila
      // kategori hanya punya satu provider (mis. dompet digital tertentu).
      final detected = detectOperator(normalizePhone(target.text));
      final detectedId = detected?.id;
      if (selectedOperator == null) {
        if (detectedId != null && providers.any((item) => item.operator == detectedId)) {
          setState(() => selectedOperator = detectedId);
        } else if (providers.length == 1) {
          setState(() => selectedOperator = providers.first.operator);
        }
      }
      if (ready) {
        await _loadFamilies();
        await _loadProducts();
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
    // Nomor gaya WhatsApp (+62823-7746-… / 62… / dengan tanda baca) dikonversi
    // otomatis ke 08xxxxxxxxxx begitu nomor terlihat lengkap.
    if (isPhone || isEwallet) _applySmartPhoneFormat();

    final detected = detectOperator(normalizePhone(target.text));
    if (isPhone) {
      final next = detected != null && providers.any((item) => item.operator == detected.id) ? detected.id : null;
      if (selectedOperator != next) {
        setState(() {
          selectedOperator = next;
          selectedFamily = '';
          families = const [];
        });
        if (next != null) {
          _loadFamilies();
          // Produk langsung dimuat begitu operator terdeteksi.
          _loadProducts();
        }
      }
    }
    if (isPln && plnInquiry != null) {
      setState(() => plnInquiry = null);
    }
    if (!ready && products.isNotEmpty) setState(() => products = const []);

    // Semua kategori non-nomor (eSIM, gas, PLN, dst): produk otomatis muncul
    // begitu tujuan valid — tanpa perlu menekan chip atau tombol apa pun.
    _targetDebounce?.cancel();
    if (ready && !isPhone) {
      _targetDebounce = Timer(const Duration(milliseconds: 350), () {
        if (ready && !loadingProducts) _loadProducts();
      });
    }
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

  Future<void> _loadFamilies() async {
    if (widget.category.slug != 'paket-data' || selectedOperator == null) return;
    try {
      final rows = await Api.instance.families(widget.category.slug, operator: selectedOperator);
      if (mounted) setState(() => families = rows.where((row) => jsonString(row['family']).isNotEmpty).toList());
    } catch (_) {
      if (mounted) setState(() => families = const []);
    }
  }

  Future<bool> _checkPln() async {
    if (!hasTarget || checkingInquiry) return false;
    setState(() {
      checkingInquiry = true;
      error = null;
      plnInquiry = null;
    });
    try {
      final result = await Api.instance.inquiryPln(target.text.replaceAll(RegExp(r'\D'), ''));
      if (mounted) {
        setState(() => plnInquiry = result);
        await _loadProducts();
      }
      return true;
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
      return false;
    } catch (_) {
      if (mounted) setState(() => error = 'Gagal mengecek ID pelanggan PLN.');
      return false;
    } finally {
      if (mounted) setState(() => checkingInquiry = false);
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
                if (needsProvider && providers.isNotEmpty) _providerSection(),
                if (isBranded && brands.isNotEmpty) _brandSection(),
                if (families.length > 1) _familySection(),
                const SizedBox(height: 18),
                SectionTitle('Pilih produk'),
                const SizedBox(height: 10),
                if (ready && has5GVariant)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Row(children: [
                      FilterChip(
                        label: const Text('Hanya 5G'),
                        selected: only5G,
                        onSelected: (value) => setState(() => only5G = value),
                      ),
                      const SizedBox(width: 8),
                      Flexible(child: Text('${visibleProducts.length} dari ${products.length} paket', style: const TextStyle(color: inkMuted, fontSize: 11))),
                    ]),
                  ),
                if (!ready)
                  EmptyState(
                    icon: Icons.touch_app_outlined,
                    title: 'Lengkapi tujuan transaksi',
                    subtitle: isEwallet
                        ? 'Isi nomor tujuan, lalu pilih dompet digital untuk melihat produk.'
                        : isBranded
                            ? 'Isi User ID / akun tujuan, lalu pilih brand untuk melihat produk.'
                            : 'Isi nomor HP lengkap untuk melihat produk.',
                  )
                else if (loadingProducts)
                  const Center(child: Padding(padding: EdgeInsets.all(28), child: CircularProgressIndicator()))
                else if (error != null)
                  EmptyState(title: error!, subtitle: 'Coba muat ulang daftar produk.', onRetry: _loadProducts)
                else if (visibleProducts.isEmpty)
                  EmptyState(
                    icon: only5G ? Icons.network_check_outlined : Icons.inventory_2_outlined,
                    title: only5G ? 'Tidak ada paket 5G' : 'Produk belum tersedia',
                    subtitle: only5G ? 'Matikan filter 5G atau pilih paket reguler.' : 'Belum ada produk berstok untuk pilihan ini.',
                  )
                else
                  ...visibleProducts.map((product) => Padding(padding: const EdgeInsets.only(bottom: 9), child: ProductTile(product: product, onTap: () => _showProduct(product)))),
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
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(child: TextField(
              controller: target,
              keyboardType: isPhone || isEwallet || isPln ? TextInputType.phone : TextInputType.text,
              inputFormatters: isPhone || isEwallet
                  ? [FilteringTextInputFormatter.allow(RegExp(r'[0-9+\s\-.()]'))]
                  : isPln
                      ? [FilteringTextInputFormatter.digitsOnly]
                      : null,
              decoration: InputDecoration(labelText: isPhone || isEwallet ? 'Nomor HP tujuan' : isPln ? 'ID pelanggan PLN' : 'ID / akun tujuan', hintText: isPhone || isEwallet ? '08xxxxxxxxxx / +628xx' : isPln ? '11–12 digit' : 'Masukkan ID tujuan', prefixIcon: Icon(isPhone || isEwallet ? Icons.phone_android_rounded : isPln ? Icons.bolt_rounded : Icons.badge_outlined)),
            )),
            if (isPln) ...[
              const SizedBox(width: 8),
              SizedBox(height: 56, child: FilledButton(onPressed: hasTarget && !checkingInquiry ? _checkPln : null, child: checkingInquiry ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Text('Cek ID'))),
            ],
          ]),
          if (isPhone && target.text.isNotEmpty) ...[
            const SizedBox(height: 8),
            Builder(builder: (_) {
              final normalized = normalizePhone(target.text);
              final hintDetected = detectOperator(normalized);
              return Text(
                hintDetected == null
                    ? 'Operator belum dikenali. Format +62/spasi/strip otomatis dirapikan — pilih operator di bawah bila perlu.'
                    : '${operatorLabel(hintDetected.id)} terdeteksi dari nomor tujuan ($normalized).',
                style: TextStyle(color: hintDetected == null ? const Color(0xFFB45309) : const Color(0xFF047857), fontSize: 12, fontWeight: FontWeight.w700),
              );
            }),
          ],
          if (isPln && plnInquiry != null) ...[
            const SizedBox(height: 10),
            Container(padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(15)), child: Row(children: [const Icon(Icons.verified_rounded, color: Color(0xFF047857)), const SizedBox(width: 9), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(jsonString(plnInquiry?['customerName'], 'Pelanggan PLN'), style: const TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF065F46))), const SizedBox(height: 3), Text([jsonString(plnInquiry?['tariff']), jsonString(plnInquiry?['power']), jsonString(plnInquiry?['segment'])].where((value) => value.isNotEmpty).join(' · '), style: const TextStyle(color: Color(0xFF047857), fontSize: 11))]))])),
          ],
        ]),
      );

  Widget _providerSection() => Wrap(spacing: 8, runSpacing: 8, children: providers.map((provider) {
        final active = selectedOperator == provider.operator;
        return ChoiceChip(
          avatar: active ? null : OperatorMark(operator: provider.operator, size: 20),
          label: Row(mainAxisSize: MainAxisSize.min, children: [
            if (active) ...[OperatorMark(operator: provider.operator, size: 18), const SizedBox(width: 5)],
            Text(operatorLabel(provider.operator)),
          ]),
          selected: active,
          onSelected: (_) async {
            setState(() {
              selectedOperator = provider.operator;
              selectedFamily = '';
            });
            await _loadFamilies();
            if (ready) _loadProducts();
          },
        );
      }).toList());

  Widget _brandSection() => InkWell(
        onTap: _openBrandPicker,
        borderRadius: BorderRadius.circular(16),
        child: InputDecorator(
          decoration: InputDecoration(
            labelText: isEwallet ? 'Dompet digital' : 'Pilih brand',
            prefixIcon: const Icon(Icons.category_outlined),
            suffixIcon: const Icon(Icons.arrow_drop_down_rounded),
          ),
          child: Text(
            selectedBrand.isEmpty ? 'Ketuk untuk memilih' : selectedBrand,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              color: selectedBrand.isEmpty ? const Color(0xFF94A3B8) : brandNavy,
            ),
          ),
        ),
      );

  Future<void> _openBrandPicker() async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => BrandPickerSheet(categorySlug: widget.category.slug, initial: selectedBrand),
    );
    if (picked != null && picked != selectedBrand) {
      setState(() {
        selectedBrand = picked;
        selectedFamily = '';
      });
      if (ready) _loadProducts();
    }
  }

  Widget _familySection() => Padding(
        padding: const EdgeInsets.only(top: 16),
        child: DropdownButtonFormField<String>(
          initialValue: selectedFamily.isEmpty ? null : selectedFamily,
          decoration: const InputDecoration(labelText: 'Jenis paket', prefixIcon: Icon(Icons.tune_rounded)),
          items: [const DropdownMenuItem(value: '', child: Text('Semua paket')), ...families.map((item) { final value = jsonString(item['family']); return DropdownMenuItem(value: value, child: Text('$value (${jsonInt(item['inStock'])})')); })],
          onChanged: (value) { setState(() => selectedFamily = value ?? ''); if (ready) _loadProducts(); },
        ),
      );

  Future<void> _showProduct(ProductModel product) async {
    // PLN Digiflazz wajib cek ID dulu (inquiry) sebelum beli; provider lain
    // (mis. VIP Reseller) tidak perlu. Cek dilakukan otomatis saat produk
    // dipilih, jadi daftar produk tidak pernah terkunci.
    if (isPln && product.provider == 'DIGIFLAZZ' && plnInquiry == null) {
      final ok = await _checkPln();
      if (!ok || plnInquiry == null) return;
    }
    if (!mounted) return;

    // Tampilkan detail paket lengkap dulu (deskripsi provider, masa aktif,
    // grup paket, harga) sebelum masuk ke konfirmasi PIN.
    final proceed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) => ProductDetailSheet(
        product: product,
        onBuy: () => Navigator.of(sheetContext).pop(true),
      ),
    );
    if (proceed != true || !mounted) return;

    final transaction = await showModalBottomSheet<TransactionModel>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => CheckoutSheet(
        product: product,
        customerNo: customerNoValue,
        inquiryToken: isPln ? jsonString(plnInquiry?['inquiryToken']) : null,
        customerName: isPln ? jsonString(plnInquiry?['customerName']) : null,
      ),
    );
    if (transaction != null && mounted) {
      context.read<AppController>().refreshBalance();
      await Navigator.of(context).push(MaterialPageRoute(builder: (_) => TransactionDetailPage(transaction: transaction)));
    }
  }
}
