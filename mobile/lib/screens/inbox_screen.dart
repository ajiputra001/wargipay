import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/store.dart';
import '../widgets/ui.dart';
import 'deposit_screen.dart';
import 'history_screen.dart';
import 'mutations_screen.dart';

const _weekdays = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const _months = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

String _todayLabel() {
  final now = DateTime.now();
  return "${_weekdays[now.weekday - 1]}, ${now.day} ${_months[now.month - 1]} ${now.year}";
}

/// Tab Informasi: pengumuman/broadcast admin + pintasan bantuan.
class InboxScreen extends StatefulWidget {
  final bool embedded;
  const InboxScreen({super.key, this.embedded = false});

  @override
  State<InboxScreen> createState() => _InboxScreenState();
}

class _InboxScreenState extends State<InboxScreen> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final store = context.read<AppStore>();
      store.loadBroadcasts(notify: false);
      store.markBroadcastsRead();
    });
  }

  Future<void> _openUrl(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  Future<void> _openCs() async {
    final store = context.read<AppStore>();
    final number = "${store.config?["csWhatsapp"] ?? ""}".replaceAll(RegExp(r"\D"), "");
    if (number.isEmpty) return;
    await _openUrl("https://wa.me/$number");
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final store = context.watch<AppStore>();
    final items = store.broadcasts;

    final body = RefreshIndicator(
      onRefresh: () async {
        await store.loadBroadcasts(notify: false);
        if (mounted) await store.markBroadcastsRead();
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.zero,
        children: [
          _header(items.length),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 14, 14, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _shortcuts(),
                const SizedBox(height: 18),
                Row(children: [
                  const Icon(Icons.newspaper, size: 16, color: Color(0xFF1565C0)),
                  const SizedBox(width: 6),
                  const Text("Berita & Pengumuman",
                      style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                  const Spacer(),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                    decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(99),
                        border: Border.all(color: const Color(0xFFE2E8F0))),
                    child: Text("${items.length} info",
                        style: const TextStyle(fontSize: 9, fontWeight: FontWeight.w800)),
                  ),
                ]),
                const SizedBox(height: 10),
                if (items.isEmpty)
                  const EmptyState(
                      icon: Icons.mark_email_unread_outlined,
                      title: "Belum ada pengumuman",
                      subtitle: "Info dan promo dari admin akan tampil di sini.")
                else
                  ...items.map(_card),
              ],
            ),
          ),
        ],
      ),
    );

    if (widget.embedded) return body;
    return Scaffold(appBar: AppBar(title: const Text("Informasi")), body: body);
  }

  Widget _header(int count) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF1E88E5), Color(0xFF1565C0), Color(0xFF0D47A1)],
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
        ),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(26)),
      ),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
      child: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(children: [
              Icon(Icons.campaign, color: Colors.white, size: 20),
              SizedBox(width: 8),
              Text("Informasi Terbaru",
                  style: TextStyle(
                      color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900)),
            ]),
            const SizedBox(height: 3),
            Text(_todayLabel(), style: const TextStyle(color: Colors.white70, fontSize: 10.5)),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
              decoration: BoxDecoration(
                  color: const Color(0xFFFFD54F), borderRadius: BorderRadius.circular(99)),
              child: const Text("WARGIPAY · INFO",
                  style: TextStyle(
                      fontSize: 8.5, fontWeight: FontWeight.w900, color: Color(0xFF5D4037))),
            ),
          ],
        ),
      ),
    );
  }

  Widget _shortcuts() {
    final actions = [
      ("Kontak Admin", Icons.support_agent, const Color(0xFF16A34A), _openCs),
      (
        "Isi Saldo",
        Icons.savings,
        const Color(0xFF0891B2),
        () => Navigator.of(context)
            .push(MaterialPageRoute(builder: (_) => const DepositScreen()))
      ),
      (
        "Mutasi",
        Icons.swap_vert,
        const Color(0xFF64748B),
        () => Navigator.of(context)
            .push(MaterialPageRoute(builder: (_) => const MutationsScreen()))
      ),
      (
        "Riwayat",
        Icons.receipt_long,
        const Color(0xFF2563EB),
        () => Navigator.of(context)
            .push(MaterialPageRoute(builder: (_) => const HistoryScreen()))
      ),
    ];

    return Row(
      children: actions.map((item) {
        return Expanded(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 3),
            child: InkWell(
              onTap: item.$4,
              borderRadius: BorderRadius.circular(14),
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Column(children: [
                  Container(
                    width: 38,
                    height: 38,
                    decoration: BoxDecoration(color: item.$3, shape: BoxShape.circle),
                    child: Icon(item.$2, color: Colors.white, size: 18),
                  ),
                  const SizedBox(height: 6),
                  Text(item.$1,
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 9, fontWeight: FontWeight.w800)),
                ]),
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _card(Map item) {
    final image = Api.instance.resolveUrl("${item["imageUrl"] ?? ""}");
    final link = "${item["linkUrl"] ?? ""}";

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (image.isNotEmpty)
            Image.network(image,
                height: 130,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => const SizedBox.shrink()),
          Padding(
            padding: const EdgeInsets.all(14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                      color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(99)),
                  child: const Text("INFO",
                      style: TextStyle(
                          fontSize: 8.5, fontWeight: FontWeight.w900, color: Color(0xFF1D4ED8))),
                ),
                const SizedBox(width: 8),
                Text(formatDate("${item["publishedAt"]}"),
                    style: TextStyle(fontSize: 9.5, color: Colors.grey.shade500)),
              ]),
              const SizedBox(height: 8),
              Text("${item["title"]}",
                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900)),
              const SizedBox(height: 4),
              Text("${item["body"]}",
                  style: const TextStyle(fontSize: 11.5, height: 1.55, color: Color(0xFF334155))),
              if (link.isNotEmpty) ...[
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    style: TextButton.styleFrom(
                      padding: EdgeInsets.zero,
                      minimumSize: const Size(0, 28),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    onPressed: () => _openUrl(link),
                    icon: const Icon(Icons.open_in_new, size: 14),
                    label: const Text("Buka tautan",
                        style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700)),
                  ),
                ),
              ],
            ]),
          ),
        ]),
      ),
    );
  }
}
