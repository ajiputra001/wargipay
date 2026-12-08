import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';

class ApiException implements Exception {
  final String message;
  final String code;
  final int status;
  final String? detail;

  const ApiException(this.message, {this.code = 'ERROR', this.status = 0, this.detail});

  bool get isNetwork => code == 'NETWORK_ERROR';

  @override
  String toString() => detail == null ? message : '$message ($detail)';
}

class ServerProbe {
  final String base;
  final bool ok;
  final int latencyMs;
  final String note;

  const ServerProbe(this.base, this.ok, this.latencyMs, this.note);

  String get host => Uri.tryParse(base)?.host ?? base;
  String get label => ok ? '$host · ${latencyMs}ms' : '$host · $note';
}

/// REST client native Wargipay.
///
/// Aplikasi baru memakai Bearer token dari API login. Tidak ada WebView,
/// service worker, cookie jar, atau installer APK di dalam client ini.
class Api {
  Api._();
  static final Api instance = Api._();

  static const primaryBaseUrl = 'https://wargipay.ajiputra.my.id';
  static const _tokenKey = 'wargipay.native.session';

  Dio? _dio;
  String _baseUrl = primaryBaseUrl;
  String? _token;
  bool _ready = false;
  final Map<String, DateTime> _downUntil = {};
  final Map<String, int> _latency = {};

  void Function()? onUnauthorized;

  String get baseUrl => _baseUrl;

  Future<void> init() async {
    if (_ready) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      _token = prefs.getString(_tokenKey);
    } catch (_) {}

