import 'dart:async';

import 'package:flutter/foundation.dart';

import 'api.dart';
import 'models.dart';

class AppController extends ChangeNotifier {
  final Api api = Api.instance;

  UserModel? user;
  int balance = 0;
  List<CategoryModel> categories = const [];
  List<BannerModel> banners = const [];
  List<JsonMap> broadcasts = const [];
  List<TransactionModel> recentTransactions = const [];
  JsonMap config = <String, dynamic>{};
  bool booting = true;
  bool refreshing = false;
  String? startupError;
  String? sessionNotice;

  bool get isLoggedIn => user != null;
  bool get isAdmin => user?.isAdmin ?? false;
  String get displayName => user?.name ?? 'Pengguna';
  bool get qrisEnabled => config['qrisEnabled'] == true;
  String get csWhatsapp => jsonString(config['csWhatsapp']);

  AppController() {
    api.onUnauthorized = _expireSession;
  }

  Future<void> bootstrap() async {
    await api.init();
    try {
      final current = await api.me();
      if (current != null) {
        user = current;
        balance = current.balance;
        await refreshHome(silent: true);
      }
    } on ApiException catch (error) {
      if (!error.isNetwork) startupError = error.message;
    } catch (_) {
      startupError = 'Aplikasi belum dapat terhubung ke server.';
    } finally {
      booting = false;
      notifyListeners();
    }
  }

  Future<void> login(String identifier, String password) async {
    final account = await api.login(identifier.trim(), password);
    user = account;
    balance = account.balance;
    sessionNotice = null;
    notifyListeners();
    await refreshHome();
  }

  Future<void> register(JsonMap payload) async {
    final account = await api.register(payload);
    user = account;
    balance = account.balance;
    sessionNotice = null;
    notifyListeners();
    await refreshHome();
  }

  Future<void> logout() async {
    await api.logout();
    user = null;
    balance = 0;
    categories = const [];
    recentTransactions = const [];
    broadcasts = const [];
    banners = const [];
    notifyListeners();
  }

  Future<void> refreshHome({bool silent = false}) async {
    if (!silent) {
      refreshing = true;
      notifyListeners();
    }
    try {
      // Konten inti tidak boleh gagal hanya karena banner/pengumuman sedang
      // tidak tersedia. Ini membuat home tetap usable saat media promo error.
      final core = await Future.wait<dynamic>([
        api.me(),
        api.wallet(),
        api.categories(),
        api.transactions(),
        api.appConfig(),
      ]);
      final account = core[0] as UserModel?;
      if (account != null) user = account;
      final wallet = core[1] as JsonMap;
      balance = jsonInt(wallet['balance']);
      categories = core[2] as List<CategoryModel>;
      final transactionData = core[3] as JsonMap;
      recentTransactions = _transactionList(transactionData['items']);
      config = core[4] as JsonMap;
      try {
        banners = await api.banners();
      } catch (_) {
        banners = const [];
      }
      try {
        broadcasts = await api.broadcasts();
      } catch (_) {
        broadcasts = const [];
      }
      startupError = null;
    } on ApiException catch (error) {
      if (error.status == 401) return;
      startupError = error.message;
      rethrow;
    } finally {
      refreshing = false;
      notifyListeners();
    }
  }

  Future<void> refreshBalance() async {
    final wallet = await api.wallet();
    balance = jsonInt(wallet['balance']);
    notifyListeners();
  }

  void _expireSession() {
    if (user == null) return;
    user = null;
    balance = 0;
    sessionNotice = 'Sesi berakhir. Silakan masuk kembali.';
    notifyListeners();
  }

  List<TransactionModel> _transactionList(dynamic value) {
    if (value is! List) return const [];
    return value.map((item) => TransactionModel.fromJson(Map<String, dynamic>.from(item as Map))).toList();
  }

}
