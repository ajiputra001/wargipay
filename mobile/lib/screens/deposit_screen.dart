import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../widgets/ui.dart';
import 'deposit_detail_screen.dart';

class DepositScreen extends StatefulWidget {
  const DepositScreen({super.key});
  @override
  State<DepositScreen> createState() => _DepositScreenState();
}

class _DepositScreenState extends State<DepositScreen> {
  static const _presets = [20000, 50000, 100000, 200000, 500000, 1000000];

  final amount = TextEditingController();

  List<Map> methods = [];
  String selectedMethod = "";
  bool loading = true;
  bool submitting = false;
  String? loadError;
  String? error;

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    amount.dispose();
    super.dispose();
  }

  Future<void> load() async {
    setState(() {
      loading = true;
      loadError = null;
    });
    try {
      final rows = await Api.instance.depositMethods();
      if (!mounted) return;
      setState(() {
        methods = rows;
        if (rows.isEmpty) {
          selectedMethod = "";
        } else if (!rows.any((m) => m["id"] == selectedMethod)) {
          selectedMethod = "${rows.first["id"]}";
        }
        loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        loading = false;
        loadError = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        loading = false;
        loadError = "Gagal memuat metode pembayaran.";
      });
    }
  }

  int get _value => parseRupiah(amount.text);

  String? get _validation {
    if (_value < 10000) return "Minimal deposit Rp10.000.";
    if (_value > 10000000) return "Maksimal deposit Rp10.000.000 per transaksi.";
    if (selectedMethod.isEmpty) return "Pilih metode pembayaran.";
    return null;
  }

  Future<void> submit() async {
    final problem = _validation;
    if (problem != null) {
      setState(() => error = problem);
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      submitting = true;
      error = null;
    });
    try {
      final deposit = await Api.instance.createDeposit(_value, selectedMethod);
      if (!mounted) return;
      Navigator.of(context).push(MaterialPageRoute(
          builder: (_) => DepositDetailScreen(refId: "${deposit["refId"]}")));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => error = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => error = "Gagal membuat tagihan deposit. Coba lagi.");
    } finally {
      if (mounted) setState(() => submitting = false);
    }
  }

  void _setAmount(int value) {
    amount.text = "$value";
    setState(() => error = null);
  }

  @override
  Widget build(BuildContext context) {
    final selected = methods.where((m) => m["id"] == selectedMethod).toList();
    final isManual = selected.isNotEmpty && "${selected.first["group"]}" == "MANUAL";
    final canSubmit = !submitting && methods.isNotEmpty;

    return Scaffold(
      appBar: AppBar(title: const Text("Isi Saldo")),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: load,
              child: ListView(
                padding: const EdgeInsets.all(14),
                children: [
                  if (loadError != null) ...[
                    SectionCard(
                      child: Row(children: [
                        Expanded(
                            child: Text(loadError!,
                                style: const TextStyle(fontSize: 11, color: Color(0xFFB91C1C)))),
                        TextButton(onPressed: load, child: const Text("Coba lagi")),
                      ]),
                    ),
                    const SizedBox(height: 12),
                  ],
                  SectionCard(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text("Nominal Deposit",
                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                      const SizedBox(height: 4),
                      Text("Minimal Rp10.000 · maksimal Rp10.000.000",
                          style: TextStyle(fontSize: 10, color: Colors.grey.shade600)),
                      const SizedBox(height: 12),
                      TextField(
                        controller: amount,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        style: const TextStyle(
                            fontSize: 22, fontWeight: FontWeight.w900, color: Color(0xFF1D4ED8)),
                        decoration: InputDecoration(
                          prefixText: "Rp ",
                          prefixStyle: const TextStyle(
                              fontSize: 20, fontWeight: FontWeight.w900, color: Color(0xFF1D4ED8)),
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                          contentPadding:
                              const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                        ),
                        onChanged: (_) => setState(() {}),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: _presets.map((v) {
                          return ChoiceChip(
                            label: Text(formatIDR(v),
                                style: const TextStyle(
                                    fontSize: 10.5, fontWeight: FontWeight.w700)),
                            selected: _value == v,
                            selectedColor: const Color(0xFFBFDBFE),
                            onSelected: (_) => _setAmount(v),
                          );
                        }).toList(),
                      ),
                    ]),
                  ),
                  const SizedBox(height: 14),
                  SectionCard(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text("Metode Pembayaran",
                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                      const SizedBox(height: 10),
                      if (methods.isEmpty)
                        const Text("Belum ada metode tersedia. Hubungi admin.",
                            style: TextStyle(fontSize: 11, color: Colors.red))
                      else
                        ...methods.map((m) {
                          final active = selectedMethod == m["id"];
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: InkWell(
                              onTap: () => setState(() {
                                selectedMethod = "${m["id"]}";
                                error = null;
                              }),
                              borderRadius: BorderRadius.circular(12),
                              child: Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: active ? const Color(0xFFEFF6FF) : Colors.white,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(
                                      color: active
                                          ? const Color(0xFF1D4ED8)
                                          : Colors.grey.shade300,
                                      width: active ? 1.6 : 1),
                                ),
                                child: Row(children: [
                                  Icon(
                                    "${m["group"]}" == "MANUAL"
                                        ? Icons.account_balance
                                        : Icons.qr_code_2,
                                    size: 22,
                                    color: active ? const Color(0xFF1D4ED8) : Colors.grey,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                      child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                        Text("${m["label"]}",
                                            style: const TextStyle(
                                                fontSize: 12, fontWeight: FontWeight.w800)),
                                        if ("${m["note"] ?? ""}".isNotEmpty)
                                          Text("${m["note"]}",
                                              style: TextStyle(
                                                  fontSize: 9.5, color: Colors.grey.shade600)),
                                      ])),
                                  Icon(
                                      active
                                          ? Icons.check_circle
                                          : Icons.radio_button_unchecked,
                                      size: 20,
                                      color: active ? const Color(0xFF1D4ED8) : Colors.grey),
                                ]),
                              ),
                            ),
                          );
                        }),
                    ]),
                  ),
                  if (isManual)
                    const Padding(
                      padding: EdgeInsets.only(top: 8, left: 4, right: 4),
                      child: Text(
                          "Transfer manual: nominal + kode unik akan diberikan setelah tagihan dibuat, lalu admin memvalidasi.",
                          style: TextStyle(fontSize: 10, color: Colors.grey)),
                    ),
                  if (error != null) ...[
                    const SizedBox(height: 10),
                    Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                            color: const Color(0xFFFEE2E2),
                            borderRadius: BorderRadius.circular(12)),
                        child: Text(error!,
                            style: const TextStyle(fontSize: 11, color: Color(0xFFB91C1C)))),
                  ],
                  const SizedBox(height: 14),
                  PrimaryButton(
                    label: "Buat Tagihan Deposit",
                    onTap: canSubmit ? submit : null,
                    loading: submitting,
                    icon: Icons.qr_code_2,
                  ),
                  const SizedBox(height: 8),
                  const Center(
                      child: Text(
                          "QRIS aktif 15 menit · jangan buat QRIS baru selama masih ada yang aktif.",
                          textAlign: TextAlign.center,
                          style: TextStyle(fontSize: 9, color: Colors.grey))),
                ],
              ),
            ),
    );
  }
}
