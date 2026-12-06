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

String initialsOf(String value) {
  final parts = value.trim().split(RegExp(r'\s+')).where((part) => part.isNotEmpty).toList();
  if (parts.isEmpty) return '?';
  if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
  return '${parts.first.substring(0, 1)}${parts.last.substring(0, 1)}'.toUpperCase();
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
