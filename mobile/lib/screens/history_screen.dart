import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/notify.dart';
import '../widgets/ui.dart';
import 'history_detail_screen.dart';

class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});
  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> with AutomaticKeepAliveClientMixin {
  static const _filters = ["ALL", "AWAITING_PAYMENT", "PENDING", "SUCCESS", "FAILED", "EXPIRED"];

  final _scroll = ScrollController();
  final Map<String, String> _prevStatus = {};

  String filter = "ALL";
  List<Map> items = [];
  bool loading = true;
  bool loadingMore = false;
  bool hasMore = false;
  String? error;
  int page = 1;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    load();
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (!hasMore || loadingMore || loading) return;
    if (_scroll.position.pixels >= _scroll.position.maxScrollExtent - 200) {
      load(next: true);
    }
  }

  Future<void> load({bool next = false}) async {
    if (next && (!hasMore || loadingMore)) return;
    setState(() {
      if (next) {
        loadingMore = true;
      } else {
        loading = true;
        page = 1;
      }
      error = null;
    });
    try {
      final data = await Api.instance
          .transactions(page: next ? page + 1 : 1, status: filter == "ALL" ? null : filter);
      if (!mounted) return;
      final rows = (data["items"] as List?)?.cast<Map>() ?? [];
      final totalPages = (data["totalPages"] as num?)?.toInt() ?? 1;
      final current = (data["page"] as num?)?.toInt() ?? 1;
      setState(() {
        page = current;
        items = next ? [...items, ...rows] : rows;
        hasMore = current < totalPages;
        loading = false;
        loadingMore = false;
      });
      _notifyChanges(rows);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        loading = false;
        loadingMore = false;
        if (!next) error = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        loading = false;
        loadingMore = false;
        if (!next) error = "Gagal memuat riwayat.";
      });
    }
  }

  /// Notifikasi lokal saat status transaksi berubah dari PENDING.
  void _notifyChanges(List<Map> rows) {
    for (final item in rows) {
      final ref = "${item["refId"]}";
      final status = "${item["status"]}";
      final prev = _prevStatus[ref];
      if (prev == "PENDING" && status != "PENDING") {
        Notify.show(
          title: status == "SUCCESS" ? "Transaksi Berhasil" : "Transaksi ${statusLabel(status)}",
          body: "${item["productName"]} · ${item["customerNo"]}",
        );
      }
      _prevStatus[ref] = status;
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return Scaffold(
      appBar: AppBar(title: const Text("Riwayat Transaksi")),
      body: Column(children: [
        SizedBox(
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            children: _filters.map((f) {
              final active = filter == f;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text(f == "ALL" ? "Semua" : statusLabel(f),
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: active ? Colors.white : const Color(0xFF334155))),
                  selected: active,
                  selectedColor: const Color(0xFF1D4ED8),
                  backgroundColor: Colors.white,
                  onSelected: (_) {
                    if (filter == f) return;
                    setState(() {
                      filter = f;
                      items = [];
                    });
                    load();
                  },
                ),
              );
            }).toList(),
          ),
        ),
        Expanded(
          child: loading
              ? const Center(child: CircularProgressIndicator())
              : error != null
                  ? RefreshIndicator(
                      onRefresh: load,
                      child: ListView(children: [
                        const SizedBox(height: 100),
                        EmptyState(
                            icon: Icons.wifi_off,
                            title: error!,
                            subtitle: "Tarik ke bawah untuk mencoba lagi."),
                      ]),
                    )
                  : RefreshIndicator(
                      onRefresh: load,
                      child: items.isEmpty
                          ? ListView(children: const [
                              SizedBox(height: 120),
                              EmptyState(
                                  icon: Icons.receipt_long,
                                  title: "Belum ada transaksi",
                                  subtitle: "Transaksi akan tampil di sini."),
                            ])
                          : ListView.separated(
                              controller: _scroll,
                              padding: const EdgeInsets.fromLTRB(14, 4, 14, 24),
                              itemCount: items.length + (hasMore ? 1 : 0),
                              separatorBuilder: (_, __) => const SizedBox(height: 8),
                              itemBuilder: (context, i) {
                                if (i >= items.length) {
                                  return const Padding(
                                    padding: EdgeInsets.symmetric(vertical: 16),
                                    child: Center(child: CircularProgressIndicator()),
                                  );
                                }
                                final tx = items[i];
                                return _tile(tx);
                              },
                            ),
                    ),
        ),
      ]),
    );
  }

  Widget _tile(Map tx) {
    return InkWell(
      onTap: () async {
        await Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => TransactionDetailScreen(refId: "${tx["refId"]}")));
        if (mounted) load();
      },
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: Colors.grey.shade200)),
        child: Row(children: [
          OperatorLogo(operatorId: "${tx["operator"]}", size: 38),
          const SizedBox(width: 10),
          Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text("${tx["productName"]}",
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
            Text("${tx["customerNo"]} · ${formatDate("${tx["createdAt"]}")}",
                style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600)),
          ])),
          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(formatIDR(tx["sellPrice"]),
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
            const SizedBox(height: 3),
            StatusChip(status: "${tx["status"]}"),
          ]),
        ]),
      ),
    );
  }
}
