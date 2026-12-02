import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';

class TransactionDetailPage extends StatefulWidget {
  final String? refId;
  final TransactionModel? transaction;
  const TransactionDetailPage({super.key, this.refId, this.transaction});

  @override
  State<TransactionDetailPage> createState() => _TransactionDetailPageState();
}

class _TransactionDetailPageState extends State<TransactionDetailPage> {
  TransactionModel? transaction;
  bool loading = true;
  bool actionLoading = false;

  @override
  void initState() {
    super.initState();
    transaction = widget.transaction;
    if (transaction != null) {
      loading = false;
    } else if (widget.refId != null) {
      load();
    }
  }

  Future<void> load() async {
    try {
      final value = await Api.instance.transaction(widget.refId!);
      if (mounted) setState(() {
        transaction = value;
        loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> sync() async {
    final item = transaction;
    if (item == null) return;
    setState(() => actionLoading = true);
    try {
      final value = item.status == 'AWAITING_PAYMENT' ? await Api.instance.syncPayment(item.refId) : await Api.instance.transaction(item.refId);
      if (mounted) setState(() => transaction = value);
      if (mounted) context.read<AppController>().refreshBalance();
    } on ApiException catch (exception) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(exception.message)));
    } finally {
      if (mounted) setState(() => actionLoading = false);
    }
  }

  Future<void> cancelPayment() async {
    final item = transaction;
    if (item == null) return;
    setState(() => actionLoading = true);
    try {
      final value = await Api.instance.cancelPayment(item.refId);
      if (mounted) setState(() => transaction = value);
    } on ApiException catch (exception) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(exception.message)));
    } finally {
      if (mounted) setState(() => actionLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final item = transaction;
    return Scaffold(
      appBar: AppBar(title: const Text('Detail transaksi')),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : item == null
              ? const EmptyState(title: 'Transaksi tidak ditemukan', subtitle: 'Kembali dan coba lagi.')
              : RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.fromLTRB(18, 4, 18, 30), children: [
                  AppCard(child: Column(children: [
                    Container(width: 58, height: 58, decoration: BoxDecoration(color: statusColor(item.status).withOpacity(.10), shape: BoxShape.circle), child: Icon(item.status == 'SUCCESS' ? Icons.check_rounded : Icons.receipt_long_rounded, color: statusColor(item.status), size: 30)),
                    const SizedBox(height: 12),
                    Text(item.productName, textAlign: TextAlign.center, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: brandNavy)),
                    const SizedBox(height: 7),
                    StatusPill(item.status),
                    const SizedBox(height: 16),
                    _row('Total', formatIDR(item.sellPrice), strong: true),
                    _row('Tujuan', item.customerNo),
                    _row('Waktu', formatDate(item.createdAt)),
                    _row('Ref ID', item.refId),
                  ])),
                  if (item.status == 'AWAITING_PAYMENT' && item.qrString.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    AppCard(child: Column(children: [const Text('Selesaikan pembayaran QRIS', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)), const SizedBox(height: 12), QrImageView(data: item.qrString, size: 220), const SizedBox(height: 10), if (item.payUrl.isNotEmpty) OutlinedButton.icon(onPressed: () => launchUrl(Uri.parse(item.payUrl), mode: LaunchMode.externalApplication), icon: const Icon(Icons.open_in_new_rounded), label: const Text('Buka halaman pembayaran'))])),
                  ],
                  if (item.status == 'SUCCESS' && item.sn.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    AppCard(child: Row(children: [const Icon(Icons.key_rounded, color: Color(0xFF047857)), const SizedBox(width: 10), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('Serial number / token', style: TextStyle(fontWeight: FontWeight.w800)), const SizedBox(height: 5), SelectableText(item.sn, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: brandBlue))])), IconButton(onPressed: () { Clipboard.setData(ClipboardData(text: item.sn)); ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Serial number disalin.'))); }, icon: const Icon(Icons.copy_rounded))])),
                  ],
                  if (item.failureReason.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    AppCard(child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [const Icon(Icons.error_outline_rounded, color: Color(0xFFBE123C)), const SizedBox(width: 10), Expanded(child: Text(item.failureReason, style: const TextStyle(color: Color(0xFFBE123C), fontSize: 13, height: 1.4)))])),
                  ],
                  const SizedBox(height: 18),
                  PrimaryButton(label: actionLoading ? 'Mengecek status...' : 'Perbarui status', icon: Icons.refresh_rounded, onPressed: sync, loading: actionLoading),
                  if (item.status == 'AWAITING_PAYMENT') ...[
                    const SizedBox(height: 9),
                    OutlinedButton(onPressed: actionLoading ? null : cancelPayment, child: const Text('Batalkan pembayaran')),
                  ],
                ])),
    );
  }

  Widget _row(String label, String value, {bool strong = false}) => Padding(padding: const EdgeInsets.symmetric(vertical: 5), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 12))), const SizedBox(width: 10), Flexible(child: Text(value, textAlign: TextAlign.right, style: TextStyle(color: strong ? brandBlue : brandNavy, fontWeight: strong ? FontWeight.w900 : FontWeight.w700, fontSize: strong ? 18 : 12)))]));
}
