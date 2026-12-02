import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/notify.dart';
import '../widgets/ui.dart';
import 'direct_payment_screen.dart';

/// Detail transaksi dengan polling realtime + notifikasi lokal.
class TransactionDetailScreen extends StatefulWidget {
  final String refId;
  const TransactionDetailScreen({super.key, required this.refId});
  @override
  State<TransactionDetailScreen> createState() => _TransactionDetailScreenState();
}

class _TransactionDetailScreenState extends State<TransactionDetailScreen> {
  Map<String, dynamic>? tx;
  bool loading = true;
  String? error;
  Timer? _poller;
  int _elapsed = 0;
  String? _lastStatus;

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    _poller?.cancel();
    super.dispose();
  }

  bool get _isPending => "${tx?["status"]}" == "PENDING";

  Future<void> load({bool silent = false}) async {
    if (!silent) {
      setState(() {
        loading = true;
        error = null;
      });
    }
    try {
      final data = await Api.instance.transaction(widget.refId);
      if (!mounted) return;
      final next = Map<String, dynamic>.from(data);
      final previous = _lastStatus;
      setState(() {
        tx = next;
        loading = false;
        error = null;
      });
      _lastStatus = "${next["status"]}";
      if (previous == "PENDING" && _lastStatus != "PENDING") {
        final success = _lastStatus == "SUCCESS";
        Notify.show(
          title: success ? "Transaksi Berhasil" : "Transaksi ${statusLabel(_lastStatus!)}",
          body: "${next["productName"]} · ${next["customerNo"]}"
              "${success && "${next["sn"] ?? ""}".isNotEmpty ? "\nSN: ${next["sn"]}" : ""}",
        );
      }
      if (_isPending) _startPolling();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        loading = false;
        if (!silent) error = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        loading = false;
        if (!silent) error = "Gagal memuat transaksi.";
      });
    }
  }

  /// Polling tiap 4 detik selama PENDING (maks 3 menit).
  void _startPolling() {
    if (_poller != null) return;
    _elapsed = 0;
    _poller = Timer.periodic(const Duration(seconds: 4), (t) {
      _elapsed += 4;
      if (!mounted || !_isPending || _elapsed > 180) {
        t.cancel();
        _poller = null;
        return;
      }
      load(silent: true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = tx;
    return Scaffold(
      appBar: AppBar(
        title: const Text("Detail Transaksi"),
        actions: [
          IconButton(
            tooltip: "Muat ulang",
            onPressed: () => load(silent: true),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : t == null
              ? RefreshIndicator(
                  onRefresh: load,
                  child: ListView(children: [
                    const SizedBox(height: 100),
                    EmptyState(
                        icon: Icons.error_outline,
                        title: error ?? "Transaksi tidak ditemukan",
                        subtitle: "Tarik ke bawah untuk mencoba lagi."),
                  ]),
                )
              : RefreshIndicator(
                  onRefresh: () => load(silent: true),
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      SectionCard(
                        child: Column(children: [
                          StatusChip(status: "${t["status"]}"),
                          const SizedBox(height: 10),
                          Text("${t["productName"]}",
                              textAlign: TextAlign.center,
                              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                          const SizedBox(height: 4),
                          Text("${t["customerNo"]}",
                              style: TextStyle(fontSize: 11, color: Colors.grey.shade600)),
                          const SizedBox(height: 12),
                          Text(formatIDR(t["sellPrice"]),
                              style: const TextStyle(
                                  fontSize: 24,
                                  fontWeight: FontWeight.w900,
                                  color: Color(0xFF1D4ED8))),
                          if ("${t["status"]}" == "PENDING") ...[
                            const SizedBox(height: 8),
                            const Text("Menunggu pemrosesan provider…",
                                style: TextStyle(fontSize: 10, color: Color(0xFFB45309))),
                          ],
                          if ("${t["status"]}" == "AWAITING_PAYMENT") ...[
                            const SizedBox(height: 8),
                            Text(
                                "Selesaikan pembayaran sebelum ${formatDate(t["expiresAt"] as String?)}",
                                textAlign: TextAlign.center,
                                style: const TextStyle(fontSize: 10, color: Color(0xFFC2410C))),
                            const SizedBox(height: 10),
                            FilledButton.icon(
                              onPressed: () => Navigator.of(context).pushReplacement(
                                  MaterialPageRoute(
                                      builder: (_) => DirectPaymentScreen(refId: widget.refId))),
                              icon: const Icon(Icons.qr_code_2, size: 18),
                              label: const Text("Lanjutkan Pembayaran"),
                            ),
                          ],
                        ]),
                      ),
                      const SizedBox(height: 12),
                      if ("${t["sn"] ?? ""}".isNotEmpty) ...[
                        SectionCard(
                          child: Row(children: [
                            const Icon(Icons.confirmation_number_outlined,
                                color: Color(0xFF059669)),
                            const SizedBox(width: 10),
                            Expanded(
                                child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                  const Text("Nomor Seri / Token",
                                      style: TextStyle(fontSize: 9.5, color: Colors.grey)),
                                  SelectableText("${t["sn"]}",
                                      style: const TextStyle(
                                          fontSize: 13, fontWeight: FontWeight.w900)),
                                ])),
                            IconButton(
                              icon: const Icon(Icons.copy, size: 18),
                              onPressed: () {
                                Clipboard.setData(ClipboardData(text: "${t["sn"]}"));
                                ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(content: Text("Nomor seri disalin.")));
                              },
                            ),
                          ]),
                        ),
                        const SizedBox(height: 12),
                      ],
                      if ("${t["failureReason"] ?? ""}".isNotEmpty) ...[
                        SectionCard(
                          child: Row(children: [
                            const Icon(Icons.error_outline, color: Color(0xFFDC2626)),
                            const SizedBox(width: 10),
                            Expanded(
                                child: Text("${t["failureReason"]}",
                                    style: const TextStyle(fontSize: 11))),
                          ]),
                        ),
                        const SizedBox(height: 12),
                      ],
                      SectionCard(
                        child: Column(children: [
                          _row("Ref ID", "${t["refId"]}"),
                          _row("Jenis",
                              productTypeLabels["${t["productType"]}"] ?? "${t["productType"]}"),
                          if ("${t["customerName"] ?? ""}".isNotEmpty)
                            _row("Nama Pelanggan", "${t["customerName"]}"),
                          _row("Operator", "${t["operator"]}"),
                          if ("${t["zoneId"] ?? ""}".isNotEmpty) _row("Zone ID", "${t["zoneId"]}"),
                          _row("Provider", "${t["provider"]}"),
                          if ((t["adminFee"] as num? ?? 0) > 0)
                            _row("Biaya Admin", formatIDR(t["adminFee"])),
                          _row("Waktu", formatDate("${t["createdAt"]}")),
                          if (t["completedAt"] != null)
                            _row("Selesai", formatDate("${t["completedAt"]}")),
                        ]),
                      ),
                      const SizedBox(height: 12),
                      if ("${t["status"]}" == "PENDING")
                        const Center(
                            child: Text("Aplikasi akan memberi tahu saat status berubah.",
                                style: TextStyle(fontSize: 10, color: Colors.grey))),
                    ],
                  ),
                ),
    );
  }

  Widget _row(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(
            width: 100,
            child: Text(label, style: TextStyle(fontSize: 10.5, color: Colors.grey.shade600))),
        Expanded(
            child: Text(value,
                style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700))),
      ]),
    );
  }
}
