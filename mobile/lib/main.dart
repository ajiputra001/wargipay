import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'core/store.dart';
import 'core/theme.dart';
import 'screens/app_shell.dart';
import 'screens/login_page.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    ChangeNotifierProvider(
      create: (_) => AppController()..bootstrap(),
      child: const WargipayApp(),
    ),
  );
}

class WargipayApp extends StatelessWidget {
  const WargipayApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Wargipay',
        debugShowCheckedModeBanner: false,
        theme: buildAppTheme(),
        home: const AppGate(),
      );
}

class AppGate extends StatelessWidget {
  const AppGate({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    if (app.booting) return const BootPage();
    if (!app.isLoggedIn) return LoginPage(notice: app.sessionNotice);
    return const AppShell();
  }
}

class BootPage extends StatelessWidget {
  const BootPage({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [Color(0xFF1D4ED8), Color(0xFF38BDF8)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          child: Center(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Image.asset('assets/brand/logo-wargipay-dark.png', height: 48),
              const SizedBox(height: 16),
              const Text('Native PPOB untuk kebutuhan harianmu', style: TextStyle(color: Colors.white70, fontSize: 13)),
              const SizedBox(height: 30),
              const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5)),
            ]),
          ),
        ),
      );
}
