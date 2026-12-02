import 'package:flutter/material.dart';

/// Format angka rupiah: 1250000 → "Rp1.250.000".
String formatIDR(dynamic value) {
  final n = value is num ? value : num.tryParse("$value") ?? 0;
  final negative = n < 0;
  final s = n.abs().round().toString();
  final buf = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    buf.write(s[i]);
    final left = s.length - i - 1;
    if (left > 0 && left % 3 == 0) buf.write('.');
  }
  return "${negative ? '-' : ''}Rp$buf";
}

/// "1.250.000" / "Rp 1.250.000" → 1250000.
int parseRupiah(String input) {
  final digits = input.replaceAll(RegExp(r'\D'), '');
  return int.tryParse(digits) ?? 0;
}

/// Tanggal ringkas: "18 Nov 2026 · 14:05".
String formatDate(String? iso) {
  if (iso == null || iso.isEmpty) return "-";
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return "-";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  final hh = d.hour.toString().padLeft(2, '0');
  final mm = d.minute.toString().padLeft(2, '0');
  return "${d.day} ${months[d.month - 1]} ${d.year} · $hh:$mm";
}

/// Inisial aman untuk avatar — tidak pernah melempar pada nama kosong.
String initialsOf(dynamic name) {
  final value = "${name ?? ""}".trim();
  if (value.isEmpty) return "?";
  final parts = value.split(RegExp(r"\s+")).where((p) => p.isNotEmpty).toList();
  String firstChar(String s) {
    if (s.isEmpty) return "";
    final rune = s.runes.first;
    return String.fromCharCode(rune).toUpperCase();
  }

  if (parts.isEmpty) return "?";
  if (parts.length == 1) return firstChar(parts.first);
  return "${firstChar(parts.first)}${firstChar(parts.last)}";
}

String statusLabel(String status) {
  switch (status.toUpperCase()) {
    case "AWAITING_PAYMENT":
      return "Belum dibayar";
    case "PENDING":
      return "Menunggu";
    case "SUCCESS":
      return "Berhasil";
    case "FAILED":
      return "Gagal";
    case "EXPIRED":
      return "Kedaluwarsa";
    case "REFUNDED":
      return "Refund";
    default:
      return status;
  }
}

Color statusColor(String status) {
  switch (status.toUpperCase()) {
    case "SUCCESS":
      return const Color(0xFF059669);
    case "AWAITING_PAYMENT":
      return const Color(0xFFB45309);
    case "PENDING":
      return const Color(0xFFD97706);
    case "FAILED":
      return const Color(0xFFDC2626);
    case "EXPIRED":
      return const Color(0xFF64748B);
    case "REFUNDED":
      return const Color(0xFF334155);
    default:
      return const Color(0xFF475569);
  }
}

/// Sisa waktu ringkas: "12 menit 04 detik".
String formatCountdown(Duration d) {
  if (d.isNegative || d.inSeconds <= 0) return "kedaluwarsa";
  final m = d.inMinutes;
  final s = d.inSeconds % 60;
  if (m >= 60) {
    final h = d.inHours;
    final mm = d.inMinutes % 60;
    return "$h jam $mm menit";
  }
  if (m == 0) return "$s detik";
  return "$m menit ${s.toString().padLeft(2, '0')} detik";
}

const productTypeLabels = {
  "PULSA": "Pulsa",
  "DATA": "Paket Data",
  "MASA_AKTIF": "Masa Aktif",
  "PLN_TOKEN": "Token PLN",
  "E_WALLET": "E-Wallet",
  "GAME": "Game",
  "VOUCHER": "Voucher",
  "PLN_PASCABAYAR": "PLN Pascabayar",
  "PDAM": "PDAM",
  "BPJS": "BPJS",
  "INTERNET": "Internet",
  "TV": "TV Kabel",
};

/// Bersihkan teks dari provider yang masih mengandung HTML
/// (mis. `<p style="…"><span>Spesifikasi Produk</span></p>`).
///
/// Provider H2H kadang mengirim deskripsi dalam bentuk HTML; menampilkannya
/// mentah membuat daftar produk terlihat rusak. Fungsi ini mengubahnya jadi
/// teks biasa dengan baris baru di tempat yang wajar.
String plainText(dynamic value, {int maxLength = 300, bool inline = true}) {
  var text = "${value ?? ""}";
  if (text.isEmpty) return "";

  text = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n");

  text = text
      .replaceAll(RegExp(r"<\s*br\s*/?>", caseSensitive: false), "\n")
      .replaceAll(RegExp(r"<\s*/\s*(p|div|li|ul|ol|tr|h[1-6])\s*>", caseSensitive: false), "\n")
      .replaceAll(RegExp(r"<[^>]*>"), "")
      .replaceAll("&nbsp;", " ")
      .replaceAll("&amp;", "&")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&quot;", '"')
      .replaceAll("&#39;", "'")
      .replaceAll("&apos;", "'")
      .replaceAll("\u00c2\u00a0", " ")
      .replaceAll("\u00a0", " ")
      .replaceAll("\u00e2\u0080\u0099", "'")
      .replaceAll("\u00e2\u0080\u009c", '"')
      .replaceAll("\u00e2\u0080\u009d", '"')
      .replaceAll("\u00e2\u0080\u0093", "-")
      .replaceAll("\u00e2\u0080\u0094", "-")
      .replaceAll(RegExp(r"[ \t]+"), " ")
      .replaceAll(RegExp(r" ?\n ?"), "\n")
      .replaceAll(RegExp(r"\n{2,}"), "\n")
      .trim();

  // Untuk daftar produk, baris baru dilipat jadi spasi supaya preview 2 baris
  // tidak menyisakan celah kosong.
  if (inline) {
    text = text.replaceAll(RegExp(r"\s*\n\s*"), " ");
    text = text.replaceAll(RegExp(r" {2,}"), " ").trim();
  }

  if (text.length > maxLength) {
    text = "${text.substring(0, maxLength).trimRight()}…";
  }
  return text;
}
