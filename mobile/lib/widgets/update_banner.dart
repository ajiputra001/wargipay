import 'package:flutter/material.dart';

import '../core/updater.dart';

/// Kartu "pembaruan tersedia" di beranda. Ketuk → unduh & pasang langsung.
class UpdateBanner extends StatelessWidget {
  const UpdateBanner({super.key});

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<Map?>(
      valueListenable: Updater.pending,
      builder: (context, info, _) {
        if (info == null) return const SizedBox.shrink();
        final version = "${info["version"] ?? ""}";

        return Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: InkWell(
            onTap: () => Updater.promptInstall(context),
            borderRadius: BorderRadius.circular(16),
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF1E40AF), Color(0xFF2563EB)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(16),
                boxShadow: [
                  BoxShadow(
                      color: const Color(0xFF1D4ED8).withOpacity(0.25),
                      blurRadius: 12,
                      offset: const Offset(0, 4)),
                ],
              ),
              child: Row(children: [
                Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.18),
                      borderRadius: BorderRadius.circular(11)),
                  child: const Icon(Icons.system_update_alt, color: Colors.white, size: 20),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text("Versi $version tersedia",
                        style: const TextStyle(
                            color: Colors.white, fontSize: 12, fontWeight: FontWeight.w900)),
                    const Text("Ketuk untuk perbarui — tanpa uninstall",
                        style: TextStyle(color: Colors.white70, fontSize: 9.5)),
                  ]),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                      color: Colors.white, borderRadius: BorderRadius.circular(99)),
                  child: const Text("Perbarui",
                      style: TextStyle(
                          color: Color(0xFF1D4ED8),
                          fontSize: 10,
                          fontWeight: FontWeight.w900)),
                ),
              ]),
            ),
          ),
        );
      },
    );
  }
}
