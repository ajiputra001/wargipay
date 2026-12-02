import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:uuid/uuid.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/store.dart';
import 'pin_dialog.dart';
import 'ui.dart';
import '../screens/direct_payment_screen.dart';
import '../screens/history_detail_screen.dart';

/// Buka sheet checkout pembayaran.
///
/// Metode: potong saldo atau bayar langsung QRIS (tanpa top-up).
Future<void> showCheckout(
  BuildContext context, {
  required Map product,
  required String customerNo,
  String? zoneId,
  String? inquiryToken,
  Map<String, dynamic>? inquiryInfo,
  VoidCallback? onDone,
}) {
  final pageContext = context;
  return showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
    builder: (sheetContext) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(sheetContext).viewInsets.bottom),
      child: CheckoutSheet(
        product: product,
        customerNo: customerNo,
        zoneId: zoneId,
        inquiryToken: inquiryToken,
        inquiryInfo: inquiryInfo,
        onDone: onDone,
        pageContext: pageContext,
      ),
    ),
  );
}

class CheckoutSheet extends StatefulWidget {
  final Map product;
  final String customerNo;
  final String? zoneId;
  final String? inquiryToken;
  final Map<String, dynamic>? inquiryInfo;
  final VoidCallback? onDone;
  final BuildContext pageContext;

  const CheckoutSheet({
    super.key,
    required this.product,
    required this.customerNo,
    required this.pageContext,
    this.zoneId,
    this.inquiryToken,
    this.inquiryInfo,
    this.onDone,
  });

  @override
  State<CheckoutSheet> createState() => _CheckoutSheetState();
}

class _CheckoutSheetState extends State<CheckoutSheet> {
  bool submitting = false;
  String? error;
  String? method; // "saldo" | "qris"

  int get _total {
    final price = (widget.product["price"] as num?)?.toInt() ?? 0;
    return widget.inquiryInfo?["totalAmount"] is num
        ? (widget.inquiryInfo!["totalAmount"] as num).toInt()
        : price;
  }

  bool get _qrisEnabled {
    final config = context.read<AppStore>().config;
    return config?["qrisEnabled"] == true;
  }

  String get _selectedMethod {
    if (method != null) return method!;
    final balance = context.read<AppStore>().balance ?? 0;
    if (_qrisEnabled && balance < _total) return "qris";
    return "saldo";
  }

