import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'deposit_detail_page.dart';

class DepositPage extends StatefulWidget {
  const DepositPage({super.key});

  @override
  State<DepositPage> createState() => _DepositPageState();
}

class _DepositPageState extends State<DepositPage> {
  final amount = TextEditingController();
  List<DepositMethodModel> methods = const [];
  String selectedMethod = '';
  bool loading = true;
  bool submitting = false;
  String? error;

  static const presets = [20000, 50000, 100000, 200000, 500000, 1000000];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    amount.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final rows = await Api.instance.depositMethods();
      if (mounted) setState(() {
        methods = rows;
        selectedMethod = rows.any((item) => item.id == selectedMethod) ? selectedMethod : (rows.isEmpty ? '' : rows.first.id);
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
        error = 'Metode deposit belum dapat dimuat.';
      });
    }
  }

  int get amountValue => parseRupiah(amount.text);

  Future<void> _submit() async {
    if (amountValue < 10000 || amountValue > 10000000) {
      setState(() => error = 'Nominal deposit harus Rp10.000 sampai Rp10.000.000.');
      return;
    }
    if (selectedMethod.isEmpty) {
      setState(() => error = 'Pilih metode pembayaran.');
      return;
    }
    setState(() {
      submitting = true;
      error = null;
    });
    try {
      final deposit = await Api.instance.createDeposit(amountValue, selectedMethod);
      if (mounted) Navigator.of(context).push(MaterialPageRoute(builder: (_) => DepositDetailPage(refId: deposit.refId)));
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Tagihan deposit gagal dibuat.');
    } finally {
      if (mounted) setState(() => submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Isi saldo')),
        body: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(18, 4, 18, 30),
            children: [
              const Text('Tambah saldo dengan mudah', style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900, color: brandNavy)),
              const SizedBox(height: 7),
              const Text('Pilih nominal dan metode pembayaran yang tersedia.', style: TextStyle(color: inkMuted, height: 1.4)),
              const SizedBox(height: 20),
              AppCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Nominal deposit', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                const SizedBox(height: 5),
                const Text('Minimal Rp10.000 · maksimal Rp10.000.000', style: TextStyle(color: inkMuted, fontSize: 12)),
                const SizedBox(height: 14),
                TextField(controller: amount, keyboardType: TextInputType.number, inputFormatters: [FilteringTextInputFormatter.digitsOnly], onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'Nominal', prefixText: 'Rp ', prefixIcon: Icon(Icons.payments_outlined))),
                const SizedBox(height: 12),
                Wrap(spacing: 7, runSpacing: 7, children: presets.map((value) => ChoiceChip(label: Text(formatIDR(value)), selected: amountValue == value, onSelected: (_) { amount.text = '$value'; setState(() {}); })).toList()),
              ])),
              const SizedBox(height: 14),
              if (loading)
                const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator()))
              else
                AppCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('Metode pembayaran', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                  const SizedBox(height: 5),
                  const Text('Metode yang tampil sudah siap dipakai.', style: TextStyle(color: inkMuted, fontSize: 12)),
                  const SizedBox(height: 13),
                  if (methods.isEmpty) const Text('Belum ada metode pembayaran aktif.', style: TextStyle(color: Color(0xFFBE123C), fontSize: 12)) else ...methods.map(_methodTile),
                ])),
              if (error != null) ...[
                const SizedBox(height: 12),
                Text(error!, style: const TextStyle(color: Color(0xFFBE123C), fontSize: 12)),
              ],
              const SizedBox(height: 18),
              PrimaryButton(label: 'Buat tagihan deposit', icon: Icons.arrow_forward_rounded, onPressed: methods.isEmpty ? null : _submit, loading: submitting),
              const SizedBox(height: 10),
              const Center(child: Text('Saldo masuk setelah pembayaran terverifikasi.', style: TextStyle(color: inkMuted, fontSize: 11))),
            ],
          ),
        ),
      );

  Widget _methodTile(DepositMethodModel method) {
    final active = selectedMethod == method.id;
    final manual = method.group == 'MANUAL';
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: InkWell(
        onTap: () => setState(() {
          selectedMethod = method.id;
          error = null;
        }),
        borderRadius: BorderRadius.circular(16),
        child: Container(padding: const EdgeInsets.all(13), decoration: BoxDecoration(color: active ? const Color(0xFFEFF6FF) : Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: active ? brandBlue : const Color(0xFFE2E8F0), width: active ? 1.5 : 1)), child: Row(children: [Icon(manual ? Icons.account_balance_outlined : Icons.qr_code_2_rounded, color: active ? brandBlue : inkMuted), const SizedBox(width: 11), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(method.label, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)), if (method.note.isNotEmpty) Text(method.note, style: const TextStyle(color: inkMuted, fontSize: 11))])), Icon(active ? Icons.check_circle_rounded : Icons.radio_button_off, color: active ? brandBlue : inkMuted)])),
      ),
    );
  }
}
