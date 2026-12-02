import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'notify.dart';

/// State global aplikasi: sesi, saldo, favorit (repeat order).
///
/// Semua akses jaringan lewat [Api]; kelas ini hanya menyimpan status yang
/// dipakai bersama antar layar dan memberi tahu UI saat berubah.
class AppStore extends ChangeNotifier {
  Map? user;
  int? balance;
  bool booting = true;

  /// Di-set ketika backend menolak sesi (401) — root widget mengarahkan
  /// pengguna ke layar login lalu membersihkannya lewat [clearSessionExpired].
  bool sessionExpired = false;

  List<Map> favorites = [];

  /// Konten dari server: banner, broadcast, konfigurasi brand.
  List<Map> banners = [];
  List<Map> broadcasts = [];
  int unreadBroadcasts = 0;
  Map<String, dynamic>? config;

  bool get isLoggedIn => user != null;
  bool get isAdmin => user?["role"] == "ADMIN" || user?["role"] == "SUPERADMIN";

  String get displayName {
    final name = "${user?["name"] ?? ""}".trim();
    return name.isEmpty ? "Pengguna" : name;
  }

  Future<void> bootstrap() async {
    await Api.instance.init();
    Api.instance.onUnauthorized = _handleUnauthorized;
    unawaited(Notify.init().catchError((_) {}));
    await _loadFavorites();
    Api.instance.suppressUnauthorized = true;
    try {
      final me = await Api.instance.me();
      user = me;
      if (me != null) await refreshWallet();
    } catch (_) {
      // Jaringan bermasalah saat boot bukan alasan menghapus sesi tersimpan;
      // pengguna tetap diarahkan ke login dan bisa memakai "Cek koneksi".
      user = null;
    } finally {
      Api.instance.suppressUnauthorized = false;
    }
    booting = false;
    notifyListeners();
    if (user != null) {
      unawaited(loadConfig());
      unawaited(loadBroadcasts());
    }
  }

  Future<void> refreshMe() async {
    final me = await Api.instance.me();
    user = me;
    if (me == null) balance = null;
    notifyListeners();
  }

  Future<void> refreshWallet() async {
    final w = await Api.instance.wallet();
    balance = (w["balance"] as num?)?.toInt() ?? 0;
    notifyListeners();
  }

  Future<void> login(String identifier, String password) async {
    final me = await Api.instance.login(identifier, password);
    user = me;
    sessionExpired = false;
    await _loadFavorites();
    await refreshWallet();
    notifyListeners();
    unawaited(loadConfig());
    unawaited(loadBroadcasts());
  }

  Future<void> register(Map<String, dynamic> payload) async {
    final me = await Api.instance.register(payload);
    user = me;
    sessionExpired = false;
    await _loadFavorites();
    await refreshWallet();
    notifyListeners();
    unawaited(loadConfig());
    unawaited(loadBroadcasts());
  }

  Future<void> logout() async {
    await Api.instance.logout();
    user = null;
    balance = null;
    favorites = [];
    broadcasts = [];
    banners = [];
    unreadBroadcasts = 0;
    notifyListeners();
  }

  // ── Konten server (banner, broadcast, konfigurasi) ────────────────────────

  Future<void> loadConfig() async {
    try {
      final data = await Api.instance.appConfig();
      config = Map<String, dynamic>.from(data);
      notifyListeners();
    } catch (_) {}
  }

  /// Ambil banner + broadcast. Broadcast baru memunculkan notifikasi lokal
  /// satu kali; jumlah belum dibaca dipakai untuk badge di beranda.
  bool _loadingBroadcasts = false;

  Future<void> loadBroadcasts({bool notify = true}) async {
    if (_loadingBroadcasts) return;
    _loadingBroadcasts = true;
    try {
      final results = await Future.wait([
        Api.instance.banners(),
        Api.instance.broadcasts(),
      ]);
      banners = results[0];
      broadcasts = results[1];

      final read = await _loadIdSet("broadcast.read");
      final notified = await _loadIdSet("broadcast.notified");
      unreadBroadcasts = broadcasts.where((b) => !read.contains("${b["id"]}")).length;

      if (notify) {
        final fresh = broadcasts.where((b) => !notified.contains("${b["id"]}")).take(3).toList();
        for (final item in fresh) {
          await Notify.show(
            title: "${item["title"] ?? "Info Wargipay"}",
            body: "${item["body"] ?? ""}",
          );
        }
        if (fresh.isNotEmpty) {
          await _saveIdSet("broadcast.notified", {
            ...notified,
            ...fresh.map((b) => "${b["id"]}"),
          });
        }
      }
      notifyListeners();
    } catch (_) {
      // konten pelengkap: beranda tetap tampil walau gagal memuat.
    } finally {
      _loadingBroadcasts = false;
    }
  }

  Future<void> markBroadcastsRead() async {
    final read = await _loadIdSet("broadcast.read");
    await _saveIdSet("broadcast.read", {
      ...read,
      ...broadcasts.map((b) => "${b["id"]}"),
    });
    unreadBroadcasts = 0;
    notifyListeners();
  }

  void clearSessionExpired() {
    if (!sessionExpired) return;
    sessionExpired = false;
    notifyListeners();
  }

  void _handleUnauthorized() {
    if (user == null && sessionExpired) return;
    user = null;
    balance = null;
    sessionExpired = true;
    notifyListeners();
  }

  // ── Favorit / repeat order (per akun) ─────────────────────────────────────
  String get _favoritesKey {
    final id = user?["id"];
    return id == null ? "favorites.guest" : "favorites.$id";
  }

  Future<void> _loadFavorites() async {
    favorites = [];
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_favoritesKey);
    if (raw == null) return;
    try {
      favorites = (jsonDecode(raw) as List)
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
    } catch (_) {
      favorites = [];
    }
  }

  Future<void> saveFavorite(Map item) async {
    final key = "${item["productId"]}|${item["customerNo"]}";
    favorites.removeWhere((f) => "${f["productId"]}|${f["customerNo"]}" == key);
    favorites.insert(0, item);
    if (favorites.length > 12) favorites = favorites.sublist(0, 12);
    await _persistFavorites();
  }

  Future<void> removeFavorite(Map item) async {
    final key = "${item["productId"]}|${item["customerNo"]}";
    favorites.removeWhere((f) => "${f["productId"]}|${f["customerNo"]}" == key);
    await _persistFavorites();
  }

  bool isFavorite(Map item) => favorites.any((f) =>
      "${f["productId"]}|${f["customerNo"]}" == "${item["productId"]}|${item["customerNo"]}");

  Future<void> _persistFavorites() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_favoritesKey, jsonEncode(favorites));
    notifyListeners();
  }

  // ── Set id tersimpan (per akun) ───────────────────────────────────────────
  String _userScopedKey(String name) {
    final id = user?["id"] ?? "guest";
    return "$name.$id";
  }

  Future<Set<String>> _loadIdSet(String name) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_userScopedKey(name));
      if (raw == null || raw.isEmpty) return <String>{};
      return (jsonDecode(raw) as List).map((e) => "$e").toSet();
    } catch (_) {
      return <String>{};
    }
  }

  Future<void> _saveIdSet(String name, Set<String> ids) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final list = ids.toList();
      // simpan maksimum 200 id terakhir agar prefs tidak membengkak.
      final trimmed = list.length > 200 ? list.sublist(list.length - 200) : list;
      await prefs.setString(_userScopedKey(name), jsonEncode(trimmed));
    } catch (_) {}
  }
}
