import 'dart:async';

import 'package:flutter/material.dart';

import '../core/updater.dart';
import 'account_page.dart';
import 'history_page.dart';
import 'home_page.dart';
import 'services_page.dart';
import 'wallet_page.dart';

class AppShell extends StatefulWidget {
  const AppShell({super.key});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> with WidgetsBindingObserver {
  int index = 0;
  Timer? retryTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      Updater.primeFromCache();
      // Popup otomatis setiap aplikasi dibuka bila ada versi baru.
      Updater.check(context, force: true, promptOnBoot: true);
      Updater.startPeriodic();

      // Jaringan kadang belum siap tepat saat boot: ulangi sekali agar popup
      // tetap muncul tanpa menunggu pengguna menekan tombol manual.
      retryTimer = Timer(const Duration(seconds: 12), () {
        if (!mounted) return;
        if (Updater.pending.value == null) {
          Updater.check(context, promptOnBoot: true);
        }
      });
    });
  }

  @override
  void dispose() {
    retryTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    Updater.stopPeriodic();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Setelah installer ditutup, verifikasi apakah versi benar-benar berubah.
    if (state == AppLifecycleState.resumed) Updater.onResume(context);
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      HomePage(onNavigate: (value) => setState(() => index = value)),
      const ServicesPage(),
      const HistoryPage(),
      const WalletPage(),
      const AccountPage(),
    ];
    return Scaffold(
      body: IndexedStack(index: index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: (value) => setState(() => index = value),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded), label: 'Beranda'),
          NavigationDestination(icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view_rounded), label: 'Layanan'),
          NavigationDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long_rounded), label: 'Riwayat'),
          NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), selectedIcon: Icon(Icons.account_balance_wallet_rounded), label: 'Saldo'),
          NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person_rounded), label: 'Akun'),
        ],
      ),
    );
  }
}
