import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/debounce.dart';
import '../core/format.dart';
import '../core/operators.dart';
import '../core/store.dart';
import '../widgets/checkout.dart';
import '../widgets/product_detail_sheet.dart';
import '../widgets/provider_logo.dart';
import '../widgets/ui.dart';

/// Layar pembelian layanan.
///
/// Alur dua langkah untuk kategori beroperator/brand: pilih provider dulu
/// (Telkomsel, Indosat, Netflix, …), baru daftar produknya muncul.
class PurchaseScreen extends StatefulWidget {
  final String category;
  final String? prefillCustomerNo;

  /// Langsung memilih operator/brand ini (dipakai pintasan "Spesial Cuan").
  final String? initialProvider;
  const PurchaseScreen({
    super.key,
    required this.category,
    this.prefillCustomerNo,
    this.initialProvider,
  });

  @override
  State<PurchaseScreen> createState() => _PurchaseScreenState();
}

enum _Mode { phone, pln, ewallet, game, streaming, apps, bill }

class _PurchaseScreenState extends State<PurchaseScreen> {
  late final _Mode mode = switch (widget.category) {
    "pln" => _Mode.pln,
    "game" => _Mode.game,
    "streaming" => _Mode.streaming,
    "apps" => _Mode.apps,
    "ewallet" => _Mode.ewallet,
    "pascabayar" => _Mode.bill,
    _ => _Mode.phone,
  };

  final customerNo = TextEditingController();
  final zoneId = TextEditingController();
  final productQuery = TextEditingController();
  final providerQuery = TextEditingController();

  final _providerDebounce = Debouncer();
  final _customerDebounce = Debouncer(duration: const Duration(milliseconds: 450));

  // Langkah 1 — provider
  List<Map> providers = [];
  bool providersLoading = true;
  String? providersError;
  String selectedProvider = "";

  // Langkah 2 — produk
  List<Map> families = [];
  String selectedFamily = "";
  bool showAllProducts = false;
  List<Map> products = [];
  bool productsLoading = false;
  String? productsError;
  Map? selectedProduct;
  int _loadSeq = 0;

  // Inquiry (PLN & pascabayar)
  Map? plnInquiry;
  Map? billInquiry;
  bool inquiryLoading = false;
  String? inquiryError;

  bool get _isPhone => mode == _Mode.phone;
  bool get _isGame => mode == _Mode.game;
  bool get _isEwallet => mode == _Mode.ewallet;
  bool get _isStreaming => mode == _Mode.streaming;
  bool get _isApps => mode == _Mode.apps;
  bool get _byBrand => _isGame || _isEwallet || _isStreaming || _isApps;
  bool get _needsProvider => _isPhone || _byBrand;
  bool get atProviderStep => _needsProvider && selectedProvider.isEmpty;

  /// Langkah kategori paket (mis. Freedom, Happy, Unlimited) sebelum daftar nominal.
  bool get atFamilyStep =>
      !atProviderStep && _isPhone && families.length > 1 && selectedFamily.isEmpty && !showAllProducts;

  String? get detectedOperatorId => detectOperator(customerNo.text)?.id;

  @override
  void initState() {
    super.initState();
    customerNo.text = widget.prefillCustomerNo ?? "";
    productQuery.addListener(_onTextChanged);
    providerQuery.addListener(_onProviderQueryChanged);
    _bootstrap();
  }

  @override
  void dispose() {
    _providerDebounce.dispose();
    _customerDebounce.dispose();
    customerNo.dispose();
    zoneId.dispose();
    productQuery.dispose();
    providerQuery.dispose();
    super.dispose();
  }

  void _onTextChanged() {
    if (mounted) setState(() {});
  }

  void _onProviderQueryChanged() {
    if (!_byBrand) {
      if (mounted) setState(() {});
      return;
    }
    _providerDebounce.run(_loadProviders);
    if (mounted) setState(() {});
  }

  Future<void> _bootstrap() async {
    if (_needsProvider) {
      await _loadProviders();
      final initial = widget.initialProvider;
      if (initial != null && initial.isNotEmpty) {
        selectedProvider = initial;
        if (_isPhone) await _loadFamilies();
        await _loadProducts();
        return;
      }
      // Prefill nomor: pilih operator otomatis supaya satu langkah lebih cepat.
      if (_isPhone && customerNo.text.isNotEmpty) {
        final op = detectedOperatorId;
        if (op != null) {
          selectedProvider = op;
          await _loadFamilies();
          await _loadProducts();
        }
      }
      return;
    }
    await _loadProducts();
  }

