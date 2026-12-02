import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Error dari backend atau dari lapisan transport.
///
/// [message] selalu aman ditampilkan ke pengguna. [detail] berisi jejak teknis
/// (mis. "wargipay.ajiputra.my.id: ok · 43.156.231.4: koneksi ditolak") dan
/// hanya ditampilkan kecil di bawah pesan utama.
class ApiException implements Exception {
  final String message;
  final String code;
  final int status;
  final String? detail;

  ApiException(this.message, {this.code = "ERROR", this.status = 0, this.detail});

  bool get isNetwork => code == "NETWORK_ERROR";
  bool get isUnauthorized => status == 401 || code == "UNAUTHORIZED";

  @override
  String toString() => detail == null ? message : "$message ($detail)";
}

/// Hasil pemeriksaan satu jalur server.
class ServerProbe {
  final String base;
  final bool ok;
  final int latencyMs;
  final String note;

  const ServerProbe(this.base, this.ok, this.latencyMs, this.note);

  String get host => Uri.tryParse(base)?.host ?? base;

  String get label => ok ? "$host: ok ${latencyMs}ms" : "$host: gagal ($note)";
}

/// Klien REST Wargipay.
///
/// Sesi memakai cookie `wgp_session` (httpOnly) dari backend Next.js.
/// Cookie disimpan persisten dengan penanganan kegagalan storage: bila file
/// cookie rusak (penyebab `CookieManagerLoadException`), store di-reset dan
/// proses login tetap jalan — bukan berubah jadi "tidak dapat terhubung".
///
/// Dua jalur koneksi: domain utama (Cloudflare) dan IP VPS langsung. Klien
/// memeriksa keduanya sebelum request pertama, memilih yang hidup, lalu
/// berpindah otomatis bila jalur aktif mati.
class Api {
  Api._();
  static final Api instance = Api._();

  static const String primaryBaseUrl = "https://wargipay.ajiputra.my.id";
  static const String fallbackBaseUrl = "http://43.156.231.4";
  static const List<String> candidates = [primaryBaseUrl, fallbackBaseUrl];

  static const String _basePrefKey = "wargipay.base_url";
  static const String _tokenKey = "wargipay.session_token";
  static const String _probePath = "/api/app/version";

  static const Duration _probeConnect = Duration(seconds: 6);
  static const Duration _probeReceive = Duration(seconds: 8);
  static const Duration _downFor = Duration(seconds: 45);
  static const Duration _probeFresh = Duration(minutes: 2);

  Dio? _dio;
  CookieJar? _cookies;
  bool _persistentCookies = true;
  bool _ready = false;

  String _baseUrl = primaryBaseUrl;
  final Map<String, int> _latency = {};
  final Map<String, DateTime> _downUntil = {};

  List<ServerProbe> _lastProbe = const [];
  DateTime? _probedAt;
  Future<void>? _probing;

  /// Token sesi (Bearer). Disimpan di SharedPreferences supaya login tetap
  /// bertahan walau cookie jar di perangkat gagal membaca/menulis berkas.
  String? _token;

  /// Dipanggil saat backend menolak sesi (401) — pemilik aplikasi mengarahkan
  /// pengguna kembali ke layar login. Dibatasi agar tidak spam.
  void Function()? onUnauthorized;
  DateTime? _lastUnauthorizedAt;

  /// Saat true, respons 401 tidak memicu [onUnauthorized] (dipakai ketika
  /// aplikasi sedang memeriksa sesi saat boot, bukan karena sesi ditolak).
  bool suppressUnauthorized = false;

  String get baseUrl => _baseUrl;
  bool get ready => _ready;
  bool get usingFallback => _baseUrl != primaryBaseUrl;
  bool get persistentCookies => _persistentCookies;
  List<ServerProbe> get lastProbe => _lastProbe;

  // ── Bootstrap ─────────────────────────────────────────────────────────────

