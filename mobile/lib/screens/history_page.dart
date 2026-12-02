import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';
import 'transaction_detail_page.dart';

class HistoryPage extends StatefulWidget {
  const HistoryPage({super.key});

  @override
  State<HistoryPage> createState() => _HistoryPageState();
}

class _HistoryPageState extends State<HistoryPage> {
  static const filters = ['ALL', 'PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'EXPIRED'];
  String filter = 'ALL';
  String search = '';
  List<TransactionModel> items = const [];
  bool loading = true;
  String? error;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final data = await Api.instance.transactions(status: filter, search: search);
      final rows = data['items'] is List ? (data['items'] as List).map((item) => TransactionModel.fromJson(Map<String, dynamic>.from(item as Map))).toList() : <TransactionModel>[];
      if (mounted) setState(() => items = rows);
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Riwayat belum dapat dimuat.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Riwayat transaksi')),
        body: Column(children: [
          Padding(padding: const EdgeInsets.fromLTRB(18, 4, 18, 10), child: TextField(onChanged: (value) { search = value; load(); }, decoration: const InputDecoration(hintText: 'Cari produk atau nomor tujuan', prefixIcon: Icon(Icons.search_rounded)))),
          SizedBox(height: 45, child: ListView.separated(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 18), itemCount: filters.length, separatorBuilder: (_, __) => const SizedBox(width: 7), itemBuilder: (_, index) { final value = filters[index]; return ChoiceChip(label: Text(value == 'ALL' ? 'Semua' : statusLabel(value)), selected: filter == value, onSelected: (_) { setState(() => filter = value); load(); }); })),
          const SizedBox(height: 4),
          Expanded(child: RefreshIndicator(onRefresh: load, child: loading ? const Center(child: CircularProgressIndicator()) : error != null ? ListView(padding: const EdgeInsets.all(18), children: [EmptyState(title: error!, subtitle: 'Coba lagi.', onRetry: load)]) : items.isEmpty ? ListView(padding: const EdgeInsets.all(18), children: const [EmptyState(icon: Icons.receipt_long_outlined, title: 'Belum ada transaksi', subtitle: 'Transaksi yang kamu lakukan akan muncul di sini.')]) : ListView.separated(padding: const EdgeInsets.fromLTRB(18, 7, 18, 30), itemCount: items.length, separatorBuilder: (_, __) => const SizedBox(height: 9), itemBuilder: (context, index) => _tile(context, items[index])))),
        ]),
      );

  Widget _tile(BuildContext context, TransactionModel transaction) => InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => TransactionDetailPage(transaction: transaction))),
        borderRadius: BorderRadius.circular(18),
        child: AppCard(padding: const EdgeInsets.all(14), child: Row(children: [Container(width: 43, height: 43, decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(14)), child: const Icon(Icons.receipt_long_rounded, color: brandBlue)), const SizedBox(width: 11), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(transaction.productName, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy)), const SizedBox(height: 4), Text('${transaction.customerNo} · ${formatDate(transaction.createdAt)}', style: const TextStyle(color: inkMuted, fontSize: 11))])), Column(crossAxisAlignment: CrossAxisAlignment.end, children: [Text(formatIDR(transaction.sellPrice), style: const TextStyle(color: brandBlue, fontWeight: FontWeight.w900)), const SizedBox(height: 5), StatusPill(transaction.status)])])),
      );
}