  // ── Langkah 1: provider ───────────────────────────────────────────────────

  Future<void> _loadProviders() async {
    if (!mounted) return;
    setState(() {
      providersLoading = true;
      providersError = null;
    });
    try {
      final rows = _isPhone
          ? await Api.instance.productProviders(widget.category)
          : await Api.instance.brands(widget.category, search: providerQuery.text);
      if (!mounted) return;
      setState(() {
        providers = rows;
        providersLoading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        providers = [];
        providersLoading = false;
        providersError = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        providers = [];
        providersLoading = false;
        providersError = "Gagal memuat daftar provider.";
      });
    }
  }

  Future<void> _chooseProvider(String value) async {
    setState(() {
      selectedProvider = value;
      selectedProduct = null;
      products = [];
      families = [];
      selectedFamily = "";
      showAllProducts = false;
      plnInquiry = null;
      billInquiry = null;
      inquiryError = null;
    });
    if (_isPhone) await _loadFamilies();
    await _loadProducts();
  }

  void _backToProviders() {
    setState(() {
      selectedProvider = "";
      selectedProduct = null;
      products = [];
      families = [];
      selectedFamily = "";
      showAllProducts = false;
      productsError = null;
    });
    _loadProviders();
  }

  // ── Langkah 2: produk ─────────────────────────────────────────────────────

  Future<void> _loadFamilies() async {
    try {
      final rows = await Api.instance.families(widget.category, operator: selectedProvider);
      if (!mounted) return;
      setState(() {
        families = rows;
        if (selectedFamily.isNotEmpty && !rows.any((f) => "${f["family"]}" == selectedFamily)) {
          selectedFamily = "";
        }
      });
    } catch (_) {}
  }

  Future<void> _loadProducts() async {
    if (!mounted) return;
    final seq = ++_loadSeq;
    setState(() {
      productsLoading = true;
      productsError = null;
    });
    try {
      final rows = await Api.instance.products(
        category: widget.category,
        operator: _isPhone ? selectedProvider : null,
        brand: _byBrand ? selectedProvider : null,
      );
      if (!mounted || seq != _loadSeq) return;
      setState(() {
        products = rows;
        productsLoading = false;
        selectedProduct = _findSelected(rows);
      });
    } on ApiException catch (e) {
      if (!mounted || seq != _loadSeq) return;
      setState(() {
        products = [];
        productsLoading = false;
        productsError = e.message;
      });
    } catch (_) {
      if (!mounted || seq != _loadSeq) return;
      setState(() {
        products = [];
        productsLoading = false;
        productsError = "Gagal memuat produk.";
      });
    }
  }

  Map? _findSelected(List<Map> rows) {
    final id = selectedProduct?["id"];
    if (id == null) return null;
    for (final row in rows) {
      if (row["id"] == id) return row;
    }
    return null;
  }

  void _onCustomerChanged() {
    setState(() {
      selectedProduct = null;
      plnInquiry = null;
      billInquiry = null;
      inquiryError = null;
    });
    if (!_isPhone) return;
    _customerDebounce.run(() async {
      await _loadFamilies();
      await _loadProducts();
    });
  }

  List<Map> get visibleProducts {
    final keyword = productQuery.text.trim().toLowerCase();
    var rows = products;
    if (_isPhone && selectedFamily.isNotEmpty) {
      rows = rows.where((p) => "${p["family"] ?? ""}" == selectedFamily).toList();
    }
    if (keyword.isNotEmpty) {
      rows = rows
          .where((p) =>
              "${p["name"]}".toLowerCase().contains(keyword) ||
              "${p["description"] ?? ""}".toLowerCase().contains(keyword))
          .toList();
    }
    rows = [...rows];
    rows.sort((a, b) {
      final aStock = a["inStock"] == true ? 0 : 1;
      final bStock = b["inStock"] == true ? 0 : 1;
      if (aStock != bStock) return aStock - bStock;
      return ((a["price"] as num?) ?? 0).compareTo((b["price"] as num?) ?? 0);
    });
    return rows;
  }

  List<Map> get recommended {
    final rows = products.where((p) => p["inStock"] == true).toList()
      ..sort((a, b) => ((a["price"] as num?) ?? 0).compareTo((b["price"] as num?) ?? 0));
    return rows.take(3).toList();
  }

  // ── Inquiry ───────────────────────────────────────────────────────────────

