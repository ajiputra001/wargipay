import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/store.dart';
import '../widgets/banner_carousel.dart';
import '../widgets/update_banner.dart';
import 'deposit_screen.dart';
import 'history_detail_screen.dart';
import 'mutations_screen.dart';
import 'purchase_screen.dart';

const _weekdays = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const _months = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

String _todayLabel() {
  final now = DateTime.now();
  return "${_weekdays[now.weekday - 1]}, ${now.day} ${_months[now.month - 1]} ${now.year}";
}

class _Shortcut {
  final String label;
  final IconData icon;
  final Color color;
  final String? category;
  final String? operator;
  const _Shortcut(this.label, this.icon, this.color, {this.category, this.operator});
}



const _harian = [
  _Shortcut("Paket Data", Icons.wifi, Color(0xFF0EA5E9), category: "paket-data"),
  _Shortcut("Pulsa", Icons.smartphone, Color(0xFF2563EB), category: "pulsa"),
  _Shortcut("Masa Aktif", Icons.schedule, Color(0xFF4F46E5), category: "masa-aktif"),
  _Shortcut("Token PLN", Icons.bolt, Color(0xFFD97706), category: "pln"),
  _Shortcut("E-Wallet", Icons.account_balance_wallet, Color(0xFF7C3AED), category: "ewallet"),
  _Shortcut("Voucher Game", Icons.sports_esports, Color(0xFFDB2777), category: "game"),
  _Shortcut("Streaming", Icons.play_circle_fill, Color(0xFFE11D48), category: "streaming"),
  _Shortcut("Aplikasi", Icons.apps, Color(0xFFC026D3), category: "apps"),
  _Shortcut("Bayar Tagihan", Icons.receipt, Color(0xFF059669), category: "pascabayar"),
];

class HomeScreen extends StatefulWidget {
  final VoidCallback? onOpenHistory;
  final VoidCallback? onOpenInbox;
  const HomeScreen({super.key, this.onOpenHistory, this.onOpenInbox});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with AutomaticKeepAliveClientMixin {
  List<Map> pending = [];
  int totalTransactions = 0;
  bool loading = true;
  String version = "";
  String? error;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    load();
    PackageInfo.fromPlatform()
        .then((info) {
          if (mounted) setState(() => version = "v${info.version} (${info.buildNumber})");
        })
        .catchError((_) {});
  }