    _dio = Dio(BaseOptions(
      baseUrl: _baseUrl,
      connectTimeout: const Duration(seconds: 12),
      sendTimeout: const Duration(seconds: 20),
      receiveTimeout: const Duration(seconds: 40),
      validateStatus: (_) => true,
      headers: {
        'Accept': 'application/json',
        if (_token != null && _token!.isNotEmpty) 'Authorization': 'Bearer $_token',
      },
    ));
    _ready = true;
  }

  Future<void> _ensureReady() async {
    if (!_ready) await init();
  }

  bool _isDown(String base) => _downUntil[base]?.isAfter(DateTime.now()) ?? false;

  List<String> _orderedBases() {
    return <String>[primaryBaseUrl];
  }

  void _useBase(String base) {
    if (_baseUrl == base) return;
    _baseUrl = base;
    _dio?.options.baseUrl = base;
  }

  bool _transport(DioException error) {
    return switch (error.type) {
      DioExceptionType.connectionTimeout ||
      DioExceptionType.sendTimeout ||
      DioExceptionType.receiveTimeout ||
      DioExceptionType.connectionError ||
      DioExceptionType.badCertificate ||
      DioExceptionType.unknown => true,
      _ => false,
    };
  }

  String _reason(Object error) {
    if (error is DioException) {
      if (error.type == DioExceptionType.connectionTimeout) return 'waktu koneksi habis';
      if (error.type == DioExceptionType.receiveTimeout) return 'server tidak merespons';
      if (error.error != null) return _reason(error.error!);
      return error.message ?? 'koneksi gagal';
    }
    if (error is SocketException) return error.osError?.message ?? 'koneksi gagal';
    return 'koneksi gagal';
  }

  Future<dynamic> _request(Future<Response<dynamic>> Function(Dio dio) run) async {
    await _ensureReady();
    final errors = <String>[];
    final bases = _orderedBases();
    final live = bases.where((base) => !_isDown(base)).toList();
    for (final base in live.isEmpty ? bases : live) {
      _useBase(base);
      try {
        final watch = Stopwatch()..start();
        final response = await run(_dio!);
        _latency[base] = watch.elapsedMilliseconds;
        final body = response.data;
        final status = response.statusCode ?? 0;
        if (body is! Map) {
          if (status < 400) return body;
          throw ApiException('Respons server tidak valid.', code: 'INVALID_RESPONSE', status: status);
        }
        final map = Map<String, dynamic>.from(body);
        if (map['success'] == true && status < 400) return map['data'];

        final rawError = map['error'];
        final apiError = rawError is Map ? Map<String, dynamic>.from(rawError) : <String, dynamic>{};
        final code = jsonString(apiError['code'], 'REQUEST_FAILED');
        if (status == 401) {
          await _saveToken(null);
          onUnauthorized?.call();
        }
        throw ApiException(
          jsonString(apiError['message'], 'Terjadi kesalahan. Coba lagi.'),
          code: code,
          status: status,
        );
      } on DioException catch (error) {
        if (!_transport(error)) rethrow;
        _downUntil[base] = DateTime.now().add(const Duration(seconds: 45));
        errors.add('${Uri.parse(base).host}: ${_reason(error)}');
      } on ApiException catch (error) {
        if (error.code == 'INVALID_RESPONSE') {
          errors.add('${Uri.parse(base).host}: respons bukan JSON');
          continue;
        }
        rethrow;
      }
    }
    throw ApiException(
      'Tidak dapat terhubung ke server.',
      code: 'NETWORK_ERROR',
      detail: errors.isEmpty ? null : errors.join(' · '),
    );
  }

  Future<dynamic> get(String path, {Map<String, dynamic>? query}) =>
      _request((dio) => dio.get(path, queryParameters: query));

  Future<dynamic> post(String path, {JsonMap? body}) => _request(
        (dio) => dio.post(path, data: body, options: Options(contentType: Headers.jsonContentType)),
      );

  Future<void> _saveToken(String? token) async {
    _token = token?.trim();
    final headers = _dio?.options.headers;
    if (headers != null) {
      if (_token == null || _token!.isEmpty) {
        headers.remove('Authorization');
      } else {
        headers['Authorization'] = 'Bearer $_token';
      }
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      if (_token == null || _token!.isEmpty) {
        await prefs.remove(_tokenKey);
      } else {
        await prefs.setString(_tokenKey, _token!);
      }
    } catch (_) {}
  }

  Future<List<ServerProbe>> diagnose() async {
    final results = <ServerProbe>[];
    for (final base in [primaryBaseUrl]) {
      final watch = Stopwatch()..start();
      try {
        final response = await Dio(BaseOptions(
          connectTimeout: const Duration(seconds: 6),
          receiveTimeout: const Duration(seconds: 8),
          validateStatus: (_) => true,
        )).get('$base/api/app/version');
        watch.stop();
        final ok = response.statusCode == 200 && response.data is Map && response.data['success'] == true;
        results.add(ServerProbe(base, ok, watch.elapsedMilliseconds, ok ? 'ok' : 'HTTP ${response.statusCode}'));
      } catch (error) {
        watch.stop();
        results.add(ServerProbe(base, false, watch.elapsedMilliseconds, _reason(error)));
      }
    }
    return results;
  }

  String resolveUrl(String value) {
    final text = value.trim();
    if (text.isEmpty || text.startsWith('http://') || text.startsWith('https://')) return text;
    return '$_baseUrl${text.startsWith('/') ? '' : '/'}$text';
  }

  /// Unduh berkas besar (APK pembaruan) dengan laporan progres.
  /// Mengembalikan path berkas lokal setelah selesai.
  Future<String> downloadApk(String url, String savePath, {void Function(int received, int total)? onProgress}) async {
    await _ensureReady();
    final target = resolveUrl(url);
    await _dio!.download(
      target,
      savePath,
      onReceiveProgress: onProgress,
      options: Options(responseType: ResponseType.bytes),
    );
    if (!File(savePath).existsSync()) {
      throw const ApiException('Unduhan gagal.', code: 'DOWNLOAD_FAILED');
    }
    return savePath;
  }

  Future<UserModel?> me() async {
    try {
      final value = await get('/api/auth/me');
      return value is Map ? UserModel.fromJson(Map<String, dynamic>.from(value)) : null;
    } on ApiException catch (error) {
      if (error.status == 401) return null;
      rethrow;
    }
  }

  Future<UserModel> login(String identifier, String password) async {
    final value = await post('/api/auth/login', body: {'identifier': identifier, 'password': password});
    final json = Map<String, dynamic>.from(value as Map);
    await _saveToken(jsonString(json.remove('sessionToken')));
    return UserModel.fromJson(json);
  }

  Future<UserModel> register(JsonMap payload) async {
    final value = await post('/api/auth/register', body: payload);
    final json = Map<String, dynamic>.from(value as Map);
    await _saveToken(jsonString(json.remove('sessionToken')));
    return UserModel.fromJson(json);
  }

  Future<void> logout() async {
    try {
      await post('/api/auth/logout');
    } catch (_) {}
    await _saveToken(null);
  }

  Future<JsonMap> appConfig() async => Map<String, dynamic>.from(await get('/api/app/config') as Map);

  /// Metadata rilis APK terbaru (dipakai fitur pembaruan dalam aplikasi).
  Future<JsonMap> appVersion() async => Map<String, dynamic>.from(await get('/api/app/version') as Map);

  Future<List<BannerModel>> banners() async => _models(await get('/api/banners'), BannerModel.fromJson);

  Future<List<JsonMap>> broadcasts() async => _maps(await get('/api/broadcasts'));

  Future<List<CategoryModel>> categories() async => _models(
        await get('/api/categories', query: {'available': '1'}),
        CategoryModel.fromJson,
      );

  Future<List<ProviderModel>> providers(String category) async => _models(
        await get('/api/products/providers', query: {'category': category}),
        ProviderModel.fromJson,
      );

  Future<List<JsonMap>> brands(String category, {String? search}) async => _maps(
        await get('/api/products/brands', query: {
          'available': '1',
          'category': category,
          if (search != null && search.isNotEmpty) 'search': search,
        }),
      );

  Future<List<JsonMap>> families(String category, {String? operator}) async => _maps(
        await get('/api/products/families', query: {
          'available': '1',
          'category': category,
          if (operator != null && operator.isNotEmpty) 'operator': operator,
        }),
      );

  Future<List<ProductModel>> products({
    required String category,
    String? operator,
    String? brand,
    String? family,
    String? search,
  }) async => _models(
        await get('/api/products', query: {
          'available': '1',
          'category': category,
          if (operator != null && operator.isNotEmpty) 'operator': operator,
          if (brand != null && brand.isNotEmpty) 'brand': brand,
          if (family != null && family.isNotEmpty) 'family': family,
          if (search != null && search.isNotEmpty) 'search': search,
        }),
        ProductModel.fromJson,
      );

  Future<JsonMap> wallet() async => Map<String, dynamic>.from(await get('/api/wallet', query: {'page': 1, 'limit': 20}) as Map);

  Future<JsonMap> transactions({int page = 1, String? status, String? search}) async => Map<String, dynamic>.from(
        await get('/api/transactions', query: {
          'page': page,
          'limit': 20,
          if (status != null && status != 'ALL') 'status': status,
          if (search != null && search.isNotEmpty) 'search': search,
        }) as Map,
      );

  Future<TransactionModel> transaction(String refId) async => TransactionModel.fromJson(
        Map<String, dynamic>.from(await get('/api/transactions/$refId') as Map),
      );

  /// PING provider untuk transaksi PENDING (resmi: ref_id sama). Respons
  /// berisi status terbaru — dipakai auto-refresh di halaman detail.
  Future<TransactionModel> checkStatus(String refId) async => TransactionModel.fromJson(
        Map<String, dynamic>.from(await post('/api/transactions/$refId/status-check') as Map),
      );

  Future<TransactionModel> purchase({
    required String productId,
    required String customerNo,
    required String pin,
    String? zoneId,
    String? inquiryToken,
    required String idempotencyKey,
    bool qris = false,
  }) async {
    final value = await post(qris ? '/api/transactions/direct' : '/api/transactions', body: {
      'productId': productId,
      'customerNo': customerNo,
      'pin': pin,
      'idempotencyKey': idempotencyKey,
      if (zoneId != null && zoneId.isNotEmpty) 'zoneId': zoneId,
      if (inquiryToken != null && inquiryToken.isNotEmpty) 'inquiryToken': inquiryToken,
    });
    final json = Map<String, dynamic>.from(value as Map);
    return TransactionModel.fromJson(Map<String, dynamic>.from((json['transaction'] as Map?) ?? json));
  }

  Future<TransactionModel> syncPayment(String refId) async => TransactionModel.fromJson(
        Map<String, dynamic>.from(await post('/api/transactions/$refId/payment-sync') as Map),
      );

  Future<TransactionModel> cancelPayment(String refId) async => TransactionModel.fromJson(
        Map<String, dynamic>.from(await post('/api/transactions/$refId/payment-cancel') as Map),
      );

  Future<List<MutationModel>> mutations({String? type}) async {
    final value = await get('/api/wallet/mutations', query: {
      'page': 1,
      'limit': 30,
      if (type != null && type != 'ALL') 'type': type,
    }) as Map;
    return _models(value['items'], MutationModel.fromJson);
  }

  Future<JsonMap> inquiryPln(String customerNo) async => Map<String, dynamic>.from(
        await post('/api/inquiry/pln', body: {'customerNo': customerNo}) as Map,
      );

  Future<JsonMap> inquiryPostpaid({required String customerNo, required String productId}) async => Map<String, dynamic>.from(
        await post('/api/inquiry/pascabayar', body: {'customerNo': customerNo, 'productId': productId}) as Map,
      );

  Future<List<DepositMethodModel>> depositMethods() async => _models(
        await get('/api/deposits/methods'),
        DepositMethodModel.fromJson,
      );

  Future<DepositModel> createDeposit(int amount, String method) async => DepositModel.fromJson(
        Map<String, dynamic>.from(await post('/api/deposits', body: {'amount': amount, 'method': method}) as Map),
      );

  Future<JsonMap> deposits() async => Map<String, dynamic>.from(await get('/api/deposits', query: {'page': 1, 'limit': 20}) as Map);

  Future<DepositModel> deposit(String refId) async => DepositModel.fromJson(
        Map<String, dynamic>.from(await get('/api/deposits/$refId') as Map),
      );

  Future<DepositModel> syncDeposit(String refId) async => DepositModel.fromJson(
        Map<String, dynamic>.from(await post('/api/deposits/$refId/sync') as Map),
      );

  Future<DepositModel> cancelDeposit(String refId) async => DepositModel.fromJson(
        Map<String, dynamic>.from(await post('/api/deposits/$refId/cancel') as Map),
      );

  Future<void> updateProfile({required String name, required String phone, String? email}) => post(
        '/api/account/profile',
        body: {'name': name, 'phone': phone, 'email': email ?? ''},
      );

  Future<void> changePin({required String password, String? currentPin, required String newPin, required String confirmPin}) => post(
        '/api/account/pin',
        body: {
          'password': password,
          if (currentPin != null && currentPin.isNotEmpty) 'currentPin': currentPin,
          'newPin': newPin,
          'confirmPin': confirmPin,
        },
      );

  Future<void> changePassword({required String currentPassword, required String newPassword, required String confirmPassword}) => post(
        '/api/account/password',
        body: {
          'currentPassword': currentPassword,
          'newPassword': newPassword,
          'confirmPassword': confirmPassword,
        },
      );

  List<T> _models<T>(dynamic value, T Function(JsonMap) parse) {
    if (value is! List) return <T>[];
    return value.map((item) => parse(Map<String, dynamic>.from(item as Map))).toList();
  }

  List<JsonMap> _maps(dynamic value) {
    if (value is! List) return <JsonMap>[];
    return value.map((item) => Map<String, dynamic>.from(item as Map)).toList();
  }
}