  Future<void> _doPlnInquiry() async {
    if (!customerOk) {
      _snack(_customerHint());
      return;
    }
    setState(() {
      inquiryLoading = true;
      inquiryError = null;
      plnInquiry = null;
    });
    try {
      final res = await Api.instance.inquiryPln(customerNo.text.replaceAll(RegExp(r"\D"), ""));
      if (!mounted) return;
      setState(() {
        plnInquiry = res;
        inquiryLoading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        inquiryLoading = false;
        inquiryError = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        inquiryLoading = false;
        inquiryError = "Gagal mengecek ID pelanggan.";
      });
    }
  }

  Future<void> _doBillInquiry() async {
    final product = selectedProduct;
    if (product == null) return;
    if (!customerOk) {
      _snack(_customerHint());
      return;
    }
    setState(() {
      inquiryLoading = true;
      inquiryError = null;
      billInquiry = null;
    });
    try {
      final res = await Api.instance.inquiryPascabayar(
          productId: "${product["id"]}", customerNo: customerNo.text.trim());
      if (!mounted) return;
      setState(() {
        billInquiry = res;
        inquiryLoading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        inquiryLoading = false;
        inquiryError = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        inquiryLoading = false;
        inquiryError = "Gagal mengecek tagihan.";
      });
    }
  }

  // ── Checkout ──────────────────────────────────────────────────────────────

  bool get customerOk {
    switch (mode) {
      case _Mode.phone:
        return isValidPhone(customerNo.text);
      case _Mode.pln:
        final digits = customerNo.text.replaceAll(RegExp(r"\D"), "");
        return digits.length >= 11 && digits.length <= 12;
      case _Mode.ewallet:
        return customerNo.text.replaceAll(RegExp(r"\D"), "").length >= 9;
      case _Mode.game:
        return customerNo.text.trim().length >= 4;
      case _Mode.streaming:
      case _Mode.apps:
        return customerNo.text.trim().length >= 3;
      case _Mode.bill:
        return customerNo.text.trim().length >= 6;
    }
  }

  String _customerHint() {
    switch (mode) {
      case _Mode.phone:
        return "Masukkan nomor HP Indonesia yang valid (08xx).";
      case _Mode.pln:
        return "ID pelanggan / nomor meter PLN harus 11–12 digit.";
      case _Mode.ewallet:
        return "Masukkan nomor HP / akun e-wallet yang valid.";
      case _Mode.game:
        return "Masukkan User ID game dengan benar.";
      case _Mode.streaming:
        return "Masukkan email / nomor HP akun streaming.";
      case _Mode.apps:
        return "Masukkan email / nomor HP akun aplikasi.";
      case _Mode.bill:
        return "Masukkan nomor pelanggan (minimal 6 karakter).";
    }
  }

