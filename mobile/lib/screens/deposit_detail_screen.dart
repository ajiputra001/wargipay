import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/notify.dart';
import '../widgets/ui.dart';

/// Detail tagihan deposit: QRIS / VA / instruksi manual.
/// Polling otomatis 5 detik saat PENDING + notifikasi saat status berubah.
class DepositDetailScreen extends StatefulWidget {
  final String refId;
  const DepositDetailScreen({super.key, required this.refId});

  @override
  State<DepositDetailScreen> createState() => _DepositDetailScreenState();
}

class _DepositDetailScreenState extends State<DepositDetailScreen> {
  Map<String, dynamic>? deposit;
  bool loading = true;
  bool syncing = false;
  String? error;
  int elapsed = 0;

  Timer? _poller;
  Timer? _countdown;
  String? _lastStatus;

  @override
  void initState() {
    super.initState();
    load();
    _countdown = Timer.periodic(const Duration(seconds: 1), (_) {
      // hanya perlu render ulang saat masih ada hitungan mundur.
      if (mounted && isPending) setState(() {});
    });
  }

  @override
  void dispose() {
    _poller?.cancel();
    _countdown?.cancel();
    super.dispose();
  }

  bool get isPending => "${deposit?["status"]}" == "PENDING";

  Future<void> load({bool silent = false}) async {
    if (!silent) {
      setState(() {
        loading = true;
        error = null;
      });
    }
    try {
      final data = await Api.instance.deposit(widget.refId);
      if (!mounted) return;
      final next = Map<String, dynamic>.from(data);
      final previous = _lastStatus;
      setState(() {
        deposit = next;
        loading = false;
        error = null;
      });
      _lastStatus = "${next["status"]}";
      if (previous == "PENDING" && _lastStatus != "PENDING") {
        final paid = _lastStatus == "SUCCESS";
        Notify.show(
          title: paid ? "Deposit Berhasil" : "Deposit ${statusLabel(_lastStatus!)}",
          body: paid
              ? "Saldo ${formatIDR(next["totalAmount"] ?? 0)} sudah masuk ke akun Anda."
              : "Deposit ${formatIDR(next["totalAmount"] ?? 0)} tidak diproses.",
        );
      }
      if (isPending) _startPolling();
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
        error = "Gagal memuat deposit.";
      });
    }
  }

  void _startPolling() {
    if (_poller != null) return;
    elapsed = 0;
    _poller = Timer.periodic(const Duration(seconds: 5), (t) {
      elapsed += 5;
      if (!mounted || !isPending || elapsed > 300) {
        t.cancel();
        _poller = null;
        return;
      }
      load(silent: true);
    });
  }

  Future<void> checkNow() async {
    setState(() => syncing = true);
    try {
      final data = await Api.instance.syncDeposit(widget.refId);
      if (!mounted) return;
      final next = Map<String, dynamic>.from(data);
      final previous = _lastStatus;
      setState(() {
        deposit = next;
        _lastStatus = "${next["status"]}";
      });
      if (previous == "PENDING" && _lastStatus != "PENDING" && _lastStatus == "SUCCESS") {
        Notify.show(
          title: "Deposit Berhasil",
          body: "Saldo ${formatIDR(next["totalAmount"] ?? 0)} sudah masuk ke akun Anda.",
        );
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(_lastStatus == "SUCCESS"
              ? "Pembayaran diterima."
              : "Status: ${statusLabel(_lastStatus ?? "-")}")));
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text("Gagal cek status. Coba lagi.")));
      }
    } finally {
      if (mounted) setState(() => syncing = false);
    }
  }

  Future<void> cancelPayment() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text("Batalkan Pembayaran?",
            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
        content: const Text(
            "Tagihan aktif akan dibatalkan. Anda bisa membuat deposit baru setelahnya.",
            style: TextStyle(fontSize: 11.5)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text("Kembali")),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text("Ya, batalkan")),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      final data = await Api.instance.cancelDeposit(widget.refId);
      if (!mounted) return;
      setState(() {
        deposit = Map<String, dynamic>.from(data);
        _lastStatus = "${data["status"]}";
      });
      _poller?.cancel();
      _poller = null;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text("Tagihan dibatalkan.")));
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
      final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!ok && mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text("Tidak dapat membuka halaman pembayaran.")));
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text("Tidak dapat membuka halaman pembayaran.")));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final d = deposit;
    return Scaffold(
      appBar: AppBar(title: const Text("Detail Deposit")),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : d == null
              ? RefreshIndicator(
                  onRefresh: load,
                  child: ListView(children: [
                    const SizedBox(height: 100),
                    EmptyState(
                        icon: Icons.error_outline,
                        title: error ?? "Deposit tidak ditemukan",
                        subtitle: "Tarik ke bawah untuk mencoba lagi."),
                  ]),
                )
              : _content(d),
    );
  }

  Widget _content(Map<String, dynamic> d) {
    final pending = "${d["status"]}" == "PENDING";
    final provider = "${d["provider"] ?? ""}";
    final qr = "${d["qrString"] ?? ""}";
    final va = "${d["vaNumber"] ?? ""}";
    final instructions = "${d["instructions"] ?? ""}";
    final expiresAt = DateTime.tryParse("${d["expiresAt"] ?? ""}");
    final remaining = expiresAt?.difference(DateTime.now());

    return RefreshIndicator(
      onRefresh: () => load(silent: true),
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          SectionCard(
            child: Column(children: [
              StatusChip(status: "${d["status"]}"),
              const SizedBox(height: 10),
              const Text("Total Bayar", style: TextStyle(fontSize: 10, color: Colors.grey)),
              Text(formatIDR(d["totalAmount"]),
                  style: const TextStyle(
                      fontSize: 26, fontWeight: FontWeight.w900, color: Color(0xFF1D4ED8))),
              const SizedBox(height: 4),
              Text("Ref: ${d["refId"]}",
                  style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600)),
              if (pending && remaining != null) ...[
                const SizedBox(height: 8),
                Row(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.timer, size: 15, color: Color(0xFFB45309)),
                  const SizedBox(width: 5),
                  Text(
                      remaining.isNegative
                          ? "Tagihan kedaluwarsa"
                          : "Sisa ${formatCountdown(remaining)}",
                      style: const TextStyle(fontSize: 10, color: Color(0xFFB45309))),
                ]),
              ],
            ]),
          ),
          const SizedBox(height: 12),
          if (pending && qr.isNotEmpty) ...[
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
                  child: QrImageView(data: qr, size: 200),
                ),
                const SizedBox(height: 10),
                Text("Bayar tepat ${formatIDR(d["totalAmount"])} · semua e-wallet & m-banking",
                    style: const TextStyle(fontSize: 10, color: Colors.grey)),
                if ("${d["payUrl"] ?? ""}".isNotEmpty) ...[
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    onPressed: () => _openPayUrl("${d["payUrl"]}"),
                    icon: const Icon(Icons.open_in_new, size: 16),
                    label: const Text("Buka Halaman Pembayaran"),
                  ),
                ],
              ]),
            ),
            const SizedBox(height: 12),
          ],
          if (va.isNotEmpty) ...[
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
          if (instructions.isNotEmpty) ...[
            SectionCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text("Cara Pembayaran",
                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w900)),
                const SizedBox(height: 8),
                Text(instructions, style: const TextStyle(fontSize: 10.5, height: 1.6)),
              ]),
            ),
            const SizedBox(height: 12),
          ],
          if ("${d["note"] ?? ""}".isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text("Catatan: ${d["note"]}",
                  style: TextStyle(fontSize: 10, color: Colors.grey.shade600)),
            ),
          if (pending) ...[
            Row(children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 46),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                  onPressed: syncing ? null : checkNow,
                  icon: syncing
                      ? const SizedBox(
                          width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.refresh, size: 18),
                  label: const Text("Cek Status", style: TextStyle(fontWeight: FontWeight.w800)),
                ),
              ),
              if (provider == "AUTOGOPAY" || provider == "TRIPAY") ...[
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
              ],
            ]),
            const SizedBox(height: 8),
            const Center(
                child: Text("Aplikasi akan memberi tahu saat pembayaran diterima.",
                    style: TextStyle(fontSize: 10, color: Colors.grey))),
          ],
        ],
      ),
    );
  }
}
