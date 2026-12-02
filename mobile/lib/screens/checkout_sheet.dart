import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:uuid/uuid.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';

class CheckoutSheet extends StatefulWidget {
  final ProductModel product;
  final String customerNo;
  final String? inquiryToken;
  final String? customerName;
  final int? priceOverride;

  const CheckoutSheet({super.key, required this.product, required this.customerNo, this.inquiryToken, this.customerName, this.priceOverride});

  @override
  State<CheckoutSheet> createState() => _CheckoutSheetState();
}

class _CheckoutSheetState extends State<CheckoutSheet> {
  final pin = TextEditingController();
  final zone = TextEditingController();
  final idempotencyKey = const Uuid().v4();
  bool obscure = true;
  bool loading = false;
  bool qris = false;
  String? error;

  int get amount => widget.priceOverride ?? widget.product.price;

  @override
  void dispose() {
    pin.dispose();
    zone.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    final app = context.read<AppController>();
    if (!RegExp(r'^\d{6}$').hasMatch(pin.text)) {
      setState(() => error = 'PIN transaksi harus 6 digit.');
      return;
    }
    if (widget.product.requiresZone && zone.text.trim().isEmpty) {
      setState(() => error = 'Zone ID wajib diisi untuk produk ini.');
      return;
    }
    if (!qris && app.balance < amount) {
      setState(() => error = 'Saldo tidak cukup. Pilih QRIS atau isi saldo terlebih dahulu.');
      return;
    }
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final transaction = await Api.instance.purchase(
        productId: widget.product.id,
        customerNo: widget.customerNo,
        pin: pin.text,
        zoneId: zone.text.trim().isEmpty ? null : zone.text.trim(),
        inquiryToken: widget.inquiryToken,
        idempotencyKey: idempotencyKey,
        qris: qris,
      );
      if (mounted) Navigator.of(context).pop(transaction);
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Transaksi belum dapat dipastikan. Cek riwayat sebelum mencoba ulang.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    return SafeArea(
      child: Container(
        padding: EdgeInsets.fromLTRB(20, 12, 20, MediaQuery.of(context).viewInsets.bottom + 20),
        decoration: const BoxDecoration(color: appBackground, borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
        child: SingleChildScrollView(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Center(child: Container(width: 42, height: 4, decoration: BoxDecoration(color: const Color(0xFFCBD5E1), borderRadius: BorderRadius.circular(99)))),
          const SizedBox(height: 20),
          const Text('Konfirmasi pembelian', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: brandNavy)),
          const SizedBox(height: 5),
          const Text('Periksa detail sebelum memasukkan PIN.', style: TextStyle(color: inkMuted, fontSize: 13)),
          const SizedBox(height: 18),
           AppCard(child: Column(children: [
            _line('Produk', widget.product.name),
             _line('Tujuan', widget.customerNo),
             if (widget.customerName != null) _line('Nama pelanggan', widget.customerName!),
             if (widget.product.requiresZone) _line('Zone ID', zone.text.trim().isEmpty ? 'Wajib diisi' : zone.text.trim()),
            const Divider(height: 24),
            _line('Total bayar', formatIDR(amount), strong: true),
          ])),
           const SizedBox(height: 15),
           if (widget.product.requiresZone) ...[
             TextField(controller: zone, keyboardType: TextInputType.number, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'Zone ID', hintText: 'Contoh: 2145', prefixIcon: Icon(Icons.location_on_outlined))),
             const SizedBox(height: 14),
           ],
           const Text('Metode pembayaran', style: TextStyle(fontWeight: FontWeight.w800)),
          const SizedBox(height: 8),
          Row(children: [
            Expanded(child: _method('Saldo', Icons.account_balance_wallet_outlined, !qris, () => setState(() => qris = false), app.balance >= amount ? formatIDR(app.balance) : 'Saldo kurang')),
            if (app.qrisEnabled) ...[
              const SizedBox(width: 9),
              Expanded(child: _method('QRIS', Icons.qr_code_2_rounded, qris, () => setState(() => qris = true), 'Bayar langsung')),
            ],
          ]),
          const SizedBox(height: 15),
          TextField(controller: pin, keyboardType: TextInputType.number, maxLength: 6, obscureText: obscure, decoration: InputDecoration(labelText: 'PIN transaksi', counterText: '', prefixIcon: const Icon(Icons.password_outlined), suffixIcon: IconButton(onPressed: () => setState(() => obscure = !obscure), icon: Icon(obscure ? Icons.visibility_off_outlined : Icons.visibility_outlined)))),
          if (error != null) ...[
            const SizedBox(height: 10),
            Text(error!, style: const TextStyle(color: Color(0xFFBE123C), fontSize: 12)),
          ],
          const SizedBox(height: 16),
          PrimaryButton(label: qris ? 'Buat pembayaran QRIS' : 'Bayar sekarang', onPressed: submit, loading: loading),
          const SizedBox(height: 9),
          const Center(child: Text('Transaksi aman dengan verifikasi PIN 6 digit.', style: TextStyle(color: inkMuted, fontSize: 11))),
        ])),
      ),
    );
  }

  Widget _line(String label, String value, {bool strong = false}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 12))), const SizedBox(width: 12), Flexible(child: Text(value, textAlign: TextAlign.right, style: TextStyle(fontWeight: strong ? FontWeight.w900 : FontWeight.w700, color: strong ? brandBlue : brandNavy, fontSize: strong ? 16 : 12)))],
        ),
      );

  Widget _method(String label, IconData icon, bool active, VoidCallback onTap, String note) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: active ? const Color(0xFFEFF6FF) : Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: active ? brandBlue : const Color(0xFFE2E8F0), width: active ? 1.5 : 1)), child: Row(children: [Icon(icon, color: active ? brandBlue : inkMuted, size: 20), const SizedBox(width: 8), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(label, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)), Text(note, style: const TextStyle(color: inkMuted, fontSize: 10))])), if (active) const Icon(Icons.check_circle_rounded, color: brandBlue, size: 18)])),
      );
}
