import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'checkout_sheet.dart';
import 'transaction_detail_page.dart';

/// Halaman cek & bayar satu biller pascabayar.
///
/// Alur: masukkan nomor pelanggan → Cek Tagihan → rincian tagihan lengkap →
/// Bayar (PIN). Semua informasi tagihan ditampilkan sebelum membayar.
class BillerCheckoutPage extends StatefulWidget {
  final ProductModel product;
  const BillerCheckoutPage({super.key, required this.product});

  @override
  State<BillerCheckoutPage> createState() => _BillerCheckoutPageState();
}

class _BillerCheckoutPageState extends State<BillerCheckoutPage> {
  final customer = TextEditingController();
  JsonMap? inquiry;
  bool checking = false;
  String? error;

  ProductModel get product => widget.product;

  @override
  void dispose() {
    customer.dispose();
    super.dispose();
  }

  String get _inputLabel => switch (product.type) {
        'PLN_PASCABAYAR' => 'ID pelanggan / nomor meter',
        'BPJS' => 'Nomor kartu BPJS / NIK',
        'PBB' => 'Nomor Objek Pajak (NOP)',
        'PDAM' => 'Nomor pelanggan PDAM',
        'GAS' => 'Nomor pelanggan gas',
        'MULTIFINANCE' => 'Nomor kontrak / VA',
        'E_WALLET' => 'Nomor HP akun e-wallet',
        'INTERNET' => 'Nomor pelanggan internet',
        'TV' => 'Nomor pelanggan TV',
        _ => 'Nomor pelanggan',
      };

  String get _inputHint => switch (product.type) {
        'PLN_PASCABAYAR' => '11–12 digit nomor meter',
        'BPJS' => '13 digit nomor kartu BPJS',
        'PBB' => '16 digit NOP',
        _ => 'Minimal 6 karakter',
      };