  Future<void> _submit(String pin) async {
    final payload = {
      "productId": widget.product["id"],
      "customerNo": widget.customerNo,
      if (widget.zoneId != null && widget.zoneId!.isNotEmpty) "zoneId": widget.zoneId,
      if (widget.inquiryToken != null) "inquiryToken": widget.inquiryToken,
      "pin": pin,
      "idempotencyKey": const Uuid().v4(),
    };
    final useQris = _selectedMethod == "qris";

    setState(() {
      submitting = true;
      error = null;
    });
    try {
      final tx = useQris
          ? await Api.instance.createDirectPurchase(payload)
          : await Api.instance.purchase(payload);

      if (!mounted) return;
      Navigator.pop(context);
      widget.onDone?.call();

      if (!widget.pageContext.mounted) return;
      if (useQris && "${tx["status"]}" == "AWAITING_PAYMENT") {
        Navigator.of(widget.pageContext).push(MaterialPageRoute(
            builder: (_) => DirectPaymentScreen(refId: "${tx["refId"]}")));
      } else {
        Navigator.of(widget.pageContext).push(MaterialPageRoute(
            builder: (_) => TransactionDetailScreen(refId: "${tx["refId"]}")));
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        submitting = false;
        error = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        submitting = false;
        error = "Gagal memproses transaksi. Coba lagi.";
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final total = _total;
    final info = widget.inquiryInfo;
    final balance = context.watch<AppStore>().balance ?? 0;
    final qrisEnabled = _qrisEnabled;
    final selected = _selectedMethod;
    final balanceEnough = balance >= total;

    return SafeArea(
      child: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(
                      color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(12)),
                  child: const Icon(Icons.shopping_bag_outlined, color: Color(0xFF1D4ED8)),
                ),
                const SizedBox(width: 10),
                Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(plainText(widget.product["name"], maxLength: 90),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13)),
                  Text(widget.customerNo,
                      style: const TextStyle(fontSize: 10.5, color: Colors.grey)),
                ])),
              ]),
              if (info != null && info.isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC), borderRadius: BorderRadius.circular(10)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    if (info["customerName"] != null)
                      Text("Nama: ${info["customerName"]}", style: const TextStyle(fontSize: 10.5)),
                    if (info["period"] != null)
                      Text("Periode: ${info["period"]}", style: const TextStyle(fontSize: 10.5)),
                    if (info["tariff"] != null)
                      Text("Tarif/Day: ${info["tariff"]} · ${info["power"] ?? "-"} VA",
                          style: const TextStyle(fontSize: 10.5)),
                  ]),
                ),
              ],
              const SizedBox(height: 12),
              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                const Text("Total bayar", style: TextStyle(fontSize: 11, color: Colors.grey)),
                Text(formatIDR(total),
                    style: const TextStyle(
                        fontSize: 18, fontWeight: FontWeight.w900, color: Color(0xFF1D4ED8))),
              ]),
              const SizedBox(height: 12),

              // ── Metode pembayaran ─────────────────────────────────────
              Row(children: [
                Expanded(
                  child: _MethodTile(
                    title: "Saldo",
                    subtitle: formatIDR(balance),
                    icon: Icons.account_balance_wallet,
                    selected: selected == "saldo",
                    warning: balanceEnough ? null : "Saldo kurang",
                    onTap: () => setState(() => method = "saldo"),
                  ),
                ),
                if (qrisEnabled) ...[
                  const SizedBox(width: 10),
                  Expanded(
                    child: _MethodTile(
                      title: "QRIS",
                      subtitle: "Bayar langsung",
                      icon: Icons.qr_code_2,
                      selected: selected == "qris",
                      highlight: true,
                      onTap: () => setState(() => method = "qris"),
                    ),
                  ),
                ],
              ]),
              if (selected == "saldo" && !balanceEnough) ...[
                const SizedBox(height: 6),
                Text("Saldo kurang ${formatIDR(total - balance)} — pilih QRIS atau isi saldo dulu.",
                    style: const TextStyle(fontSize: 9.5, color: Color(0xFFB45309))),
              ],
              if (selected == "qris") ...[
                const SizedBox(height: 6),
                const Text("Bayar pakai QRIS / e-wallet — tanpa top-up. Jika gagal, dana masuk saldo.",
                    style: TextStyle(fontSize: 9.5, color: Color(0xFF047857))),
              ],

              const SizedBox(height: 14),
              if (error != null) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                      color: const Color(0xFFFEE2E2), borderRadius: BorderRadius.circular(10)),
                  child: Text(error!,
                      style: const TextStyle(fontSize: 11, color: Color(0xFFB91C1C))),
                ),
                const SizedBox(height: 10),
              ],
              PrimaryButton(
                label: selected == "qris" ? "Bayar dengan QRIS" : "Konfirmasi & Bayar",
                loading: submitting,
                onTap: () async {
                  final pin = await showPinDialog(context, title: "PIN Transaksi");
                  if (pin == null || submitting) return;
                  await _submit(pin);
                },
              ),
              const SizedBox(height: 6),
              Center(
                  child: Text(
                      selected == "qris"
                          ? "Pesanan diproses otomatis setelah pembayaran diterima."
                          : "Pastikan data benar — transaksi sukses tidak dapat dibatalkan.",
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 9, color: Colors.grey))),
            ],
          ),
        ),
      ),
    );
  }
}

class _MethodTile extends StatelessWidget {
  final String title;
  final String subtitle;
  final IconData icon;
  final bool selected;
  final bool highlight;
  final String? warning;
  final VoidCallback onTap;

  const _MethodTile({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.selected,
    required this.onTap,
    this.highlight = false,
    this.warning,
  });

  @override
  Widget build(BuildContext context) {
    final border = selected ? const Color(0xFF1D4ED8) : Colors.grey.shade300;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(11),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFFEFF6FF) : Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: border, width: selected ? 1.6 : 1),
        ),
        child: Row(children: [
          Icon(icon, size: 20, color: selected ? const Color(0xFF1D4ED8) : Colors.grey.shade600),
          const SizedBox(width: 8),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title,
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900)),
              Text(warning ?? subtitle,
                  style: TextStyle(
                      fontSize: 9,
                      color: warning != null
                          ? const Color(0xFFB45309)
                          : (highlight ? const Color(0xFF047857) : Colors.grey.shade600))),
            ]),
          ),
          if (selected)
            const Icon(Icons.check_circle, size: 16, color: Color(0xFF1D4ED8)),
        ]),
      ),
    );
  }
}
