import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'checkout_sheet.dart';
import 'transaction_detail_page.dart';

class BillingPage extends StatefulWidget {
  final CategoryModel category;
  const BillingPage({super.key, required this.category});

  @override
  State<BillingPage> createState() => _BillingPageState();
}

class _BillingPageState extends State<BillingPage> {
  List<ProductModel> billers = const [];
  ProductModel? selected;
  final customer = TextEditingController();
  JsonMap? inquiry;
  bool loading = true;
  bool checking = false;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    customer.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final rows = await Api.instance.products(category: widget.category.slug);
      if (mounted) setState(() {
        billers = rows;
        loading = false;
      });
    } on ApiException catch (exception) {
      if (mounted) setState(() {
        loading = false;
        error = exception.message;
      });
    } catch (_) {
      if (mounted) setState(() {
        loading = false;
        error = 'Daftar biller belum dapat dimuat.';
      });
    }
  }

  Future<void> _inquire() async {
    if (selected == null || customer.text.trim().length < 6) {
      setState(() => error = 'Pilih biller dan isi nomor pelanggan.');
      return;
    }
    setState(() {
      checking = true;
      error = null;
      inquiry = null;
    });
    try {
      final result = await Api.instance.inquiryPostpaid(customerNo: customer.text.trim(), productId: selected!.id);
      if (mounted) setState(() => inquiry = result);
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Inquiry tagihan gagal.');
    } finally {
      if (mounted) setState(() => checking = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Bayar tagihan')),
        body: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(18, 4, 18, 30),
            children: [
              const Text('Cek dulu, bayar kemudian', style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900, color: brandNavy)),
              const SizedBox(height: 7),
              const Text('Nominal final akan tampil setelah tagihan berhasil ditemukan.', style: TextStyle(color: inkMuted, height: 1.4)),
              const SizedBox(height: 20),
              if (loading)
                const Center(child: Padding(padding: EdgeInsets.all(30), child: CircularProgressIndicator()))
              else if (error != null && billers.isEmpty)
                EmptyState(title: error!, subtitle: 'Periksa koneksi lalu coba lagi.', onRetry: _load)
              else if (billers.isEmpty)
                const EmptyState(icon: Icons.receipt_long_outlined, title: 'Layanan tagihan belum tersedia', subtitle: 'Belum ada biller aktif saat ini.')
              else ...[
                const SectionTitle('Pilih biller'),
                const SizedBox(height: 10),
                ...billers.map((product) => Padding(padding: const EdgeInsets.only(bottom: 9), child: _billerTile(product))),
                if (selected != null) ...[
                  const SizedBox(height: 14),
                  AppCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(selected!.name, style: const TextStyle(fontWeight: FontWeight.w900, color: brandNavy)),
                    const SizedBox(height: 5),
                    const Text('Masukkan nomor pelanggan untuk melihat tagihan.', style: TextStyle(color: inkMuted, fontSize: 12)),
                    const SizedBox(height: 14),
                    Row(children: [
                      Expanded(child: TextField(controller: customer, keyboardType: TextInputType.text, onChanged: (_) => setState(() { inquiry = null; error = null; }), decoration: const InputDecoration(labelText: 'Nomor pelanggan', prefixIcon: Icon(Icons.numbers_rounded)))),
                      const SizedBox(width: 9),
                      SizedBox(height: 52, child: FilledButton(onPressed: checking ? null : _inquire, child: checking ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Text('Cek'))),
                    ]),
                    if (error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(error!, style: const TextStyle(color: Color(0xFFBE123C), fontSize: 12))),
                    if (inquiry != null) _inquiryCard(),
                  ])),
                ],
              ],
            ],
          ),
        ),
      );

  Widget _billerTile(ProductModel product) {
    final active = selected?.id == product.id;
    return InkWell(
      onTap: () => setState(() {
        selected = product;
        inquiry = null;
        error = null;
      }),
      borderRadius: BorderRadius.circular(18),
      child: AppCard(padding: const EdgeInsets.all(15), child: Row(children: [Container(width: 44, height: 44, decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(14)), child: const Icon(Icons.receipt_long_rounded, color: Color(0xFF047857))), const SizedBox(width: 11), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(product.name, style: const TextStyle(fontWeight: FontWeight.w800)), const SizedBox(height: 3), Text('Biaya admin ${formatIDR(product.adminFee)}', style: const TextStyle(color: inkMuted, fontSize: 11))])), Icon(active ? Icons.radio_button_checked : Icons.radio_button_off, color: active ? brandBlue : inkMuted)])),
    );
  }

  Widget _inquiryCard() {
    final total = jsonInt(inquiry?['totalAmount']);
    final token = jsonString(inquiry?['inquiryToken']);
    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(17)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Row(children: [Icon(Icons.check_circle_rounded, color: Color(0xFF047857), size: 18), SizedBox(width: 7), Text('Tagihan ditemukan', style: TextStyle(color: Color(0xFF047857), fontWeight: FontWeight.w900))]),
          const SizedBox(height: 9),
          Text(jsonString(inquiry?['customerName'], '-'), style: const TextStyle(fontWeight: FontWeight.w800)),
          Text(jsonString(inquiry?['period']), style: const TextStyle(color: inkMuted, fontSize: 12)),
          const Divider(height: 20),
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [const Text('Total bayar', style: TextStyle(fontWeight: FontWeight.w800)), Text(formatIDR(total), style: const TextStyle(color: brandBlue, fontWeight: FontWeight.w900, fontSize: 17))]),
          const SizedBox(height: 12),
          PrimaryButton(label: 'Lanjut ke pembayaran', icon: Icons.arrow_forward_rounded, onPressed: () async {
            final transaction = await showModalBottomSheet<TransactionModel>(context: context, isScrollControlled: true, backgroundColor: Colors.transparent, builder: (_) => CheckoutSheet(product: selected!, customerNo: customer.text.trim(), inquiryToken: token, customerName: jsonString(inquiry?['customerName']), priceOverride: total));
            if (transaction != null && mounted) {
              context.read<AppController>().refreshBalance();
              if (mounted) Navigator.of(context).push(MaterialPageRoute(builder: (_) => TransactionDetailPage(transaction: transaction)));
            }
          }),
        ]),
      ),
    );
  }
}