  Future<void> init() async {
    if (_ready) return;

    try {
      final prefs = await SharedPreferences.getInstance();
      final cached = prefs.getString(_basePrefKey);
      if (cached != null && candidates.contains(cached)) _baseUrl = cached;
      _token = prefs.getString(_tokenKey);
    } catch (_) {}

    _cookies = await _openCookieStore();

    final dio = Dio(BaseOptions(
      baseUrl: _baseUrl,
      connectTimeout: const Duration(seconds: 12),
      sendTimeout: const Duration(seconds: 20),
      receiveTimeout: const Duration(seconds: 40),
      headers: {
        "Accept": "application/json",
        if (_token != null && _token!.isNotEmpty) "Authorization": "Bearer $_token",
      },
      validateStatus: (_) => true,
      followRedirects: true,
      maxRedirects: 3,
    ));
    dio.interceptors.add(_CookieInterceptor(
      () => _cookies,
      () => _switchToMemoryCookies(),
    ));
    _dio = dio;
    _ready = true;

    // Migrasi sesi lama: cookie yang masih valid disalin jadi token Bearer
    // agar pengguna tidak perlu login ulang setelah pembaruan aplikasi.
    await _backfillTokenFromCookies();

    unawaited(refreshBase());
  }

  Future<void> _ensureReady() async {
    if (!_ready) await init();
  }

  /// Buka penyimpanan cookie. Kalau file-nya rusak atau tidak bisa dibaca,
  /// hapus lalu coba sekali lagi; gagal juga → pakai cookie jar di memori
  /// supaya sesi tetap bisa dipakai selama aplikasi berjalan.
  Future<CookieJar> _openCookieStore() async {
    final probeUri = Uri.parse(primaryBaseUrl);
    PersistCookieJar? jar;
    try {
      jar = PersistCookieJar(ignoreExpires: true);
      await jar.loadForRequest(probeUri);
      return jar;
    } catch (_) {
      // Coba sekali lagi tanpa menghapus: kegagalan sering hanya transient
      // (storage belum siap). Menghapus di sini akan memaksa logout.
      try {
        if (jar == null) throw StateError("cookie storage unavailable");
        await jar.loadForRequest(probeUri);
        return jar;
      } catch (_) {
        _persistentCookies = false;
        return CookieJar();
      }
    }
  }

  void _switchToMemoryCookies() {
    if (!_persistentCookies) return;
    _persistentCookies = false;
    _cookies = CookieJar();
  }

  // ── Pemilihan jalur ───────────────────────────────────────────────────────

  bool _isDown(String base) {
    final until = _downUntil[base];
    return until != null && until.isAfter(DateTime.now());
  }

  void _markDown(String base) => _downUntil[base] = DateTime.now().add(_downFor);

  void _markUp(String base, int latencyMs) {
    _downUntil.remove(base);
    _latency[base] = latencyMs;
  }

  /// Bila belum ada token tapi cookie sesi lama masih tersimpan, pakai
  /// nilainya sebagai token (cookie berisi JWT yang sama).
  Future<void> _backfillTokenFromCookies() async {
    if (_token != null && _token!.isNotEmpty) return;
    final jar = _cookies;
    if (jar == null) return;
    for (final base in candidates) {
      try {
        final cookies = await jar.loadForRequest(Uri.parse(base));
        for (final cookie in cookies) {
          if (cookie.name == "wgp_session" && cookie.value.isNotEmpty) {
            await _saveToken(cookie.value);
            return;
          }
        }
      } catch (_) {}
    }
  }

  Future<void> _saveToken(String? token) async {
    final value = (token ?? "").trim();
    _token = value.isEmpty ? null : value;
    final headers = _dio?.options.headers;
    if (headers != null) {
      if (_token == null) {
        headers.remove("Authorization");
      } else {
        headers["Authorization"] = "Bearer $_token";
      }
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      if (_token == null) {
        await prefs.remove(_tokenKey);
      } else {
        await prefs.setString(_tokenKey, _token!);
      }
    } catch (_) {}
  }

