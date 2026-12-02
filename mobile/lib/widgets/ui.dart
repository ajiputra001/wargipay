import 'dart:ui';

import 'package:flutter/material.dart';

/// Logo operator bergaya brand (inisial + gradient warna asli provider).
class OperatorLogo extends StatelessWidget {
  final String operatorId;
  final double size;
  final bool withName;
  const OperatorLogo({super.key, required this.operatorId, this.size = 40, this.withName = false});

  static const Map<String, List<String>> _brand = {
    "TELKOMSEL": ["TSEL", "#E11D48", "#BE123C"],
    "INDOSAT": ["ISAT", "#F59E0B", "#D97706"],
    "XL": ["XL", "#2563EB", "#0284C7"],
    "AXIS": ["AXIS", "#7C3AED", "#6D28D9"],
    "TRI": ["TRI", "#DB2777", "#BE185D"],
    "SMARTFREN": ["SMART", "#EA580C", "#C2410C"],
    "PLN": ["PLN", "#F59E0B", "#B45309"],
    "PDAM": ["PDAM", "#0EA5E9", "#0284C7"],
    "BPJS": ["BPJS", "#16A34A", "#15803D"],
    "INTERNET": ["NET", "#0EA5E9", "#2563EB"],
    "GAME": ["GAME", "#DB2777", "#9333EA"],
    "DANA": ["DANA", "#118EEA", "#0B6FD0"],
    "GOPAY": ["GO", "#00AED6", "#0088C2"],
    "OVO": ["OVO", "#4C2A86", "#3B1F6B"],
    "SHOPEEPAY": ["SHP", "#EE4D2D", "#C2410C"],
    "LINKAJA": ["AJA", "#D71149", "#A50D3A"],
    "NETFLIX": ["N", "#E50914", "#B0060F"],
    "SPOTIFY": ["S", "#1DB954", "#12823B"],
    "VIDIO": ["V", "#E11D48", "#9F1239"],
    "VIU": ["VIU", "#F59E0B", "#B45309"],
    "IQIYI": ["IQ", "#22C55E", "#15803D"],
    "DISNEY": ["D+", "#0E7490", "#155E75"],
    "YOUTUBE": ["YT", "#DC2626", "#991B1B"],
    "WETV": ["WTV", "#7C3AED", "#5B21B6"],
  };

  @override
  Widget build(BuildContext context) {
    final key = operatorId.toUpperCase().replaceAll(RegExp(r"[^A-Z0-9]"), "");
    final info = _brand[key];
    final label = info?[0] ?? _fallbackLabel(operatorId);
    final c1 = Color(int.parse((info?[1] ?? "#334155").replaceAll("#", "0xFF")));
    final c2 = Color(int.parse((info?[2] ?? "#1E293B").replaceAll("#", "0xFF")));
    final logo = Container(
      width: size, height: size,
      decoration: BoxDecoration(
        gradient: LinearGradient(colors: [c1, c2], begin: Alignment.topLeft, end: Alignment.bottomRight),
        borderRadius: BorderRadius.circular(size * 0.28),
        boxShadow: [BoxShadow(color: c1.withOpacity( 0.25), blurRadius: 6, offset: const Offset(0, 2))],
      ),
      alignment: Alignment.center,
      child: Text(label, style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: size * 0.30)),
    );
    if (!withName) return logo;
    return Row(children: [
      logo, const SizedBox(width: 8),
      Flexible(child: Text(operatorName(operatorId), style: const TextStyle(fontWeight: FontWeight.w600))),
    ]);
  }

  /// Inisial untuk brand yang tidak ada di daftar (mis. "GO PAY" → "GP").
  static String _fallbackLabel(String raw) {
    final words = raw.trim().split(RegExp(r"[\s\-_]+")).where((w) => w.isNotEmpty).toList();
    if (words.isEmpty) return "?";
    if (words.length == 1) {
      final word = words.first.replaceAll(RegExp(r"[^A-Za-z0-9]"), "");
      if (word.isEmpty) return "?";
      return word.length <= 4 ? word.toUpperCase() : word.substring(0, 4).toUpperCase();
    }
    return words.take(3).map((w) => w[0]).join().toUpperCase();
  }

  static String operatorName(String id) {
    const names = {
      "TELKOMSEL": "Telkomsel", "INDOSAT": "Indosat Ooredoo", "XL": "XL Axiata",
      "AXIS": "AXIS", "TRI": "Tri Indonesia", "SMARTFREN": "Smartfren",
      "PLN": "PLN", "PDAM": "PDAM", "BPJS": "BPJS Kesehatan", "INTERNET": "Internet",
      "GAME": "Game", "DANA": "DANA", "GOPAY": "GoPay", "OVO": "OVO",
      "SHOPEEPAY": "ShopeePay", "LINKAJA": "LinkAja",
    };
    return names[id.toUpperCase()] ?? id;
  }
}

class StatusChip extends StatelessWidget {
  final String status;
  const StatusChip({super.key, required this.status});

  @override
  Widget build(BuildContext context) {
    final labels = {
      "AWAITING_PAYMENT": ("Belum dibayar", Color(0xFFFFEDD5), Color(0xFFC2410C)),
      "PENDING": ("Menunggu", Color(0xFFFEF3C7), Color(0xFFB45309)),
      "SUCCESS": ("Berhasil", Color(0xFFD1FAE5), Color(0xFF047857)),
      "FAILED": ("Gagal", Color(0xFFFEE2E2), Color(0xFFB91C1C)),
      "EXPIRED": ("Kedaluwarsa", Color(0xFFE2E8F0), Color(0xFF475569)),
      "REFUNDED": ("Refund", Color(0xFFE2E8F0), Color(0xFF334155)),
    };
    final label = labels[status.toUpperCase()] ?? (status, const Color(0xFFE2E8F0), const Color(0xFF475569));
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: label.$2, borderRadius: BorderRadius.circular(999)),
      child: Text(label.$1, style: TextStyle(color: label.$3, fontSize: 10.5, fontWeight: FontWeight.w800)),
    );
  }
}

class SectionCard extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  const SectionCard({super.key, required this.child, this.padding = const EdgeInsets.all(16)});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        boxShadow: [BoxShadow(color: Colors.black.withOpacity( 0.04), blurRadius: 10, offset: const Offset(0, 3))],
      ),
      child: child,
    );
  }
}

class PrimaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onTap;
  final bool loading;
  final Color color;
  final IconData? icon;
  const PrimaryButton({super.key, required this.label, this.onTap, this.loading = false, this.color = const Color(0xFF1D4ED8), this.icon});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity, height: 48,
      child: FilledButton(
        style: FilledButton.styleFrom(backgroundColor: color, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
        onPressed: loading ? null : onTap,
        child: loading
            ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white))
            : Row(mainAxisSize: MainAxisSize.min, children: [
                if (icon != null) ...[Icon(icon, size: 18), const SizedBox(width: 6)],
                Text(label, style: const TextStyle(fontWeight: FontWeight.w800)),
              ]),
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title, subtitle;
  const EmptyState({super.key, required this.icon, required this.title, required this.subtitle});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 44, color: Colors.grey.shade400),
          const SizedBox(height: 10),
          Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
          const SizedBox(height: 4),
          Text(subtitle, textAlign: TextAlign.center,
              style: TextStyle(fontSize: 11, color: Colors.grey.shade600)),
        ]),
      ),
    );
  }
}
