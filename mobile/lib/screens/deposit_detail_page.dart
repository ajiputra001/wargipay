import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';

class DepositDetailPage extends StatefulWidget {
  final String refId;
  const DepositDetailPage({super.key, required this.refId});

  @override
  State<DepositDetailPage> createState() => _DepositDetailPageState();
}

class _DepositDetailPageState extends State<DepositDetailPage> {
  DepositModel? deposit;
  bool loading = true;
  bool syncing = false;
  Timer? timer;

  @override
  void initState() {
    super.initState();
    load();
    timer = Timer.periodic(const Duration(seconds: 15), (_) => load(silent: true));
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  Future<void> load({bool silent = false}) async {
    if (!silent) setState(() => loading = true);
    try {
      final value = await Api.instance.deposit(widget.refId);
      if (mounted) setState(() => deposit = value);
    } catch (_) {} finally {
      if (mounted && !silent) setState(() => loading = false);
    }
  }

  Future<void> sync() async {
    setState(() => syncing = true);
    try {
      final value = await Api.instance.syncDeposit(widget.refId);
      if (mounted) setState(() => deposit = value);
    } on ApiException catch (exception) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(exception.message)));
    } finally {
      if (mounted) setState(() => syncing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final item = deposit;
    return Scaffold(
      appBar: AppBar(title: const Text('Detail deposit')),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : item == null
              ? const EmptyState(title: 'Deposit tidak ditemukan', subtitle: 'Kembali dan coba lagi.')
              : RefreshIndicator(onRefresh: () => load(), child: ListView(padding: const EdgeInsets.fromLTRB(18, 4, 18, 30), children: [
                  const Text('Selesaikan pembayaran', style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900, color: brandNavy)),
                  const SizedBox(height: 7),
                  const Text('Saldo akan masuk otomatis setelah gateway mengonfirmasi pembayaran.', style: TextStyle(color: inkMuted, height: 1.4)),
                  const SizedBox(height: 20),
                  AppCard(child: Column(children: [_row('Nominal', formatIDR(item.amount)), _row('Total bayar', formatIDR(item.totalAmount), strong: true), _row('Metode', item.method), _row('Status', statusLabel(item.status))])),
                  if (item.qrString.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    AppCard(child: Column(children: [const Text('Scan QRIS', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)), const SizedBox(height: 14), QrImageView(data: item.qrString, size: 220), const SizedBox(height: 10), Text('Berlaku sampai ${formatDate(item.expiresAt)}', style: const TextStyle(color: inkMuted, fontSize: 12))])),
                  ],
                  if (item.vaNumber.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    AppCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('Virtual Account', style: TextStyle(fontWeight: FontWeight.w900)), const SizedBox(height: 9), Row(children: [Expanded(child: Text(item.vaNumber, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: brandBlue))), IconButton(onPressed: () { Clipboard.setData(ClipboardData(text: item.vaNumber)); ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Nomor VA disalin.'))); }, icon: const Icon(Icons.copy_rounded))])])),
                  ],
                  if (item.instructions.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    AppCard(child: Text(item.instructions, style: const TextStyle(color: inkMuted, height: 1.5))),
                  ],
                  const SizedBox(height: 18),
                  PrimaryButton(label: syncing ? 'Mengecek status...' : 'Cek status pembayaran', icon: Icons.refresh_rounded, onPressed: sync, loading: syncing),
                  if (item.payUrl.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    OutlinedButton.icon(onPressed: () => launchUrl(Uri.parse(item.payUrl), mode: LaunchMode.externalApplication), icon: const Icon(Icons.open_in_new_rounded), label: const Text('Buka halaman pembayaran')),
                  ],
                ])),
    );
  }

  Widget _row(String label, String value, {bool strong = false}) => Padding(padding: const EdgeInsets.symmetric(vertical: 5), child: Row(children: [Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 12))), Text(value, style: TextStyle(fontWeight: strong ? FontWeight.w900 : FontWeight.w700, color: strong ? brandBlue : brandNavy, fontSize: strong ? 16 : 12))]));
}