  void _switchBase(String url) {
    if (_baseUrl == url) return;
    _baseUrl = url;
    _dio?.options.baseUrl = url;
    SharedPreferences.getInstance()
        .then((p) => p.setString(_basePrefKey, url))
        .catchError((_) => false);
  }

  List<String> _orderedBases() {
    final list = [...candidates];
    final current = _baseUrl;
    list.sort((a, b) {
      if (a == current) return -1;
      if (b == current) return 1;
      return (_latency[a] ?? 1 << 20).compareTo(_latency[b] ?? 1 << 20);
    });
    return list;
  }

  /// Cek kedua jalur dan pilih yang hidup.
  ///
  /// Jalur aktif dipertahankan selama masih sehat: cookie sesi terikat host,
  /// jadi berpindah host di tengah sesi akan membuat pengguna terlihat logout.
  Future<void> refreshBase({bool force = false}) {
    final running = _probing;
    if (running != null) return running;
    if (!force && _probedAt != null && DateTime.now().difference(_probedAt!) < _probeFresh) {
      if (_lastProbe.any((p) => p.base == _baseUrl && p.ok)) return Future.value();
    }
    return _probing = _probeAll().whenComplete(() => _probing = null);
  }

  Future<void> _probeAll() async {
    final probe = Dio(BaseOptions(
      connectTimeout: _probeConnect,
      receiveTimeout: _probeReceive,
      validateStatus: (_) => true,
      followRedirects: true,
      maxRedirects: 3,
      headers: {"Accept": "application/json"},
    ));

    final results = await Future.wait(candidates.map((base) async {
      final sw = Stopwatch()..start();
      try {
        final res = await probe.get("$base$_probePath");
        sw.stop();
        final body = res.data;
        final healthy = res.statusCode == 200 && body is Map && body["success"] == true;
        healthy ? _markUp(base, sw.elapsedMilliseconds) : _markDown(base);
        return ServerProbe(base, healthy, sw.elapsedMilliseconds, healthy ? "ok" : "HTTP ${res.statusCode}");
      } catch (e) {
        sw.stop();
        _markDown(base);
        return ServerProbe(base, false, sw.elapsedMilliseconds, _reasonOf(e));
      }
    }));

    _lastProbe = results;
    _probedAt = DateTime.now();

    final healthy = results.where((r) => r.ok).toList()
      ..sort((a, b) => a.latencyMs.compareTo(b.latencyMs));
    if (healthy.isEmpty) return;
    if (!healthy.any((r) => r.base == _baseUrl)) _switchBase(healthy.first.base);
  }

  /// Diagnosa manual ("Cek koneksi server").
  Future<List<ServerProbe>> diagnose() async {
    await _ensureReady();
    await refreshBase(force: true);
    return _lastProbe;
  }

  // ── Transport ─────────────────────────────────────────────────────────────