  Future<void> load() async {
    if (mounted) setState(() => error = null);
    final store = context.read<AppStore>();
    try {
      final results = await Future.wait([
        Api.instance.wallet(),
        Api.instance.transactions(status: "PENDING"),
        Api.instance.transactions(),
      ]);
      if (!mounted) return;
      setState(() {
        pending = (results[1]["items"] as List?)?.cast<Map>() ?? [];
        totalTransactions = (results[2]["total"] as num?)?.toInt() ?? 0;
        loading = false;
      });
      store.balance = (results[0]["balance"] as num?)?.toInt() ?? store.balance;
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        loading = false;
        error = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        loading = false;
        error = "Gagal memuat data. Tarik ke bawah untuk mencoba lagi.";
      });
    }
    store.loadConfig();
    store.loadBroadcasts();
  }

  String get _level {
    final role = "${context.read<AppStore>().user?["role"] ?? "MEMBER"}";
    switch (role) {
      case "VIP":
        return "PREMIUM";
      case "AGEN":
        return "AGEN";
      case "ADMIN":
      case "SUPERADMIN":
        return "ADMIN";
      default:
        return "MEMBER";
    }
  }

  Future<void> _openCs() async {
    final store = context.read<AppStore>();
    final number = "${store.config?["csWhatsapp"] ?? ""}".replaceAll(RegExp(r"\D"), "");
    if (number.isEmpty) return;
    final uri = Uri.tryParse("https://wa.me/$number");
    if (uri == null) return;
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  Future<void> _openBanner(Map banner) async {
    final link = "${banner["linkUrl"] ?? ""}".trim();
    if (link.isEmpty) {
      widget.onOpenInbox?.call();
      return;
    }
    final uri = Uri.tryParse(link);
    if (uri == null) return;
    try {
      final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!ok) widget.onOpenInbox?.call();
    } catch (_) {
      widget.onOpenInbox?.call();
    }
  }

  void _openShortcut(_Shortcut item) {
    switch (item.category) {
      case "deposit":
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => const DepositScreen()));
        return;
      case "mutasi":
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => const MutationsScreen()));
        return;
      case "bantuan":
        _openCs();
        return;
      default:
        Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => PurchaseScreen(
                  category: item.category ?? "pulsa",
                  initialProvider: item.operator,
                )));
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final store = context.watch<AppStore>();
    final balance = store.balance ?? 0;
    final infoText = store.broadcasts.isNotEmpty
        ? "${store.broadcasts.first["title"]}"
        : "Isi saldo & nikmati proses otomatis 24 jam.";

    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.zero,
        children: [
          _header(store, balance),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 14, 14, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _quickActions(),
                const SizedBox(height: 12),
                const UpdateBanner(),
                _infoStrip(infoText),
                if (error != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                        color: const Color(0xFFFEE2E2), borderRadius: BorderRadius.circular(12)),
                    child: Row(children: [
                      const Icon(Icons.wifi_off, size: 16, color: Color(0xFFB91C1C)),
                      const SizedBox(width: 8),
                      Expanded(
                          child: Text(error!,
                              style: const TextStyle(fontSize: 10.5, color: Color(0xFFB91C1C)))),
                      TextButton(onPressed: load, child: const Text("Coba", style: TextStyle(fontSize: 10.5))),
                    ]),
                  ),
                ],
                for (final tx in pending.take(1))
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: InkWell(
                      onTap: () => Navigator.of(context).push(MaterialPageRoute(
                          builder: (_) => TransactionDetailScreen(refId: "${tx["refId"]}"))),
                      borderRadius: BorderRadius.circular(14),
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                            color: const Color(0xFFFFFBEB),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: const Color(0xFFFDE68A))),
                        child: Row(children: [
                          const Icon(Icons.hourglass_top, size: 18, color: Color(0xFFB45309)),
                          const SizedBox(width: 10),
                          Expanded(
                              child: Text("${tx["productName"]} sedang diproses",
                                  style: const TextStyle(
                                      fontSize: 11,
                                      color: Color(0xFF92400E),
                                      fontWeight: FontWeight.w600))),
                          const Icon(Icons.chevron_right, size: 18, color: Color(0xFFB45309)),
                        ]),
                      ),
                    ),
                  ),
                const SizedBox(height: 18),
                _sectionTitle(Icons.local_offer_outlined, "Promo & Banner"),
                const SizedBox(height: 10),
                BannerCarousel(banners: store.banners, onTap: _openBanner),
                const SizedBox(height: 20),
                _sectionTitle(Icons.emoji_events_outlined, "Kebutuhan Harian"),
                const SizedBox(height: 10),
                _shortcutGrid(_harian, columns: 3),
                const SizedBox(height: 22),
                Center(
                  child: Column(children: [
                    Text("WARGIPAY DIGITAL NUSANTARA",
                        style: TextStyle(
                            fontSize: 10,
                            letterSpacing: 3,
                            fontWeight: FontWeight.w800,
                            color: Colors.grey.shade400)),
                    const SizedBox(height: 4),
                    RichText(
                      text: TextSpan(
                        style: TextStyle(fontSize: 9.5, color: Colors.grey.shade400),
                        children: [
                          const TextSpan(text: "Powered by "),
                          TextSpan(
                              text: "Ajiputra-tech",
                              style: TextStyle(
                                  fontWeight: FontWeight.w900, color: Colors.blue.shade400)),
                        ],
                      ),
                    ),
                    if (version.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(version, style: TextStyle(fontSize: 8.5, color: Colors.grey.shade400)),
                    ],
                    const SizedBox(height: 20),
                  ]),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _header(AppStore store, int balance) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF1976D2), Color(0xFF1565C0), Color(0xFF0D47A1)],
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
            Row(children: [
              Expanded(
                child: Text("Hai, ${store.displayName.split(" ").first} 👋",
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        color: Colors.white, fontSize: 17, fontWeight: FontWeight.w900)),
              ),
              _headerIcon(Icons.notifications_none_rounded, store.unreadBroadcasts,
                  () => widget.onOpenInbox?.call()),
              _headerIcon(Icons.headset_mic_outlined, 0, _openCs),
              _headerIcon(Icons.help_outline_rounded, 0, _openCs),
            ]),
            const SizedBox(height: 2),
            Text(_todayLabel(), style: const TextStyle(color: Colors.white70, fontSize: 10.5)),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
              decoration: BoxDecoration(
                  color: const Color(0xFFFFD54F), borderRadius: BorderRadius.circular(99)),
              child: Text("LEVEL: $_level",
                  style: const TextStyle(
                      fontSize: 8.5, fontWeight: FontWeight.w900, color: Color(0xFF5D4037))),
            ),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                        colors: [Color(0xFF1E88E5), Color(0xFF0D47A1)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: Colors.white24),
                  ),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      const Text("SALDO UTAMA",
                          style: TextStyle(
                              color: Colors.white70,
                              fontSize: 9,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 0.6)),
                      const Spacer(),
                      InkWell(
                        onTap: load,
                        child: Icon(Icons.refresh,
                            size: 16, color: loading ? Colors.white38 : Colors.white70),
                      ),
                    ]),
                    const SizedBox(height: 6),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(formatIDR(balance),
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 20,
                              fontWeight: FontWeight.w900)),
                    ),
                  ]),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: InkWell(
                  onTap: widget.onOpenHistory,
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                          colors: [Color(0xFF1565C0), Color(0xFF0D47A1)],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: Colors.white24),
                    ),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text("TOTAL TRANSAKSI",
                          style: TextStyle(
                              color: Colors.white70,
                              fontSize: 9,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 0.6)),
                      const SizedBox(height: 4),
                      Row(children: [
                        Text("$totalTransactions",
                            style: const TextStyle(
                                color: Colors.white,
                                fontSize: 20,
                                fontWeight: FontWeight.w900)),
                        const Spacer(),
                        CircleAvatar(
                          radius: 14,
                          backgroundColor: Colors.white24,
                          child: Text(initialsOf(store.user?["name"]),
                              style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 9,
                                  fontWeight: FontWeight.w900)),
                        ),
                      ]),
                      const SizedBox(height: 2),
                      const Text("Lihat riwayat →",
                          style: TextStyle(color: Colors.white70, fontSize: 8.5)),
                    ]),
                  ),
                ),
              ),
            ]),
          ],
        ),
      ),
    );
  }

  Widget _headerIcon(IconData icon, int badge, VoidCallback onTap) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        IconButton(
          onPressed: onTap,
          visualDensity: VisualDensity.compact,
          icon: Icon(icon, color: Colors.white, size: 22),
        ),
        if (badge > 0)
          Positioned(
            right: 4,
            top: 6,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
              decoration: BoxDecoration(
                  color: const Color(0xFFDC2626), borderRadius: BorderRadius.circular(99)),
              child: Text(badge > 9 ? "9+" : "$badge",
                  style: const TextStyle(
                      color: Colors.white, fontSize: 8, fontWeight: FontWeight.w900)),
            ),
          ),
      ],
    );
  }

  Widget _quickActions() {
    final actions = [
      ("Isi Saldo", Icons.savings, const Color(0xFF0891B2),
          () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const DepositScreen()))),
      ("Mutasi", Icons.swap_vert, const Color(0xFF64748B),
          () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const MutationsScreen()))),
      ("Riwayat", Icons.receipt_long, const Color(0xFF2563EB),
          () => widget.onOpenHistory?.call()),
      ("Bantuan", Icons.support_agent, const Color(0xFF16A34A), _openCs),
    ];

    return Row(
      children: actions.map((item) {
        return Expanded(
          child: InkWell(
            onTap: item.$4,
            borderRadius: BorderRadius.circular(14),
            child: Column(children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  color: const Color(0xFF1565C0),
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                        color: const Color(0xFF1565C0).withOpacity(0.25),
                        blurRadius: 8,
                        offset: const Offset(0, 3))
                  ],
                ),
                child: Icon(item.$2, color: Colors.white, size: 21),
              ),
              const SizedBox(height: 5),
              Text(item.$1,
                  style: const TextStyle(fontSize: 9.5, fontWeight: FontWeight.w700)),
            ]),
          ),
        );
      }).toList(),
    );
  }

  Widget _infoStrip(String text) {
    return InkWell(
      onTap: () => widget.onOpenInbox?.call(),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Row(children: [
          const Icon(Icons.campaign, size: 16, color: Color(0xFF1565C0)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(text,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600)),
          ),
          const Icon(Icons.chevron_right, size: 16, color: Colors.grey),
        ]),
      ),
    );
  }

  Widget _sectionTitle(IconData icon, String title) {
    return Row(children: [
      Icon(icon, size: 16, color: const Color(0xFF1565C0)),
      const SizedBox(width: 6),
      Text(title, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900)),
    ]);
  }

  Widget _shortcutGrid(List<_Shortcut> items, {required int columns}) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: items.length,
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: columns,
        mainAxisSpacing: 10,
        crossAxisSpacing: 6,
        childAspectRatio: columns >= 4 ? 0.86 : 1.18,
      ),
      itemBuilder: (context, i) {
        final item = items[i];
        return InkWell(
          onTap: () => _openShortcut(item),
          borderRadius: BorderRadius.circular(12),
          child: Column(children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [item.color.withOpacity(0.85), item.color],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                      color: item.color.withOpacity(0.25),
                      blurRadius: 6,
                      offset: const Offset(0, 2))
                ],
              ),
              child: Icon(item.icon, color: Colors.white, size: 20),
            ),
            const SizedBox(height: 5),
            Text(item.label,
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 8.5, fontWeight: FontWeight.w700, height: 1.15)),
          ]),
        );
      },
    );
  }
}
