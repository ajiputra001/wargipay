import 'package:flutter/material.dart';

import '../core/updater.dart';
import 'account_screen.dart';
import 'deposit_screen.dart';
import 'history_screen.dart';
import 'home_screen.dart';
import 'inbox_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> with WidgetsBindingObserver {
  int index = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      Updater.primeFromCache();
      Updater.check(context, force: true);
      Updater.startPeriodic();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    Updater.stopPeriodic();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Setelah installer ditutup, verifikasi versi benar-benar berubah.
    if (state == AppLifecycleState.resumed) Updater.onResume(context);
  }

  void openTab(int i) => setState(() => index = i);

  void _openQris() {
    Navigator.of(context)
        .push(MaterialPageRoute(builder: (_) => const DepositScreen()))
        .then((_) {
      if (mounted) setState(() {});
    });
  }

  @override
  Widget build(BuildContext context) {
    // Tab Informasi memakai layar kotak masuk (broadcast admin).
    final pages = [
      HomeScreen(
        onOpenHistory: () => openTab(1),
        onOpenInbox: () => openTab(3),
      ),
      const HistoryScreen(),
      const InboxScreen(embedded: true),
      const AccountScreen(),
    ];
    final pageIndex = index <= 1 ? index : index - 1;

    return Scaffold(
      body: IndexedStack(index: pageIndex, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: (value) {
          if (value == 2) {
            _openQris();
            return;
          }
          setState(() => index = value);
        },
        height: 68,
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        destinations: [
          const NavigationDestination(
              icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: "Beranda"),
          const NavigationDestination(
              icon: Icon(Icons.receipt_long_outlined),
              selectedIcon: Icon(Icons.receipt_long),
              label: "Riwayat"),
          NavigationDestination(
            icon: Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF1E88E5), Color(0xFF1565C0)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF1565C0).withOpacity(0.35),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: const Icon(Icons.qr_code_2, color: Colors.white, size: 24),
            ),
            label: "QRIS",
          ),
          const NavigationDestination(
              icon: Icon(Icons.campaign_outlined),
              selectedIcon: Icon(Icons.campaign),
              label: "Informasi"),
          const NavigationDestination(
              icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: "Akun"),
        ],
      ),
    );
  }
}
