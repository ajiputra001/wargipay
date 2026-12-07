import 'dart:async';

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
  Timer? autoRefresh;

  @override
  void initState() {
    super.initState();
    transaction = widget.transaction;
    if (transaction != null) {
      loading = false;
    } else if (widget.refId != null) {
      load();
    }
    _syncAutoRefresh();
  }

  @override
  void didUpdateWidget(covariant TransactionDetailPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.transaction?.refId != oldWidget.transaction?.refId) {
      setState(() => transaction = widget.transaction);
      _syncAutoRefresh();
    }
  }

  @override
  void dispose() {
    autoRefresh?.cancel();
    super.dispose();
  }

  void _syncAutoRefresh() {
    autoRefresh?.cancel();
    final status = transaction?.status.toUpperCase();
    if (status == 'PENDING' || status == 'AWAITING_PAYMENT') {
      // Status masih berjalan: ping provider tiap 12 detik sampai selesai.
      autoRefresh = Timer.periodic(const Duration(seconds: 12), (_) => sync());
    }
  }

  Future<void> load({bool silent = false}) async {
    if (!silent) setState(() => loading = true);
    final target = widget.refId ?? transaction?.refId;
    if (target == null) return;
    try {
      final value = await Api.instance.transaction(target);
      if (!mounted) return;
      setState(() => transaction = value);
      _syncAutoRefresh();
      if (value.status == 'SUCCESS') context.read<AppController>().refreshBalance();
    } catch (_) {
      // diamkan: detail lama tetap tampil.
    } finally {
      if (mounted && !silent) setState(() => loading = false);
    }
  }

  Future<void> sync() async {
    final item = transaction;
    if (item == null) return;
    setState(() => actionLoading = true);
    try {
      final status = item.status.toUpperCase();
      final value = item.status == 'AWAITING_PAYMENT'
          ? await Api.instance.syncPayment(item.refId)
          : status == 'PENDING'
              // PENDING: ping provider langsung, bukan sekadar baca database.
              ? await Api.instance.checkStatus(item.refId)
              : await Api.instance.transaction(item.refId);
      if (mounted) setState(() => transaction = value);
      _syncAutoRefresh();
      if (value.status == 'SUCCESS' && mounted) context.read<AppController>().refreshBalance();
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
      _syncAutoRefresh();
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
              : RefreshIndicator(onRefresh: () => load(), child: ListView(padding: const EdgeInsets.fromLTRB(18, 4, 18, 30), children: [
                  _statusHero(item),
                  if (item.isPlnToken && item.status == 'SUCCESS' && item.sn.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    _plnTokenCard(item),
                  ] else if (item.status == 'SUCCESS' && item.sn.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    _serialCard(item),
                  ],
                  if (item.status == 'AWAITING_PAYMENT' && item.qrString.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    _qrisCard(item),
                  ],
                  const SizedBox(height: 14),
                  _detailsCard(item),
                  const SizedBox(height: 14),
                  _timeline(item),
                  if (item.failureReason.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    _failureCard(item.failureReason),
                  ],
                  const SizedBox(height: 18),
                  PrimaryButton(label: actionLoading ? 'Memperbarui…' : 'Perbarui status', icon: Icons.refresh_rounded, onPressed: sync, loading: actionLoading),
                  if (item.status == 'AWAITING_PAYMENT') ...[
                    const SizedBox(height: 9),
                    OutlinedButton(onPressed: actionLoading ? null : cancelPayment, child: const Text('Batalkan pembayaran')),
                  ],
                ])),
    );
  }

  Widget _statusHero(TransactionModel item) {
    final done = item.status == 'SUCCESS';
    final color = statusColor(item.status);
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: done
            ? const LinearGradient(colors: [Color(0xFF065F46), Color(0xFF059669)])
            : LinearGradient(colors: [Color(0xFF102A72), color.withOpacity(.85)]),
        borderRadius: BorderRadius.circular(24),
        boxShadow: [BoxShadow(color: color.withOpacity(.25), blurRadius: 18, offset: const Offset(0, 8))],
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(color: Colors.white.withOpacity(.16), borderRadius: BorderRadius.circular(15)),
            child: Icon(_statusIcon(item.status), color: Colors.white, size: 24),
          ),
          const SizedBox(width: 12),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(statusLabel(item.status), style: const TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w900, height: 1)),
            const SizedBox(height: 4),
            Text(item.refunded ? 'Dana dikembalikan ke saldo' : _statusCaption(item.status), style: const TextStyle(color: Colors.white70, fontSize: 11)),
          ])),
        ]),
        const Divider(color: Colors.white24, height: 26),
        Text(item.productName, style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w900)),
        const SizedBox(height: 3),
        Text('Ke ${item.customerNo}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
        const SizedBox(height: 12),
        Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          const Text('Total', style: TextStyle(color: Colors.white70, fontSize: 12)),
          const Spacer(),
          Text(formatIDR(item.sellPrice), style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w900)),
        ]),
      ]),
    );
  }

  IconData _statusIcon(String status) => switch (status.toUpperCase()) {
        'SUCCESS' => Icons.check_circle_rounded,
        'FAILED' => Icons.cancel_rounded,
        'REFUNDED' => Icons.replay_rounded,
        'EXPIRED' => Icons.schedule_rounded,
        'AWAITING_PAYMENT' => Icons.qr_code_2_rounded,
        _ => Icons.autorenew_rounded,
      };

  String _statusCaption(String status) => switch (status.toUpperCase()) {
        'SUCCESS' => 'Transaksi selesai',
        'FAILED' => 'Transaksi gagal diproses',
        'EXPIRED' => 'Kedaluwarsa sebelum dibayar',
        'REFUNDED' => 'Transaksi gagal lalu direfund',
        'AWAITING_PAYMENT' => 'Menunggu pembayaran QRIS',
        'PENDING' => 'Sedang diproses provider',
        _ => 'Status transaksi',
      };

  /// Kartu token PLN: token 20 digit ditampilkan berkelompok dan terpisah
  /// dari info lainnya, lengkap dengan tombol salin (angka saja).
  Widget _plnTokenCard(TransactionModel item) {
    final parts = parsePlnToken(item.sn);
    if (parts == null) return _serialCard(item);
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: const Color(0xFFA7F3D0)),
        boxShadow: const [BoxShadow(color: Color(0x14059669), blurRadius: 14, offset: Offset(0, 6))],
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(width: 38, height: 38, decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(12)), child: const Icon(Icons.bolt_rounded, color: Color(0xFF047857), size: 22)),
          const SizedBox(width: 11),
          const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Token listrik Anda', style: TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF065F46), fontSize: 15)),
            Text('Salin lalu masukkan ke meter PLN', style: TextStyle(color: Color(0xFF047857), fontSize: 11)),
          ])),
        ]),
        const SizedBox(height: 16),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 10),
          decoration: BoxDecoration(color: const Color(0xFFF0FDF4), borderRadius: BorderRadius.circular(16), border: Border.all(color: const Color(0xFFBBF7D0))),
          child: Text(
            parts.formatted,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w900, color: Color(0xFF065F46), letterSpacing: 1.4, height: 1.2),
          ),
        ),
        const SizedBox(height: 12),
        Row(children: [
          Expanded(
            child: FilledButton.icon(
              onPressed: () => _copy('Token tersalin (angka saja)', parts.digits),
              style: FilledButton.styleFrom(backgroundColor: const Color(0xFF047857)),
              icon: const Icon(Icons.copy_rounded, size: 17),
              label: const Text('Salin token', style: TextStyle(fontWeight: FontWeight.w800)),
            ),
          ),
          const SizedBox(width: 9),
          Expanded(
            child: OutlinedButton.icon(
              onPressed: () => _copy('SN lengkap tersalin', item.sn),
              icon: const Icon(Icons.copy_all_rounded, size: 16),
              label: const Text('Salin lengkap', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ),
        ]),
        if (parts.extras.isNotEmpty) ...[
          const SizedBox(height: 14),
          const Text('Info tambahan dari provider', style: TextStyle(color: inkMuted, fontSize: 10.5, fontWeight: FontWeight.w800)),
          const SizedBox(height: 7),
          Wrap(spacing: 6, runSpacing: 6, children: parts.extras.map((segment) => Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5), decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(9)), child: Text(segment, style: const TextStyle(color: Color(0xFF475569), fontSize: 10.5, fontFeatures: [FontFeature.tabularFigures()])))).toList()),
        ],
      ]),
    );
  }

  Widget _serialCard(TransactionModel item) => AppCard(child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(width: 40, height: 40, decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(13)), child: const Icon(Icons.key_rounded, color: Color(0xFF047857), size: 20)),
        const SizedBox(width: 11),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Kode / serial number', style: TextStyle(fontWeight: FontWeight.w900, color: brandNavy)),
          const SizedBox(height: 6),
          SelectableText(item.sn, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: brandBlue, height: 1.4)),
        ])),
        IconButton(onPressed: () => _copy('Serial number tersalin', item.sn), icon: const Icon(Icons.copy_rounded, size: 18)),
      ]));

  Widget _qrisCard(TransactionModel item) => AppCard(child: Column(children: [
        const Text('Selesaikan pembayaran QRIS', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16, color: brandNavy)),
        const SizedBox(height: 12),
        QrImageView(data: item.qrString, size: 210),
        const SizedBox(height: 10),
        if (item.expiresAt.isNotEmpty) Text('Berlaku sampai ${formatDate(item.expiresAt)}', style: const TextStyle(color: inkMuted, fontSize: 11.5)),
        if (item.payUrl.isNotEmpty) ...[
          const SizedBox(height: 10),
          OutlinedButton.icon(onPressed: () => launchUrl(Uri.parse(item.payUrl), mode: LaunchMode.externalApplication), icon: const Icon(Icons.open_in_new_rounded, size: 16), label: const Text('Buka halaman pembayaran')),
        ],
      ]));

  Widget _detailsCard(TransactionModel item) => AppCard(child: Column(children: [
        _row('Produk', item.productName),
        _row('Tujuan', item.customerNo, copyValue: item.customerNo),
        if (item.customerName.isNotEmpty) _row('Nama pelanggan', item.customerName),
        if (item.paymentMethod.isNotEmpty) _row('Metode pembayaran', item.paymentMethod),
        _row('Waktu dibuat', formatDate(item.createdAt)),
        if (item.completedAt.isNotEmpty) _row('Waktu selesai', formatDate(item.completedAt)),
        if (item.paidAt.isNotEmpty) _row('Waktu dibayar', formatDate(item.paidAt)),
        if (item.providerRef.isNotEmpty) _row('Ref provider', item.providerRef, copyValue: item.providerRef),
        _row('Ref ID', item.refId, copyValue: item.refId),
      ]));

  /// Timeline status: Dibuat → Diproses → Selesai (atau gagal).
  Widget _timeline(TransactionModel item) {
    final status = item.status.toUpperCase();
    final failed = status == 'FAILED' || status == 'EXPIRED' || status == 'REFUNDED';
    final steps = [
      ('Dibuat', Icons.edit_note_rounded, true, formatDate(item.createdAt)),
      ('Diproses', status == 'AWAITING_PAYMENT' ? Icons.hourglass_empty_rounded : Icons.autorenew_rounded, status != 'AWAITING_PAYMENT', status == 'AWAITING_PAYMENT' ? 'Menunggu pembayaran' : ''),
      ('Selesai', failed ? Icons.close_rounded : Icons.check_rounded, status == 'SUCCESS' || failed, failed ? statusLabel(status) : (status == 'SUCCESS' ? (item.completedAt.isNotEmpty ? formatDate(item.completedAt) : 'Selesai') : '')),
    ];
    return AppCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Text('Status transaksi', style: TextStyle(fontWeight: FontWeight.w900, color: brandNavy, fontSize: 14)),
      const SizedBox(height: 14),
      ...List.generate(steps.length, (index) {
        final (label, icon, done, note) = steps[index];
        final isLast = index == steps.length - 1;
        final activeColor = failed && isLast ? const Color(0xFFBE123C) : (done ? brandBlue : const Color(0xFFCBD5E1));
        return IntrinsicHeight(child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Column(children: [
            Container(width: 30, height: 30, decoration: BoxDecoration(color: done ? activeColor : Colors.white, borderRadius: BorderRadius.circular(99), border: Border.all(color: activeColor, width: 2)), child: done ? Icon(icon, color: done && isLast && failed ? Colors.white : (failed && isLast ? Colors.white : (done ? Colors.white : activeColor)), size: 16) : Icon(icon, color: activeColor, size: 16)),
            if (!isLast) Expanded(child: Container(width: 2, color: index == 0 && steps[1].$3 ? activeColor : const Color(0xFFE2E8F0))),
          ]),
          const SizedBox(width: 12),
          Expanded(child: Padding(padding: EdgeInsets.only(bottom: isLast ? 0 : 18), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: TextStyle(fontWeight: done ? FontWeight.w900 : FontWeight.w700, color: done ? brandNavy : inkMuted, fontSize: 13)),
            if (note.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 2), child: Text(note, style: TextStyle(color: failed && isLast ? const Color(0xFFBE123C) : inkMuted, fontSize: 11))),
          ]))),
        ]));
      }),
    ]));
  }

  Widget _failureCard(String reason) => AppCard(child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Icon(Icons.error_outline_rounded, color: Color(0xFFBE123C), size: 20),
        const SizedBox(width: 10),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Kenapa transaksi ini gagal?', style: TextStyle(fontWeight: FontWeight.w900, color: Color(0xFFBE123C), fontSize: 13)),
          const SizedBox(height: 4),
          Text(reason, style: const TextStyle(color: Color(0xFF9F1239), fontSize: 12, height: 1.45)),
        ])),
      ]));

  void _copy(String message, String value) {
    Clipboard.setData(ClipboardData(text: value));
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }

  Widget _row(String label, String value, {bool strong = false, String? copyValue}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(child: Text(label, style: const TextStyle(color: inkMuted, fontSize: 12))),
          const SizedBox(width: 10),
          Flexible(child: Text(value, textAlign: TextAlign.right, style: TextStyle(color: strong ? brandBlue : brandNavy, fontWeight: strong ? FontWeight.w900 : FontWeight.w700, fontSize: strong ? 18 : 12))),
          if (copyValue != null && copyValue.isNotEmpty) ...[
            const SizedBox(width: 4),
            InkWell(onTap: () => _copy('$label tersalin', copyValue), borderRadius: BorderRadius.circular(8), child: const Padding(padding: EdgeInsets.all(3), child: Icon(Icons.copy_rounded, size: 14, color: inkMuted))),
          ],
        ]),
      );
}
