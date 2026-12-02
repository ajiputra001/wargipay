import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'core/api.dart';
import 'core/store.dart';
import 'screens/home_shell.dart';
import 'screens/login_screen.dart';

final rootNavigatorKey = GlobalKey<NavigatorState>();

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const WargipayApp());
}

class WargipayApp extends StatefulWidget {
  const WargipayApp({super.key});
  @override
  State<WargipayApp> createState() => _WargipayAppState();
}

class _WargipayAppState extends State<WargipayApp> {
  final AppStore _store = AppStore();
  bool _routingToLogin = false;

  @override
  void initState() {
    super.initState();
    _store.addListener(_handleStoreChange);
    _store.bootstrap();
  }

  @override
  void dispose() {
    _store.removeListener(_handleStoreChange);
    _store.dispose();
    super.dispose();
  }

  /// Sesi ditolak backend → kembali ke login tanpa menunggu pengguna menekan
  /// tombol. Dijadwalkan setelah frame agar tidak mengubah tree saat build.
  void _handleStoreChange() {
    if (!_store.sessionExpired || _routingToLogin) return;
    _routingToLogin = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final nav = rootNavigatorKey.currentState;
      _store.clearSessionExpired();
      if (nav != null) {
        nav.pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => const LoginScreen(notice: "Sesi berakhir. Silakan masuk kembali.")),
          (_) => false,
        );
      }
      _routingToLogin = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider<AppStore>.value(
      value: _store,
      child: MaterialApp(
        navigatorKey: rootNavigatorKey,
        title: 'Wargipay',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          useMaterial3: true,
          colorSchemeSeed: const Color(0xFF1D4ED8),
          scaffoldBackgroundColor: const Color(0xFFF3F5FA),
          appBarTheme: const AppBarTheme(
            backgroundColor: Colors.white,
            elevation: 0.4,
            centerTitle: false,
            titleTextStyle: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w900,
              color: Color(0xFF0F172A),
            ),
          ),
          snackBarTheme: const SnackBarThemeData(
            behavior: SnackBarBehavior.floating,
          ),
        ),
        home: const BootGate(),
      ),
    );
  }
}

/// Cek sesi saat aplikasi dibuka: lanjut ke Home atau ke Login.
class BootGate extends StatefulWidget {
  const BootGate({super.key});
  @override
  State<BootGate> createState() => _BootGateState();
}

class _BootGateState extends State<BootGate> {
  @override
  void initState() {
    super.initState();
    _check();
  }

  Future<void> _check() async {
    await Api.instance.init();
    final store = context.read<AppStore>();
    // Tunggu bootstrap selesai (maks ±6 detik) supaya tidak berkedip ke login
    // saat sesi sebenarnya masih valid.
    final started = DateTime.now();
    while (store.booting && DateTime.now().difference(started) < const Duration(seconds: 6)) {
      await Future.delayed(const Duration(milliseconds: 80));
      if (!mounted) return;
    }
    if (!mounted) return;
    Navigator.of(context).pushReplacement(MaterialPageRoute(
      builder: (_) => store.isLoggedIn ? const HomeShell() : const LoginScreen(),
    ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            colors: [Color(0xFF1D4ED8), Color(0xFF0EA5E9)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        child: Center(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Image(image: const AssetImage("assets/brand/logo-wargipay-dark.png"), height: 46),
            const SizedBox(height: 10),
            const Text("Bayar & Isi Ulang, Semudah Itu.",
                style: TextStyle(color: Colors.white70, fontSize: 12)),
            const SizedBox(height: 26),
            const CircularProgressIndicator(color: Colors.white),
          ]),
        ),
      ),
    );
  }
}
