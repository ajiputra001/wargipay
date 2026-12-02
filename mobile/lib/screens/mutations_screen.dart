import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/store.dart';
import '../widgets/ui.dart';

class MutationsScreen extends StatefulWidget {
  const MutationsScreen({super.key});
  @override
  State<MutationsScreen> createState() => _MutationsScreenState();
}

class _MutationsScreenState extends State<MutationsScreen> with AutomaticKeepAliveClientMixin {
  static const _creditTypes = {"DEPOSIT", "REFUND", "ADMIN_ADJUSTMENT"};

  final _scroll = ScrollController();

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
    if (_scroll.position.pixels >= _scroll.position.maxScrollExtent - 160) {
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
      final data = await Api.instance.mutations(page: next ? page + 1 : 1);
      final rows = (data["items"] as List?)?.cast<Map>() ?? [];
      final current = (data["page"] as num?)?.toInt() ?? 1;
      final totalPages = (data["totalPages"] as num?)?.toInt() ?? 1;

      if (!next) {
        try {
          final wallet = await Api.instance.wallet();
          if (mounted) {
            context.read<AppStore>().balance = (wallet["balance"] as num?)?.toInt();
          }
        } catch (_) {
          // saldo hanya pelengkap tampilan; daftar mutasi tetap ditampilkan.
        }
      }
      if (!mounted) return;
      setState(() {
        page = current;
        items = next ? [...items, ...rows] : rows;
        hasMore = current < totalPages;
        loading = false;
        loadingMore = false;
      });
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
        if (!next) error = "Gagal memuat mutasi saldo.";
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final balance = context.watch<AppStore>().balance ?? 0;

    return Scaffold(
      appBar: AppBar(title: const Text("Mutasi Saldo")),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: load,
              child: ListView(
                controller: _scroll,
                padding: const EdgeInsets.all(14),
                children: [
                  SectionCard(
                    child: Row(children: [
                      const Icon(Icons.account_balance_wallet, color: Color(0xFF1D4ED8)),
                      const SizedBox(width: 10),
                      const Text("Saldo saat ini", style: TextStyle(fontSize: 11, color: Colors.grey)),
                      const Spacer(),
                      Text(formatIDR(balance),
                          style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w900,
                              color: Color(0xFF1D4ED8))),
                    ]),
                  ),
                  const SizedBox(height: 12),
                  if (error != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: SectionCard(
                        child: Row(children: [
                          Expanded(
                              child: Text(error!,
                                  style: const TextStyle(fontSize: 11, color: Color(0xFFB91C1C)))),
                          TextButton(onPressed: load, child: const Text("Coba lagi")),
                        ]),
                      ),
                    ),
                  if (items.isEmpty && error == null)
                    const EmptyState(
                        icon: Icons.swap_vert,
                        title: "Belum ada mutasi",
                        subtitle: "Riwayat masuk/keluar saldo tampil di sini."),
                  ...items.map(_tile),
                  if (loadingMore)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 16),
                      child: Center(child: CircularProgressIndicator()),
                    )
                  else if (hasMore)
                    TextButton(onPressed: () => load(next: true), child: const Text("Muat lebih banyak")),
                ],
              ),
            ),
    );
  }

  Widget _tile(Map m) {
    final type = "${m["type"]}";
    final isCredit = _creditTypes.contains(type);
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: Colors.grey.shade200)),
        child: Row(children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
                color: isCredit ? const Color(0xFFD1FAE5) : const Color(0xFFFEE2E2),
                borderRadius: BorderRadius.circular(10)),
            child: Icon(isCredit ? Icons.arrow_downward : Icons.arrow_upward,
                size: 17, color: isCredit ? const Color(0xFF059669) : const Color(0xFFDC2626)),
          ),
          const SizedBox(width: 10),
          Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text("${m["description"]}",
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
            Text(
                "${formatDate("${m["createdAt"]}")} · sisa ${formatIDR(m["balanceAfter"] ?? 0)}",
                style: TextStyle(fontSize: 9, color: Colors.grey.shade600)),
          ])),
          Text("${isCredit ? "+" : "-"}${formatIDR(m["amount"])}",
              style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w900,
                  color: isCredit ? const Color(0xFF059669) : const Color(0xFFDC2626))),
        ]),
      ),
    );
  }
}