  Future<void> _inquire() async {
    final value = customer.text.trim();
    if (value.length < 6) {
      setState(() => error = 'Nomor pelanggan minimal 6 karakter.');
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      checking = true;
      error = null;
      inquiry = null;
    });
    try {
      final result = await Api.instance.inquiryPostpaid(customerNo: value, productId: product.id);
      if (mounted) setState(() => inquiry = result);
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Gagal mengecek tagihan. Coba lagi.');
    } finally {
      if (mounted) setState(() => checking = false);
    }
  }

  Future<void> _pay() async {
    final current = inquiry;
    if (current == null) return;
    final transaction = await showModalBottomSheet<TransactionModel>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => CheckoutSheet(
        product: product,
        customerNo: jsonString(current['customerNo'], customer.text.trim()),
        inquiryToken: jsonString(current['inquiryToken']),
        customerName: jsonString(current['customerName']),
        priceOverride: jsonInt(current['totalAmount']),
      ),
    );
    if (transaction != null && mounted) {
      context.read<AppController>().refreshBalance();
      await Navigator.of(context).push(MaterialPageRoute(builder: (_) => TransactionDetailPage(transaction: transaction)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final current = inquiry;
    return Scaffold(
      appBar: AppBar(title: Text(product.name)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 4, 18, 30),
        children: [
          AppCard(
            padding: const EdgeInsets.all(16),
            child: Row(children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(15)),
                child: Icon(_billerIcon(), color: const Color(0xFF047857), size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(product.name, style: const TextStyle(fontWeight: FontWeight.w900, color: brandNavy, fontSize: 15)),
                  const SizedBox(height: 3),
                  Text(
                    product.adminFee > 0
                        ? 'Biaya admin ${formatIDR(product.adminFee)} · total dihitung otomatis'
                        : 'Biaya admin mengikuti tagihan biller',
                    style: const TextStyle(color: inkMuted, fontSize: 11),
                  ),
                ]),
              ),
            ]),
          ),
          const SizedBox(height: 14),
          AppCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Masukkan data pelanggan', style: TextStyle(fontWeight: FontWeight.w900, color: brandNavy, fontSize: 15)),
              const SizedBox(height: 4),
              const Text('Nomor akan dicek ke biller sebelum pembayaran.', style: TextStyle(color: inkMuted, fontSize: 11.5)),
              const SizedBox(height: 14),
              TextField(
                controller: customer,
                keyboardType: TextInputType.text,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _inquire(),
                onChanged: (_) {
                  if (inquiry != null || error != null) {
                    setState(() {
                      inquiry = null;
                      error = null;
                    });
                  }
                },
                decoration: InputDecoration(
                  labelText: _inputLabel,
                  hintText: _inputHint,
                  prefixIcon: const Icon(Icons.badge_outlined),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 50,
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: checking ? null : _inquire,
                  icon: checking
                      ? const SizedBox(width: 17, height: 17, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : const Icon(Icons.search_rounded, size: 18),
                  label: Text(checking ? 'Mengecek tagihan…' : 'Cek Tagihan', style: const TextStyle(fontWeight: FontWeight.w800)),
                ),
              ),
              if (error != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: const Color(0xFFFFF1F2), borderRadius: BorderRadius.circular(13)),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const Icon(Icons.error_outline_rounded, color: Color(0xFFBE123C), size: 18),
                    const SizedBox(width: 8),
                    Expanded(child: Text(error!, style: const TextStyle(color: Color(0xFF9F1239), fontSize: 12, height: 1.4))),
                  ]),
                ),
              ],
            ]),
          ),
          if (current != null) ...[
            const SizedBox(height: 14),
            _billCard(current),
          ],
        ],
      ),
    );
  }

  IconData _billerIcon() => switch (product.type) {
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

  Widget _billCard(JsonMap data) {
    final total = jsonInt(data['totalAmount']);
    final admin = jsonInt(data['adminFee']);
    final markup = jsonInt(data['markupAmount']);
    final bill = jsonInt(data['billAmount']);
    final period = jsonString(data['period']);
    final customerNo = jsonString(data['customerNo'], customer.text.trim());
    final tariff = jsonString(data['tariff']);
    final power = jsonString(data['power']);
    final meterNo = jsonString(data['meterNo']);
    final description = jsonString(data['description']);
    final providerRef = jsonString(data['providerRef']);

    // Rincian terstruktur dari provider (periode, nilai tagihan, denda, …).
    final details = <(String, String)>[];
    final rawDetails = data['details'];
    if (rawDetails is List) {
      for (final item in rawDetails) {
        if (item is Map) {
          final label = jsonString(item['label']);
          final value = jsonString(item['value']);
          if (label.isNotEmpty && value.isNotEmpty) details.add((label, value));
        }
      }
    }

    return AppCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(width: 36, height: 36, decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(11)), child: const Icon(Icons.check_circle_rounded, color: Color(0xFF047857), size: 20)),
          const SizedBox(width: 10),
          const Expanded(child: Text('Tagihan ditemukan', style: TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF065F46), fontSize: 15))),
          if (period.isNotEmpty && period != '-')
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
              decoration: BoxDecoration(color: const Color(0xFFD1FAE5), borderRadius: BorderRadius.circular(99)),
              child: Text(period, style: const TextStyle(color: Color(0xFF047857), fontSize: 10, fontWeight: FontWeight.w800)),
            ),
        ]),
        const SizedBox(height: 16),
        const Text('DATA PELANGGAN', style: TextStyle(color: inkMuted, fontSize: 9.5, fontWeight: FontWeight.w900, letterSpacing: .8)),
        const SizedBox(height: 8),
        Text(jsonString(data['customerName'], 'Pelanggan'), style: const TextStyle(fontWeight: FontWeight.w900, color: brandNavy, fontSize: 17)),
        const SizedBox(height: 6),
        _row('Nomor pelanggan', customerNo, copyable: true),
        _row('Biller', product.name),
        if (period.isNotEmpty && period != '-') _row('Periode tagihan', period),
        if (tariff.isNotEmpty) _row('Tarif', tariff),
        if (power.isNotEmpty) _row('Daya', power),
        if (meterNo.isNotEmpty) _row('Nomor meter', meterNo),
        if (description.isNotEmpty) _row('Keterangan', description),
        if (providerRef.isNotEmpty) _row('Nomor referensi', providerRef, copyable: true),
        if (details.isNotEmpty) ...[
          const Divider(height: 26),
          const Text('RINCIAN TAGIHAN', style: TextStyle(color: inkMuted, fontSize: 9.5, fontWeight: FontWeight.w900, letterSpacing: .8)),
          const SizedBox(height: 8),
          ...details.map((entry) => _row(entry.$1, entry.$2)),
        ],
        const Divider(height: 26),
        const Text('RINGKASAN PEMBAYARAN', style: TextStyle(color: inkMuted, fontSize: 9.5, fontWeight: FontWeight.w900, letterSpacing: .8)),
        const SizedBox(height: 8),
        _row('Tagihan pokok', formatIDR(bill)),
        if (admin > 0) _row('Biaya admin', formatIDR(admin)),
        if (markup > 0) _row('Biaya layanan', formatIDR(markup)),
        const SizedBox(height: 8),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(14)),
          child: Row(children: [
            const Text('Total bayar', style: TextStyle(fontWeight: FontWeight.w800, color: brandNavy, fontSize: 13)),
            const Spacer(),
            Text(formatIDR(total), style: const TextStyle(fontWeight: FontWeight.w900, color: brandBlue, fontSize: 20)),
          ]),
        ),
        const SizedBox(height: 14),
        PrimaryButton(label: 'Bayar Sekarang', icon: Icons.lock_outline_rounded, onPressed: () => _pay()),
        const SizedBox(height: 8),
        Center(
          child: Text(
            'Saldo Wargipay dipotong setelah PIN dikonfirmasi · tagihan tidak dapat dibatalkan',
            textAlign: TextAlign.center,
            style: const TextStyle(color: inkMuted, fontSize: 10),
          ),
        ),
        const SizedBox(height: 4),
        Center(
          child: TextButton(
            onPressed: checking ? null : _inquire,
            child: const Text('Cek ulang tagihan', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
          ),
        ),
      ]),
    );
  }

  Widget _row(String label, String value, {bool copyable = false}) {
    final copyButton = copyable && value.isNotEmpty
        ? InkWell(
            onTap: () {
              Clipboard.setData(ClipboardData(text: value));
              ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Disalin ke papan klip.')));
            },
            borderRadius: BorderRadius.circular(8),
            child: const Padding(padding: EdgeInsets.all(3), child: Icon(Icons.copy_rounded, size: 14, color: inkMuted)),
          )
        : null;
    final labelWidget = Text(label, style: const TextStyle(color: inkMuted, fontSize: 12));
    final valueStyle = TextStyle(
      color: brandNavy,
      fontWeight: copyable ? FontWeight.w800 : FontWeight.w700,
      fontSize: 12,
      height: 1.4,
    );

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      // Nilai panjang dipindah ke baris sendiri agar tidak berdesakan.
      child: value.length > 32
          ? Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [labelWidget, if (copyButton != null) copyButton]),
              const SizedBox(height: 3),
              Text(value, style: valueStyle),
            ])
          : Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: labelWidget),
              const SizedBox(width: 10),
              Flexible(child: Text(value, textAlign: TextAlign.right, style: valueStyle)),
              if (copyButton != null) ...[const SizedBox(width: 4), copyButton],
            ]),
    );
  }
}
