import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/notify.dart';
import '../widgets/ui.dart';
import 'history_detail_screen.dart';

/// Layar pembayaran langsung untuk pembelian produk (QRIS / VA).
///
/// Setelah pembayaran diterima gateway, transaksi otomatis diproses ke
/// provider — pengguna tidak perlu top-up saldo lebih dulu.
class DirectPaymentScreen extends StatefulWidget {
  final String refId;
  const DirectPaymentScreen({super.key, required this.refId});

  @override
  State<DirectPaymentScreen> createState() => _DirectPaymentScreenState();
}

class _DirectPaymentScreenState extends State<DirectPaymentScreen> {
  Map<String, dynamic>? tx;
  bool loading = true;
  bool syncing = false;
  String? error;
  String? _lastStatus;

  Timer? _ticker;
  Timer? _poller;
  int _ticks = 0;

  @override
  void initState() {
    super.initState();
    load();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && isAwaiting) setState(() {});
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _poller?.cancel();
    super.dispose();
  }

  bool get isAwaiting => "${tx?["status"]}" == "AWAITING_PAYMENT";
  bool get isPaid => "${tx?["status"]}" == "SUCCESS" || "${tx?["status"]}" == "PENDING";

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

      if (previous == "AWAITING_PAYMENT" && _lastStatus == "SUCCESS") {
        Notify.show(
          title: "Pembayaran diterima",
          body:
              "${next["productName"]} · ${next["customerNo"]} sedang diproses.",
        );
        if (mounted) {
          Navigator.of(context).pushReplacement(MaterialPageRoute(
              builder: (_) => TransactionDetailScreen(refId: widget.refId)));
        }
        return;
      }
      if (isAwaiting) {
        _startPolling();
      } else {
        _poller?.cancel();
        _poller = null;
      }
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
        if (!silent) error = "Gagal memuat pembayaran.";
      });
    }
  }

  void _startPolling() {
    if (_poller != null) return;
    _ticks = 0;
    _poller = Timer.periodic(const Duration(seconds: 5), (t) async {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (!isAwaiting) {
        t.cancel();
        _poller = null;
        return;
      }
      _ticks++;
      // setiap 15 detik tanya gateway, sisanya cukup baca status lokal.
      if (_ticks % 3 == 0) {
        await sync(quiet: true);
      } else {
        await load(silent: true);
      }
    });
  }

  Future<void> sync({bool quiet = false}) async {
    if (syncing) return;
    if (!quiet) setState(() => syncing = true);
    try {
      final data = await Api.instance.syncTransactionPayment(widget.refId);
      if (!mounted) return;
      final previous = _lastStatus;
      setState(() {
        tx = Map<String, dynamic>.from(data);
        _lastStatus = "${data["status"]}";
      });
      if (previous == "AWAITING_PAYMENT" && _lastStatus == "SUCCESS") {
        Notify.show(
          title: "Pembayaran diterima",
          body: "${data["productName"]} sedang diproses.",
        );
        if (mounted) {
          Navigator.of(context).pushReplacement(MaterialPageRoute(
              builder: (_) => TransactionDetailScreen(refId: widget.refId)));
        }
        return;
      }
      if (!quiet && mounted && _lastStatus != "SUCCESS") {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(_lastStatus == "AWAITING_PAYMENT"
              ? "Pembayaran belum diterima."
              : "Status: ${statusLabel(_lastStatus ?? "-")}"),
        ));
      }
    } on ApiException catch (e) {
      if (!quiet && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } catch (_) {
      if (!quiet && mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text("Gagal cek status. Coba lagi.")));
      }
    } finally {
      if (!quiet && mounted) setState(() => syncing = false);
    }
  }

  Future<void> cancelPayment() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text("Batalkan pembayaran?",
            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
        content: const Text("QRIS aktif akan dibatalkan dan transaksi tidak diproses.",
            style: TextStyle(fontSize: 11.5)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text("Kembali")),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text("Ya, batalkan")),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      final data = await Api.instance.cancelTransactionPayment(widget.refId);
      if (!mounted) return;
      setState(() {
        tx = Map<String, dynamic>.from(data);
        _lastStatus = "${data["status"]}";
      });
      _poller?.cancel();
      _poller = null;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text("Pembayaran dibatalkan.")));
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  Future<void> _openPayUrl(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final data = tx;
    return Scaffold(
      appBar: AppBar(
        title: const Text("Pembayaran"),
        actions: [
          IconButton(
            tooltip: "Muat ulang",
            onPressed: () => sync(),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : data == null
              ? RefreshIndicator(
                  onRefresh: load,
                  child: ListView(children: [
                    const SizedBox(height: 100),
                    EmptyState(
                        icon: Icons.error_outline,
                        title: error ?? "Pembayaran tidak ditemukan",
                        subtitle: "Tarik ke bawah untuk mencoba lagi."),
                  ]),
                )
              : _content(data),
    );
  }

  Widget _content(Map<String, dynamic> d) {
    final status = "${d["status"]}";
    final qr = "${d["qrString"] ?? ""}";
    final va = "${d["vaNumber"] ?? ""}";
    final payUrl = "${d["payUrl"] ?? ""}";
    final expiresAt = DateTime.tryParse("${d["expiresAt"] ?? ""}");
    final remaining = expiresAt?.difference(DateTime.now());
    final awaiting = status == "AWAITING_PAYMENT";

    return RefreshIndicator(
      onRefresh: () => load(silent: true),
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          SectionCard(
            child: Column(children: [
              StatusChip(status: status),
              const SizedBox(height: 10),
              Text("${d["productName"]}", textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
              Text("${d["customerNo"]}", style: TextStyle(fontSize: 10.5, color: Colors.grey.shade600)),
              const SizedBox(height: 10),
              Text(formatIDR(d["sellPrice"]),
                  style: const TextStyle(
                      fontSize: 26, fontWeight: FontWeight.w900, color: Color(0xFF1D4ED8))),
              const SizedBox(height: 4),
              Text("Ref: ${d["refId"]}",
                  style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600)),
              if (awaiting && remaining != null) ...[
                const SizedBox(height: 8),
                Row(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.timer, size: 15, color: Color(0xFFB45309)),
                  const SizedBox(width: 5),
                  Text(
                      remaining.isNegative
                          ? "Pembayaran kedaluwarsa"
                          : "Sisa ${formatCountdown(remaining)}",
                      style: const TextStyle(fontSize: 10, color: Color(0xFFB45309))),
                ]),
              ],
            ]),
          ),
          const SizedBox(height: 12),
          if (awaiting && qr.isNotEmpty) ...[
            SectionCard(
              child: Column(children: [
                const Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Icon(Icons.qr_code_2, size: 18, color: Color(0xFF1D4ED8)),
                  SizedBox(width: 6),
                  Text("Scan QRIS", style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w900)),
                ]),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: Colors.grey.shade300)),
                  child: QrImageView(data: qr, size: 210),
                ),
                const SizedBox(height: 10),
                Text("Bayar tepat ${formatIDR(d["sellPrice"])} · semua e-wallet & m-banking",
                    style: const TextStyle(fontSize: 10, color: Colors.grey)),
                if (payUrl.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    onPressed: () => _openPayUrl(payUrl),
                    icon: const Icon(Icons.open_in_new, size: 16),
                    label: const Text("Buka Halaman Pembayaran"),
                  ),
                ],
              ]),
            ),
            const SizedBox(height: 12),
          ],
          if (awaiting && va.isNotEmpty) ...[
            SectionCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text("Nomor Virtual Account", style: TextStyle(fontSize: 11, color: Colors.grey)),
                Row(children: [
                  Expanded(
                      child: SelectableText(va,
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900))),
                  IconButton(
                    icon: const Icon(Icons.copy, size: 18),
                    onPressed: () {
                      Clipboard.setData(ClipboardData(text: va));
                      ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text("Nomor VA disalin.")));
                    },
                  ),
                ]),
              ]),
            ),
            const SizedBox(height: 12),
          ],
          if (awaiting) ...[
            Row(children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 46),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                  onPressed: syncing ? null : () => sync(),
                  icon: syncing
                      ? const SizedBox(
                          width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.refresh, size: 18),
                  label: const Text("Cek Status", style: TextStyle(fontWeight: FontWeight.w800)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 46),
                      foregroundColor: const Color(0xFFDC2626),
                      side: const BorderSide(color: Color(0xFFFCA5A5)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                  onPressed: cancelPayment,
                  icon: const Icon(Icons.close, size: 18),
                  label: const Text("Batalkan", style: TextStyle(fontWeight: FontWeight.w800)),
                ),
              ),
            ]),
            const SizedBox(height: 8),
            const Center(
                child: Text("Pesanan diproses otomatis setelah pembayaran diterima.",
                    style: TextStyle(fontSize: 10, color: Colors.grey))),
          ],
          if (!awaiting) ...[
            SectionCard(
              child: Column(children: [
                Icon(
                  status == "SUCCESS" || status == "PENDING"
                      ? Icons.check_circle_outline
                      : Icons.info_outline,
                  color: status == "SUCCESS" || status == "PENDING"
                      ? const Color(0xFF059669)
                      : const Color(0xFFB45309),
                ),
                const SizedBox(height: 8),
                Text(
                  status == "SUCCESS" || status == "PENDING"
                      ? "Pembayaran diterima. Pesanan sedang diproses."
                      : "Pembayaran ${statusLabel(status).toLowerCase()}. Silakan buat pesanan baru.",
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 11, height: 1.5),
                ),
                const SizedBox(height: 10),
                FilledButton(
                  onPressed: () => Navigator.of(context).pushReplacement(MaterialPageRoute(
                      builder: (_) => TransactionDetailScreen(refId: widget.refId))),
                  child: const Text("Lihat Detail Transaksi"),
                ),
              ]),
            ),
          ],
        ],
      ),
    );
  }
}
