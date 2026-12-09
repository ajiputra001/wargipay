import 'package:flutter/material.dart';

String formatIDR(dynamic value) {
  final number = value is num ? value.round() : int.tryParse('$value') ?? 0;
  final negative = number < 0;
  final raw = number.abs().toString();
  final buffer = StringBuffer();
  for (var index = 0; index < raw.length; index++) {
    buffer.write(raw[index]);
    final remaining = raw.length - index - 1;
    if (remaining > 0 && remaining % 3 == 0) buffer.write('.');
  }
  return '${negative ? '-' : ''}Rp$buffer';
}

int parseRupiah(String input) => int.tryParse(input.replaceAll(RegExp(r'\D'), '')) ?? 0;

String formatDate(String? raw) {
  final date = raw == null ? null : DateTime.tryParse(raw)?.toLocal();
  if (date == null) return '-';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return '${date.day} ${months[date.month - 1]} ${date.year} · ${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
}

/// Hasil parsing SN token PLN dari provider.
class PlnTokenParts {
  final String formatted;
  final String digits;
  final List<String> extras;

  const PlnTokenParts({required this.formatted, required this.digits, required this.extras});
}

/// Pisahkan nomor token 20 digit dari SN Digiflazz. SN mentah biasanya
/// "1234-5678-9012-3456-7890/10000/321098765432/251202/.../PLN/10000/OK"
/// sehingga token tercampur dengan info lain bila ditampilkan mentah.
PlnTokenParts? parsePlnToken(String sn) {
  final clean = sn.replaceAll('\n', ' ').trim();
  if (clean.isEmpty) return null;

  RegExpMatch? match = RegExp(r'(\d{4})[-\s](\d{4})[-\s](\d{4})[-\s](\d{4})[-\s](\d{4})').firstMatch(clean);
  if (match != null) {
    final groups = [match.group(1)!, match.group(2)!, match.group(3)!, match.group(4)!, match.group(5)!];
    final extras = _plnExtras(clean.replaceRange(match.start, match.end, ''), groups);
    return PlnTokenParts(formatted: groups.join(' '), digits: groups.join(), extras: extras);
  }

  final solid = RegExp(r'\d{20}').firstMatch(clean);
  if (solid != null) {
    final digits = solid.group(0)!;
    final formatted = [for (var i = 0; i < 20; i += 4) digits.substring(i, i + 4)].join(' ');
    final extras = _plnExtras(clean.replaceRange(solid.start, solid.end, ''), [digits]);
    return PlnTokenParts(formatted: formatted, digits: digits, extras: extras);
  }
  return null;
}

/// Sisa SN setelah token: pecah per "/" lalu beri label bila dikenali
/// (ID pelanggan, tanggal ddmmdd, angka referensi). Segmen kosong/OK dibuang.
List<String> _plnExtras(String remainder, List<String> tokenGroups) {
  var cleaned = remainder;
  for (final group in tokenGroups) {
    cleaned = cleaned.replaceAll(group, ' ');
  }
  final segments = cleaned.split('/').map((part) => part.replaceAll(RegExp(r'^[-\s]+|[-\s]+$'), '')).where((part) => part.isNotEmpty && part.toUpperCase() != 'OK' && part != '0').toList();
  return segments.take(8).toList();
}

String initialsOf(String value) {
  final parts = value.trim().split(RegExp(r'\s+')).where((part) => part.isNotEmpty).toList();
  if (parts.isEmpty) return '?';
  if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
  return '${parts.first.substring(0, 1)}${parts.last.substring(0, 1)}'.toUpperCase();
}

/// Bersihkan teks dari provider yang masih mengandung HTML menjadi teks biasa.
String plainText(dynamic value, {int maxLength = 600, bool inline = false}) {
  var text = '${value ?? ''}';
  if (text.isEmpty) return '';
  text = text
      .replaceAll('\r\n', '\n')
      .replaceAll(RegExp(r'<\s*br\s*/?>', caseSensitive: false), '\n')
      .replaceAll(RegExp(r'<\s*/\s*(p|div|li|ul|ol|tr|h[1-6])\s*>', caseSensitive: false), '\n')
      .replaceAll(RegExp(r'<[^>]*>'), '')
      .replaceAll('&nbsp;', ' ')
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#39;', "'")
      .replaceAll('&apos;', "'")
      .replaceAll(RegExp(r'[ \t]+'), ' ')
      .replaceAll(RegExp(r' ?\n ?'), '\n')
      .replaceAll(RegExp(r'\n{2,}'), '\n')
      .trim();
  if (inline) {
    text = text.replaceAll(RegExp(r'\s*\n\s*'), ' ').replaceAll(RegExp(r' {2,}'), ' ').trim();
  }
  if (text.length > maxLength) text = '${text.substring(0, maxLength).trimRight()}…';
  return text;
}

String statusLabel(String status) => switch (status.toUpperCase()) {
      'AWAITING_PAYMENT' => 'Belum dibayar',
      'PENDING' => 'Diproses',
      'SUCCESS' => 'Berhasil',
      'FAILED' => 'Gagal',
      'EXPIRED' => 'Kedaluwarsa',
      'REFUNDED' => 'Refund',
      _ => status,
    };

Color statusColor(String status) => switch (status.toUpperCase()) {
      'SUCCESS' => const Color(0xFF047857),
      'AWAITING_PAYMENT' => const Color(0xFFB45309),
      'PENDING' => const Color(0xFFB45309),
      'FAILED' => const Color(0xFFBE123C),
      'EXPIRED' => const Color(0xFF64748B),
      'REFUNDED' => const Color(0xFF475569),
      _ => const Color(0xFF475569),
    };

String categoryLabel(String slug) => switch (slug) {
      'pulsa' => 'Pulsa',
      'paket-data' => 'Paket Data',
      'masa-aktif' => 'Masa Aktif',
      'pln' => 'Token PLN',
      'ewallet' => 'E-Wallet',
      'game' => 'Voucher Game',
      'streaming' => 'Streaming',
      'apps' => 'Aplikasi',
      'pascabayar' => 'Tagihan',
      'pln-pascabayar' => 'PLN Pascabayar',
      'bpjs' => 'BPJS Kesehatan',
      'internet-tv' => 'Internet & TV',
      'pbb' => 'PBB & Pajak',
      'gas-pascabayar' => 'Gas Negara',
      'multifinance' => 'Multifinance',
      'ewallet-pascabayar' => 'Tagihan E-Wallet',
      'pdam' => 'PDAM / Air',
      _ => slug,
    };

String operatorLabel(String operator) => switch (operator) {
      'TELKOMSEL' => 'Telkomsel',
      'INDOSAT' => 'Indosat',
      'SMARTFREN' => 'Smartfren',
      'SHOPEEPAY' => 'ShopeePay',
      'GOPAY' => 'GoPay',
      'DANA' => 'DANA',
      'OTHER' => 'Lainnya',
      _ => operator,
    };