  bool _isTransportError(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.connectionError:
      case DioExceptionType.badCertificate:
      case DioExceptionType.unknown:
        return true;
      default:
        return false;
    }
  }

  bool _isCookieError(Object error) {
    final text = error.runtimeType.toString();
    return text.contains("CookieManager");
  }

  String _reasonOf(Object error) {
    if (error is DioException) {
      switch (error.type) {
        case DioExceptionType.connectionTimeout:
          return "waktu koneksi habis";
        case DioExceptionType.sendTimeout:
        case DioExceptionType.receiveTimeout:
          return "server tidak merespons";
        case DioExceptionType.badCertificate:
          return "sertifikat TLS ditolak";
        default:
          break;
      }
      final inner = error.error;
      if (inner != null) return _reasonOf(inner);
      return error.message ?? error.type.name;
    }
    if (_isCookieError(error)) return "penyimpanan sesi bermasalah";
    if (error is HandshakeException || error is TlsException) return "sertifikat TLS ditolak";
    if (error is TimeoutException) return "waktu habis";
    if (error is SocketException) {
      final code = error.osError?.errorCode;
      switch (code) {
        case 7:
        case 101:
          return "host tidak terjangkau";
        case 8:
          return "DNS gagal";
        case 111:
        case 61:
          return "koneksi ditolak";
        default:
          return error.osError?.message ?? "koneksi gagal";
      }
    }
    return error.runtimeType.toString();
  }

  String _label(String base) => Uri.tryParse(base)?.host ?? base;

  Future<Response> _send(Future<Response> Function(Dio dio) run) async {
    await _ensureReady();
    final order = _orderedBases();
    final live = order.where((b) => !_isDown(b)).toList();
    final bases = live.isNotEmpty ? live : order;

    final errors = <String>[];
    for (final base in bases) {
      _switchBase(base);
      try {
        return await run(_dio!);
      } on DioException catch (e) {
        if (!_isTransportError(e)) rethrow;
        _markDown(base);
        errors.add("${_label(base)}: ${_reasonOf(e)}");
      }
    }
    throw ApiException(
      "Tidak dapat terhubung ke server.",
      code: "NETWORK_ERROR",
      detail: errors.isEmpty ? null : errors.join(" · "),
    );
  }

  dynamic _unwrap(Response response) {
    final body = response.data;
    if (body is! Map) {
      if (response.statusCode != null && response.statusCode! < 400) return body;
      throw ApiException("Respons server tidak valid.",
          code: "INVALID_RESPONSE", status: response.statusCode ?? 0);
    }
    final success = body["success"] == true;
    if (!success || (response.statusCode ?? 500) >= 400) {
      final err = body["error"] as Map?;
      final code = (err?["code"] as String?) ?? "REQUEST_FAILED";
      final status = response.statusCode ?? 0;
      if (status == 401 && code == "UNAUTHORIZED") {
        _saveToken(null);
      }
      if (status == 401 && code == "UNAUTHORIZED" && !suppressUnauthorized) {
        // Sesi habis: beri tahu lapisan aplikasi, paling sering sekali / 4 detik.
        final callback = onUnauthorized;
        final now = DateTime.now();
        if (callback != null &&
            (_lastUnauthorizedAt == null ||
                now.difference(_lastUnauthorizedAt!) > const Duration(seconds: 4))) {
          _lastUnauthorizedAt = now;
          scheduleMicrotask(callback);
        }
      }
      throw ApiException(
        (err?["message"] as String?) ?? "Terjadi kesalahan. Coba lagi.",
        code: code,
        status: status,
      );
    }
    return body["data"];
  }

  Future<dynamic> _request(Future<Response> Function(Dio dio) run) async {
    await _ensureReady();
    final order = _orderedBases();
    final live = order.where((b) => !_isDown(b)).toList();
    final bases = live.isNotEmpty ? live : order;

    final errors = <String>[];
    for (final base in bases) {
      _switchBase(base);
      Response res;
      try {
        res = await run(_dio!);
      } on DioException catch (e) {
        if (!_isTransportError(e)) rethrow;
        _markDown(base);
        errors.add("${_label(base)}: ${_reasonOf(e)}");
        continue;
      }
      try {
        return _unwrap(res);
      } on ApiException catch (e) {
        if (e.code == "INVALID_RESPONSE") {
          _markDown(base);
          errors.add("${_label(base)}: respons bukan JSON");
          continue;
        }
        rethrow;
      }
    }
    throw ApiException(
      "Tidak dapat terhubung ke server.",
      code: "NETWORK_ERROR",
      detail: errors.isEmpty ? null : errors.join(" · "),
    );
  }

  Future<void> clearSession() async {
    try {
      await _cookies?.deleteAll();
    } catch (_) {
      _switchToMemoryCookies();
    }
  }

  Future<dynamic> get(String path, {Map<String, dynamic>? query}) =>
      _request((d) => d.get(path, queryParameters: query));

  Future<dynamic> post(String path, {Object? body}) => _request((d) => d.post(path,
      data: body == null ? null : jsonEncode(body),
      options: Options(headers: {"Content-Type": "application/json"})));

  /// Konfigurasi publik aplikasi (tagline, nomor CS, mode maintenance).
  Future<Map> appConfig() async {
    final data = await get("/api/app/config") as Map;
    return Map<String, dynamic>.from(data);
  }

  /// Banner promosi aktif untuk carousel beranda.
  Future<List<Map>> banners() => _list(get("/api/banners"));

  /// Pengumuman/broadcast yang sudah dipublikasikan admin.
  Future<List<Map>> broadcasts() => _list(get("/api/broadcasts"));

  /// Daftar operator/brand untuk satu kategori (langkah pertama pembelian).
  Future<List<Map>> productProviders(String category) =>
      _list(get("/api/products/providers", query: {"category": category}));

  /// Metadata versi aplikasi (untuk auto-update).
  Future<Map> appVersion() async {
    final data = await get(_probePath) as Map;
    return Map<String, dynamic>.from(data);
  }

  /// Lengkapi URL relatif dari server (mis. `/uploads/media/x.png`) dengan
  /// jalur yang sedang aktif, supaya gambar tetap termuat walau aplikasi
  /// memakai server cadangan.
  String resolveUrl(String url) {
    final value = url.trim();
    if (value.isEmpty) return value;
    if (value.startsWith("http://") || value.startsWith("https://")) return value;
    return "$_baseUrl${value.startsWith("/") ? "" : "/"}$value";
  }

  /// URL absolut → arahkan ulang ke jalur aktif bila host-nya kandidat.
  String _rebase(String url) {
    final uri = Uri.tryParse(url);
    if (uri == null || !uri.hasScheme || uri.host.isEmpty) return url;
    if (!candidates.any((c) => Uri.parse(c).host == uri.host)) return url;
    final target = Uri.parse(_baseUrl);
    final base = "${target.scheme}://${target.host}${target.hasPort ? ":${target.port}" : ""}";
    return "$base${uri.path.isEmpty ? "/" : uri.path}${uri.hasQuery ? "?${uri.query}" : ""}";
  }

  /// Unduh APK pembaruan; mengembalikan path file lokal.
  Future<String> downloadApk(String url, String savePath,
      {void Function(int received, int total)? onProgress}) async {
    final res = await _send((d) => d.get(
          _rebase(url),
          options: Options(responseType: ResponseType.bytes),
          onReceiveProgress: onProgress,
        ));
    final bytes = res.data;
    if (res.statusCode != 200 || bytes is! List<int>) {
      throw ApiException("Unduhan gagal (HTTP ${res.statusCode}).",
          code: "DOWNLOAD_FAILED", status: res.statusCode ?? 0);
    }
    final file = File(savePath);
    await file.parent.create(recursive: true);
    await file.writeAsBytes(bytes, flush: true);
    return file.path;
  }

  // ── Auth ──────────────────────────────────────────────────────────────────
  Future<Map> login(String identifier, String password) async {
    final data = await post("/api/auth/login",
        body: {"identifier": identifier, "password": password}) as Map;
    final map = Map<String, dynamic>.from(data);
    final token = map.remove("sessionToken");
    if (token is String && token.isNotEmpty) await _saveToken(token);
    return map;
  }

  Future<Map> register(Map<String, dynamic> payload) async {
    final data = await post("/api/auth/register", body: payload) as Map;
    final map = Map<String, dynamic>.from(data);
    final token = map.remove("sessionToken");
    if (token is String && token.isNotEmpty) await _saveToken(token);
    return map;
  }

  Future<void> logout() async {
    try {
      await post("/api/auth/logout");
    } catch (_) {}
    await _saveToken(null);
    await clearSession();
  }

  /// null kalau sesi tidak valid (401). Gangguan jaringan tetap dilempar
  /// sebagai [ApiException] supaya pemanggil bisa membedakan keduanya.
  Future<Map?> me() async {
    try {
      final data = await _request((d) => d.get("/api/auth/me"));
      if (data is Map) return Map<String, dynamic>.from(data);
      return null;
    } on ApiException catch (e) {
      if (e.status == 401) return null;
      rethrow;
    }
  }

  Future<Map> updateProfile(Map<String, dynamic> payload) async {
    final data = await post("/api/account/profile", body: payload) as Map;
    return Map<String, dynamic>.from(data);
  }

  // ── Katalog ───────────────────────────────────────────────────────────────
  Future<List<Map>> categories() => _list(get("/api/categories"));

  Future<List<Map>> products({
    String? category,
    String? operator,
    String? brand,
    String? family,
    String? search,
    String? type,
  }) =>
      _list(get("/api/products", query: {
        if (category != null) "category": category,
        if (operator != null && operator != "OTHER") "operator": operator,
        if (brand != null && brand.isNotEmpty) "brand": brand,
        if (family != null && family.isNotEmpty) "family": family,
        if (search != null && search.isNotEmpty) "search": search,
        if (type != null) "type": type,
      }));

  Future<List<Map>> families(String category, {String? operator}) => _list(get(
      "/api/products/families",
      query: {"category": category, if (operator != null) "operator": operator}));

  Future<List<Map>> brands(String category, {String? search}) => _list(get(
      "/api/products/brands",
      query: {"category": category, if (search != null && search.isNotEmpty) "search": search}));

  // ── Dompet & transaksi ────────────────────────────────────────────────────
  Future<Map> wallet({int page = 1}) async {
    final data = await get("/api/wallet", query: {"page": page, "limit": 20}) as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> transactions({int page = 1, String? status, String? type, String? search}) async {
    final data = await get("/api/transactions", query: {
      "page": page,
      "limit": 20,
      if (status != null && status != "ALL") "status": status,
      if (type != null && type != "ALL") "type": type,
      if (search != null && search.isNotEmpty) "search": search,
    }) as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> transaction(String refId) async {
    final data = await get("/api/transactions/$refId") as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> purchase(Map<String, dynamic> payload) async {
    final data = await post("/api/transactions", body: payload) as Map;
    final tx = data["transaction"] as Map?;
    return Map<String, dynamic>.from(tx ?? data);
  }

  /// Beli produk dengan pembayaran langsung (QRIS), tanpa potong saldo.
  Future<Map> createDirectPurchase(Map<String, dynamic> payload) async {
    final data = await post("/api/transactions/direct", body: payload) as Map;
    final tx = data["transaction"] as Map?;
    return Map<String, dynamic>.from(tx ?? data);
  }

  /// Sinkronkan status pembayaran langsung ke gateway.
  Future<Map> syncTransactionPayment(String refId) async {
    final data = await post("/api/transactions/$refId/payment-sync") as Map;
    return Map<String, dynamic>.from(data);
  }

  /// Batalkan QRIS yang belum dibayar (AutoGoPay).
  Future<Map> cancelTransactionPayment(String refId) async {
    final data = await post("/api/transactions/$refId/payment-cancel") as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> mutations({int page = 1, String? type, int limit = 25}) async {
    final data = await get("/api/wallet/mutations",
        query: {"page": page, "limit": limit, if (type != null) "type": type}) as Map;
    return Map<String, dynamic>.from(data);
  }

  // ── Inquiry ───────────────────────────────────────────────────────────────
  Future<Map> inquiryPln(String customerNo) async {
    final data = await post("/api/inquiry/pln", body: {"customerNo": customerNo}) as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> inquiryPascabayar(
      {String? productId, String? productSlug, required String customerNo}) async {
    final data = await post("/api/inquiry/pascabayar", body: {
      if (productId != null) "productId": productId,
      if (productSlug != null) "productSlug": productSlug,
      "customerNo": customerNo,
    }) as Map;
    return Map<String, dynamic>.from(data);
  }

  // ── Deposit ───────────────────────────────────────────────────────────────
  Future<List<Map>> depositMethods() => _list(get("/api/deposits/methods"));

  Future<Map> createDeposit(num amount, String method) async {
    final data = await post("/api/deposits", body: {"amount": amount, "method": method}) as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> deposits({int page = 1, String? status}) async {
    final data = await get("/api/deposits",
        query: {"page": page, "limit": 20, if (status != null) "status": status}) as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> deposit(String refId) async {
    final data = await get("/api/deposits/$refId") as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> syncDeposit(String refId) async {
    final data = await post("/api/deposits/$refId/sync") as Map;
    return Map<String, dynamic>.from(data);
  }

  Future<Map> cancelDeposit(String refId) async {
    final data = await post("/api/deposits/$refId/cancel") as Map;
    return Map<String, dynamic>.from(data);
  }

  // ── Akun ──────────────────────────────────────────────────────────────────
  Future<void> changePassword(String current, String next, String confirm) =>
      post("/api/account/password", body: {
        "currentPassword": current,
        "newPassword": next,
        "confirmPassword": confirm,
      });

  Future<void> changePin({
    required String password,
    String? currentPin,
    required String newPin,
    required String confirmPin,
  }) =>
      post("/api/account/pin", body: {
        "password": password,
        if (currentPin != null && currentPin.isNotEmpty) "currentPin": currentPin,
        "newPin": newPin,
        "confirmPin": confirmPin,
      });

  Future<List<Map>> _list(Future<dynamic> future) async {
    final data = await future;
    if (data is List) return data.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    return [];
  }
}

/// Interceptor cookie yang tidak pernah menggagalkan request.
///
/// `CookieManager` bawaan melempar `CookieManagerLoadException` lewat Dio saat
/// file cookie rusak — request ikut mati dan tampil sebagai gangguan jaringan.
/// Di sini kegagalan baca/tulis cookie hanya mereset store (atau memindah ke
/// cookie di memori), request tetap berjalan.
class _CookieInterceptor extends Interceptor {
  _CookieInterceptor(this._getJar, this._onStoreBroken);

  final CookieJar? Function() _getJar;
  final void Function() _onStoreBroken;
  int _failures = 0;

  @override
  Future<void> onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    try {
      final jar = _getJar();
      if (jar != null) {
        final cookies = await jar.loadForRequest(options.uri);
        if (cookies.isNotEmpty) {
          options.headers[HttpHeaders.cookieHeader] =
              cookies.map((c) => "${c.name}=${c.value}").join("; ");
        }
      }
    } catch (_) {
      await _recover();
    }
    handler.next(options);
  }

  @override
  Future<void> onResponse(Response response, ResponseInterceptorHandler handler) async {
    await _save(response);
    handler.next(response);
  }

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final response = err.response;
    if (response != null) await _save(response);
    handler.next(err);
  }

  Future<void> _save(Response response) async {
    final raw = response.headers[HttpHeaders.setCookieHeader];
    if (raw == null || raw.isEmpty) return;
    try {
      final jar = _getJar();
      if (jar == null) return;
      final cookies = <Cookie>[];
      for (final value in raw) {
        try {
          cookies.add(Cookie.fromSetCookieValue(value));
        } catch (_) {
          // cookie tidak valid — abaikan, jangan gagalkan respons.
        }
      }
      if (cookies.isNotEmpty) {
        await jar.saveFromResponse(response.requestOptions.uri, cookies);
      }
    } catch (_) {
      await _recover();
    }
  }

  Future<void> _recover() async {
    _failures++;
    // Jangan hapus cookie saat gagal: sesi tetap hidup lewat token Bearer,
    // dan berkas cookie bisa jadi baik-baik saja pada percobaan berikutnya.
    if (_failures >= 2) _onStoreBroken();
  }
}