  void _snack(String message) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }

  void openCheckout() {
    final product = selectedProduct;
    if (product == null) return;
    if (product["inStock"] != true) {
      _snack("Stok produk ini sedang habis.");
      return;
    }
    if (!customerOk) {
      _snack(_customerHint());
      return;
    }

    String? inquiryToken;
    Map<String, dynamic>? inquiryInfo;
    final provider = "${product["provider"]}";

    if (mode == _Mode.pln) {
      if (provider == "DIGIFLAZZ" && plnInquiry == null) {
        _snack("Cek ID pelanggan terlebih dahulu sebelum membeli token.");
        return;
      }
      if (plnInquiry != null) {
        inquiryToken = "${plnInquiry!["inquiryToken"]}";
        inquiryInfo = {
          "customerName": plnInquiry!["customerName"],
          "tariff": plnInquiry!["tariff"],
          "power": plnInquiry!["power"],
        };
      }
    }

    if (mode == _Mode.bill) {
      if (billInquiry == null) {
        _snack("Cek tagihan terlebih dahulu sebelum membayar.");
        return;
      }
      final inquiredFor = "${billInquiry!["productId"] ?? product["id"]}";
      if (inquiredFor != "${product["id"]}" ||
          "${billInquiry!["customerNo"]}" != customerNo.text.trim()) {
        _snack("Data berubah — cek tagihan ulang.");
        return;
      }
      inquiryToken = "${billInquiry!["inquiryToken"]}";
      inquiryInfo = {
        "customerName": billInquiry!["customerName"],
        "period": billInquiry!["period"],
        "totalAmount": billInquiry!["totalAmount"],
      };
    }

    if (mode == _Mode.game && product["requiresZone"] == true && zoneId.text.trim().isEmpty) {
      _snack("Produk game ini membutuhkan Zone ID.");
      return;
    }

    final store = context.read<AppStore>();
    showCheckout(
      context,
      product: product,
      customerNo: mode == _Mode.pln
          ? customerNo.text.replaceAll(RegExp(r"\D"), "")
          : customerNo.text.trim(),
      zoneId: mode == _Mode.game ? zoneId.text.trim() : null,
      inquiryToken: inquiryToken,
      inquiryInfo: inquiryInfo,
      onDone: () {
        store.saveFavorite({
          "category": widget.category,
          "productId": product["id"],
          "productName": product["name"],
          "customerNo": customerNo.text.trim(),
          "price": product["price"],
          "operator": product["operator"],
          "type": product["type"],
          "provider": provider,
        });
        store.refreshWallet();
      },
    );
  }

  // ── UI ────────────────────────────────────────────────────────────────────

  String get _title => switch (mode) {
        _Mode.pln => "Token Listrik PLN",
        _Mode.game => "Voucher Game",
        _Mode.streaming => "Streaming & Hiburan",
        _Mode.apps => "Aplikasi Premium",
        _Mode.ewallet => "Top-Up E-Wallet",
        _Mode.bill => "Bayar Tagihan",
        _Mode.phone => switch (widget.category) {
            "paket-data" => "Paket Data",
            "masa-aktif" => "Masa Aktif",
            _ => "Pulsa",
          },
      };

  String get _providerStepTitle => switch (mode) {
        _Mode.ewallet => "Pilih E-Wallet",
        _Mode.game => "Pilih Game",
        _Mode.streaming => "Pilih Layanan Streaming",
        _Mode.apps => "Pilih Aplikasi",
        _ => "Pilih Operator",
      };

  @override
  Widget build(BuildContext context) {
    final hasFamilyStep = _isPhone && families.length > 1;
    final showBack = !atProviderStep;
    return Scaffold(
      appBar: AppBar(
        title: Text(atFamilyStep ? "Pilih Kategori Paket" : _title),
        leading: showBack
            ? IconButton(
                tooltip: hasFamilyStep && !atFamilyStep ? "Kembali ke kategori" : "Ganti provider",
                icon: const Icon(Icons.arrow_back),
                onPressed: hasFamilyStep && !atFamilyStep
                    ? () => setState(() {
                          selectedFamily = "";
                          selectedProduct = null;
                        })
                    : _backToProviders,
              )
            : null,
      ),
      body: atProviderStep
          ? _providerStep()
          : atFamilyStep
              ? _familyStep()
              : _productStep(),
      bottomNavigationBar:
          (!atProviderStep && selectedProduct != null) ? _checkoutBar() : null,
    );
  }

  // ── Langkah kategori paket ────────────────────────────────────────────────

  Widget _familyStep() {
    final total = families.fold<int>(
        0, (sum, f) => sum + ((f["inStock"] as num?)?.toInt() ?? 0));

    return ListView(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 24),
      children: [
        Text("Kategori Paket ${operatorDisplayName(selectedProvider)}",
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
        const SizedBox(height: 4),
        Text("$total paket siap dibeli · pilih kategori untuk melihat nominal.",
            style: TextStyle(fontSize: 10.5, color: Colors.grey.shade600)),
        const SizedBox(height: 12),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: families.length,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              childAspectRatio: 1.55),
          itemBuilder: (context, i) {
            final f = families[i];
            final name = "${f["family"]}";
            final stock = (f["inStock"] as num?)?.toInt() ?? 0;
            final minPrice = f["minPrice"];
            return InkWell(
              onTap: stock == 0
                  ? null
                  : () => setState(() {
                        selectedFamily = name;
                        selectedProduct = null;
                      }),
              borderRadius: BorderRadius.circular(16),
              child: Opacity(
                opacity: stock == 0 ? 0.5 : 1,
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: Colors.grey.shade200),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 30,
                        height: 30,
                        decoration: BoxDecoration(
                          color: const Color(0xFF1D4ED8).withOpacity(0.10),
                          borderRadius: BorderRadius.circular(9),
                        ),
                        child: const Icon(Icons.wifi, size: 16, color: Color(0xFF1D4ED8)),
                      ),
                      const Spacer(),
                      Text(name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
                      const SizedBox(height: 2),
                      Text(
                        stock > 0
                            ? "$stock paket${minPrice != null ? " · mulai ${formatIDR(minPrice)}" : ""}"
                            : "stok kosong",
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontSize: 9,
                            color: stock > 0 ? Colors.grey.shade600 : const Color(0xFFB91C1C)),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 10),
        Center(
          child: TextButton(
            onPressed: () => setState(() => showAllProducts = true),
            child: const Text("Lihat semua paket tanpa kategori",
                style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700)),
          ),
        ),
      ],
    );
  }

  // ── Langkah 1 UI ──────────────────────────────────────────────────────────

  Widget _providerStep() {
    final keyword = providerQuery.text.trim().toLowerCase();
    final rows = providers.where((p) {
      if (keyword.isEmpty) return true;
      final name = _isPhone ? "${p["operator"]}" : "${p["brand"]}";
      return name.toLowerCase().contains(keyword);
    }).toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 24),
      children: [
        Text(_providerStepTitle,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
        const SizedBox(height: 4),
        Text(
          _isPhone
              ? "Pilih operator dulu, lalu pilih nominalnya."
              : "Pilih layanan dulu untuk melihat daftar produknya.",
          style: TextStyle(fontSize: 10.5, color: Colors.grey.shade600),
        ),
        const SizedBox(height: 12),
        if (_byBrand)
          TextField(
            controller: providerQuery,
            decoration: _deco("Cari ${_isGame ? "game" : _isApps ? "aplikasi" : _isStreaming ? "layanan" : "e-wallet"}…",
                prefix: Icons.search),
          ),
        if (_byBrand) const SizedBox(height: 10),
        if (providersLoading)
          const Center(
              child: Padding(padding: EdgeInsets.all(30), child: CircularProgressIndicator()))
        else if (providersError != null)
          SectionCard(
            child: Row(children: [
              Expanded(
                  child: Text(providersError!,
                      style: const TextStyle(fontSize: 11, color: Color(0xFFB91C1C)))),
              TextButton(onPressed: _loadProviders, child: const Text("Coba lagi")),
            ]),
          )
        else if (rows.isEmpty)
          EmptyState(
            icon: Icons.category_outlined,
            title: "Belum ada produk",
            subtitle: _isStreaming
                ? "Katalog streaming belum tersinkron. Minta admin menjalankan sinkronisasi VIP Reseller."
                : "Kategori ini belum memiliki produk aktif.",
          )
        else
          ...rows.map((p) => _providerTile(p)),
      ],
    );
  }

  Widget _providerTile(Map p) {
    final isOperator = _isPhone;
    final id = isOperator ? "${p["operator"]}" : "${p["brand"]}";
    final stock = (p["inStock"] as num?)?.toInt() ?? 0;
    final total = (p["total"] as num?)?.toInt() ?? 0;
    final minPrice = p["minPrice"];
    final label = isOperator ? operatorDisplayName(id) : id;

    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: InkWell(
        onTap: stock == 0 ? null : () => _chooseProvider(id),
        borderRadius: BorderRadius.circular(16),
        child: Opacity(
          opacity: stock == 0 ? 0.55 : 1,
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Colors.grey.shade200),
            ),
            child: Row(children: [
              ProviderLogo(id: id, height: 46),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 2),
                  Text(
                    stock > 0
                        ? "${isOperator ? "$total produk" : "$stock item"}${minPrice != null ? " · mulai ${formatIDR(minPrice)}" : ""}"
                        : "Stok kosong",
                    style: TextStyle(
                        fontSize: 10,
                        color: stock > 0 ? Colors.grey.shade600 : const Color(0xFFB91C1C)),
                  ),
                ]),
              ),
              Icon(Icons.chevron_right, size: 20, color: Colors.grey.shade400),
            ]),
          ),
        ),
      ),
    );
  }

  // ── Langkah 2 UI ──────────────────────────────────────────────────────────

  Widget _productStep() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 120),
      children: [
        if (_needsProvider) _selectedProviderBanner(),
        if (_needsProvider) const SizedBox(height: 12),
        _targetSection(),
        if (inquiryError != null) ...[
          const SizedBox(height: 10),
          _errorBox(inquiryError!),
        ],
        if (_isPhone && families.length > 1 && selectedFamily.isNotEmpty) ...[
          const SizedBox(height: 10),
          _selectedFamilyBanner(),
        ],
        const SizedBox(height: 14),
        _productSection(),
      ],
    );
  }

  Widget _selectedProviderBanner() {
    final label = _isPhone ? operatorDisplayName(selectedProvider) : selectedProvider;
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: const Color(0xFFEFF6FF),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFBFDBFE)),
      ),
      child: Row(children: [
        ProviderLogo(id: selectedProvider, height: 32),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
            Text("Provider dipilih",
                style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600)),
          ]),
        ),
        TextButton(
          onPressed: _backToProviders,
          style: TextButton.styleFrom(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            minimumSize: const Size(0, 30),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          ),
          child: const Text("Ganti", style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700)),
        ),
      ]),
    );
  }

  Widget _selectedFamilyBanner() {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(children: [
        const Icon(Icons.folder_outlined, size: 18, color: Color(0xFF1D4ED8)),
        const SizedBox(width: 8),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(selectedFamily, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
            Text("Kategori paket dipilih",
                style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600)),
          ]),
        ),
        TextButton(
          onPressed: () => setState(() {
            selectedFamily = "";
            selectedProduct = null;
          }),
          style: TextButton.styleFrom(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            minimumSize: const Size(0, 30),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          ),
          child: const Text("Ganti", style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700)),
        ),
      ]),
    );
  }

  Future<void> _openProductDetail(Map product) async {
    final action = await showProductDetail(
      context,
      product: product,
      familyLabel: selectedFamily.isNotEmpty ? selectedFamily : null,
    );
    if (!mounted || action == null) return;
    setState(() => selectedProduct = product);
    // Pascabayar wajib cek tagihan dulu; "Beli" di detail hanya memilih produk.
    if (action == ProductDetailAction.buy && mode != _Mode.bill) openCheckout();
  }

  Widget _errorBox(String message) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration:
            BoxDecoration(color: const Color(0xFFFEE2E2), borderRadius: BorderRadius.circular(12)),
        child: Text(message, style: const TextStyle(fontSize: 11, color: Color(0xFFB91C1C))),
      );

  Widget _targetSection() {
    if (_isEwallet || _isStreaming || _isApps) {
      return SectionCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(
            _isStreaming || _isApps ? "Akun Tujuan" : "Nomor HP / akun $selectedProvider",
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: customerNo,
            keyboardType: _isStreaming || _isApps ? TextInputType.text : TextInputType.phone,
            onChanged: (_) => setState(() {}),
            decoration: _deco(_isStreaming || _isApps ? "Email / nomor HP akun" : "08xxxxxxxxxx"),
          ),
          if (_isStreaming || _isApps) ...[
            const SizedBox(height: 8),
            Text(
                _isApps
                    ? "Contoh: email akun ChatGPT / Canva, atau nomor HP untuk aktivasi."
                    : "Contoh: email akun Netflix, atau nomor HP untuk voucher streaming.",
                style: const TextStyle(fontSize: 9.5, color: Colors.grey)),
          ],
        ]),
      );
    }

    if (_isGame) {
      return SectionCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text("User ID & Zone", style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(
              child: TextField(
                controller: customerNo,
                keyboardType: TextInputType.number,
                onChanged: (_) => setState(() {}),
                decoration: _deco("User ID"),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: zoneId,
                keyboardType: TextInputType.number,
                onChanged: (_) => setState(() {}),
                decoration: _deco("Zone ID (jika ada)"),
              ),
            ),
          ]),
          const SizedBox(height: 8),
          const Text("Pastikan User ID dan Zone ID benar. Kesalahan input bukan tanggung jawab Wargipay.",
              style: TextStyle(fontSize: 9.5, color: Colors.pink)),
        ]),
      );
    }

    if (mode == _Mode.pln) {
      return SectionCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text("ID Pelanggan / Nomor Meter",
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(
              child: TextField(
                controller: customerNo,
                keyboardType: TextInputType.number,
                onChanged: (_) => _onCustomerChanged(),
                decoration: _deco("Contoh: 512345678901"),
              ),
            ),
            const SizedBox(width: 10),
            FilledButton.tonal(
              onPressed: inquiryLoading ? null : _doPlnInquiry,
              style: FilledButton.styleFrom(minimumSize: const Size(86, 48)),
              child: inquiryLoading
                  ? const SizedBox(
                      width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text("Cek ID",
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
            ),
          ]),
          const SizedBox(height: 10),
          if (plnInquiry != null)
            Container(
              padding: const EdgeInsets.all(12),
              decoration:
                  BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(12)),
              child: Row(children: [
                const Icon(Icons.verified, color: Color(0xFF059669), size: 18),
                const SizedBox(width: 8),
                Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text("${plnInquiry!["customerName"]}",
                      style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 12)),
                  Text(
                      "${plnInquiry!["tariff"]} · ${plnInquiry!["power"]} VA · ID ${plnInquiry!["customerNo"]}",
                      style: const TextStyle(fontSize: 9.5, color: Color(0xFF047857))),
                ])),
              ]),
            )
          else
            const Text("Cek ID pelanggan untuk memastikan nama & daya sebelum membeli token.",
                style: TextStyle(fontSize: 9.5, color: Colors.grey)),
        ]),
      );
    }

    // phone & bill
    return SectionCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(mode == _Mode.bill ? "Nomor Pelanggan" : "Nomor Tujuan",
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
        const SizedBox(height: 10),
        TextField(
          controller: customerNo,
          keyboardType: mode == _Mode.bill ? TextInputType.text : TextInputType.phone,
          onChanged: (_) => _onCustomerChanged(),
          decoration: _deco(mode == _Mode.bill ? "Contoh: 1234567890" : "08xxxxxxxxxx"),
        ),
        if (_isPhone) ...[
          const SizedBox(height: 10),
          Row(children: [
            if (detectedOperatorId != null) ...[
              OperatorLogo(operatorId: detectedOperatorId!, size: 30, withName: true),
              const SizedBox(width: 6),
              if (detectedOperatorId != selectedProvider)
                const Padding(
                  padding: EdgeInsets.only(left: 4),
                  child: Text("nomor ini bukan operator yang dipilih",
                      style: TextStyle(fontSize: 9, color: Color(0xFFB45309))),
                ),
            ] else
              Text("Operator terdeteksi otomatis setelah 4 digit pertama.",
                  style: TextStyle(fontSize: 9.5, color: Colors.grey.shade500)),
          ]),
        ],
        if (mode == _Mode.bill) ...[
          const SizedBox(height: 10),
          if (billInquiry != null)
            Container(
              padding: const EdgeInsets.all(12),
              decoration:
                  BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(12)),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text("${billInquiry!["customerName"]}",
                    style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 12)),
                Text(
                    "${billInquiry!["biller"] ?? selectedProduct?["name"] ?? ""} · Periode ${billInquiry!["period"]}",
                    style: const TextStyle(fontSize: 10, color: Colors.grey)),
                const SizedBox(height: 6),
                Text("Total bayar: ${formatIDR(billInquiry!["totalAmount"])}",
                    style: const TextStyle(
                        fontWeight: FontWeight.w900, fontSize: 14, color: Color(0xFF047857))),
              ]),
            )
          else if (selectedProduct != null)
            FilledButton.tonal(
              onPressed: inquiryLoading ? null : _doBillInquiry,
              child: inquiryLoading
                  ? const SizedBox(
                      width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text("Cek Tagihan"),
            ),
        ],
      ]),
    );
  }

  InputDecoration _deco(String hint, {IconData? prefix}) => InputDecoration(
        hintText: hint,
        prefixIcon: prefix != null ? Icon(prefix, size: 18) : null,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        isDense: true,
      );


  Widget _productSection() {
    final heading = _isGame
        ? "Pilih Nominal — $selectedProvider"
        : _isStreaming || _isApps
            ? "Pilih Paket — $selectedProvider"
            : selectedFamily.isNotEmpty
                ? "Paket $selectedFamily"
                : mode == _Mode.pln
                    ? "Pilih Nominal Token"
                    : mode == _Mode.bill
                        ? "Pilih Layanan Tagihan"
                        : "Pilih Produk";

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Expanded(
            child: Text(heading, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900))),
        IconButton(
            tooltip: "Muat ulang",
            onPressed: _loadProducts,
            icon: const Icon(Icons.refresh, size: 20)),
      ]),
      const SizedBox(height: 4),
      TextField(
        controller: productQuery,
        decoration: _deco("Cari produk…", prefix: Icons.search),
      ),
      const SizedBox(height: 10),
      if (productsLoading)
        const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator()))
      else if (productsError != null)
        SectionCard(
          child: Row(children: [
            Expanded(
                child: Text(productsError!,
                    style: const TextStyle(fontSize: 11, color: Color(0xFFB91C1C)))),
            TextButton(onPressed: _loadProducts, child: const Text("Coba lagi")),
          ]),
        )
      else if (visibleProducts.isEmpty)
        const EmptyState(
            icon: Icons.search_off,
            title: "Produk tidak ditemukan",
            subtitle: "Coba kata kunci atau jenis paket lain.")
      else ...[
        if (recommended.isNotEmpty && selectedProduct == null && productQuery.text.isEmpty) ...[
          const Text("Rekomendasi Termurah",
              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900)),
          const SizedBox(height: 6),
          SizedBox(
            height: 70,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: recommended.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (context, i) {
                final p = recommended[i];
                return InkWell(
                  onTap: () => _openProductDetail(p),
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    width: 172,
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                        color: const Color(0xFFEFF6FF),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: const Color(0xFFBFDBFE))),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                            color: const Color(0xFF1D4ED8), borderRadius: BorderRadius.circular(6)),
                        child: Text("TERMURAH #${i + 1}",
                            style: const TextStyle(
                                fontSize: 7.5, color: Colors.white, fontWeight: FontWeight.w900)),
                      ),
                      const SizedBox(height: 4),
                      Text(plainText(p["name"], maxLength: 60),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800)),
                      Text(formatIDR(p["price"]),
                          style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w900,
                              color: Color(0xFF1D4ED8))),
                    ]),
                  ),
                );
              },
            ),
          ),
          const SizedBox(height: 12),
        ],
        ...visibleProducts.map((p) {
          final active = selectedProduct?["id"] == p["id"];
          final inStock = p["inStock"] == true;
          final description = plainText(p["description"]);
          final validity = "${p["validity"] ?? ""}".trim();
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: InkWell(
              onTap: inStock ? () => _openProductDetail(p) : null,
              borderRadius: BorderRadius.circular(14),
              child: Opacity(
                opacity: inStock ? 1 : 0.55,
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: active ? const Color(0xFFEFF6FF) : Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                        color: active ? const Color(0xFF1D4ED8) : Colors.grey.shade200,
                        width: active ? 1.6 : 1),
                  ),
                  child: Row(children: [
                    Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(plainText(p["name"], maxLength: 90),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                      if (description.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: Text(description,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600)),
                        ),
                      const SizedBox(height: 4),
                      Row(children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                              color: inStock ? const Color(0xFFD1FAE5) : const Color(0xFFFEE2E2),
                              borderRadius: BorderRadius.circular(999)),
                          child: Text(inStock ? "Tersedia" : "Stok habis",
                              style: TextStyle(
                                  fontSize: 9,
                                  fontWeight: FontWeight.w800,
                                  color: inStock
                                      ? const Color(0xFF047857)
                                      : const Color(0xFFB91C1C))),
                        ),
                        if (validity.isNotEmpty) ...[
                          const SizedBox(width: 6),
                          Text(validity,
                              style: TextStyle(fontSize: 9, color: Colors.grey.shade600)),
                        ],
                      ]),
                    ])),
                    const SizedBox(width: 8),
                    Text(formatIDR(p["price"]),
                        style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w900,
                            color: Color(0xFF1D4ED8))),
                  ]),
                ),
              ),
            ),
          );
        }),
      ],
    ]);
  }

  Widget _checkoutBar() {
    final product = selectedProduct!;
    final balance = context.watch<AppStore>().balance;
    final price = (product["price"] as num?)?.toInt() ?? 0;
    final insufficient = balance != null && balance < price;

    return Container(
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 14),
      decoration: BoxDecoration(
          color: Colors.white,
          boxShadow: [
            BoxShadow(color: Colors.black.withOpacity(0.06), blurRadius: 10, offset: const Offset(0, -3))
          ]),
      child: SafeArea(
        top: false,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (insufficient)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(children: [
                const Icon(Icons.info_outline, size: 13, color: Color(0xFFB45309)),
                const SizedBox(width: 6),
                Expanded(
                    child: Text("Saldo kurang ${formatIDR(price - balance)} — isi saldo dulu.",
                        style: const TextStyle(fontSize: 9.5, color: Color(0xFFB45309)))),
              ]),
            ),
          Row(children: [
            Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                  Text("${product["name"]}",
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 10.5, color: Colors.grey)),
                  Text(formatIDR(price),
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.w900, color: Color(0xFF1D4ED8))),
                ])),
            const SizedBox(width: 10),
            FilledButton(
              style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF1D4ED8),
                  padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 14)),
              onPressed: openCheckout,
              child: const Text("Beli Sekarang", style: TextStyle(fontWeight: FontWeight.w900)),
            ),
          ]),
        ]),
      ),
    );
  }
}

/// Nama tampilan operator dari id enum.
String operatorDisplayName(String id) {
  switch (id.toUpperCase()) {
    case "TELKOMSEL":
      return "Telkomsel";
    case "INDOSAT":
      return "Indosat Ooredoo";
    case "XL":
      return "XL Axiata";
    case "AXIS":
      return "AXIS";
    case "TRI":
      return "Tri Indonesia";
    case "SMARTFREN":
      return "Smartfren";
    case "DANA":
      return "DANA";
    case "GOPAY":
      return "GoPay";
    case "OVO":
      return "OVO";
    case "SHOPEEPAY":
      return "ShopeePay";
    case "LINKAJA":
      return "LinkAja";
    case "PLN":
      return "PLN";
    case "OTHER":
      return "Lainnya";
    default:
      return id;
  }
}
