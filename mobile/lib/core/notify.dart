import 'package:flutter_local_notifications/flutter_local_notifications.dart';

/// Notifikasi lokal Android — dipakai saat status transaksi/deposit berubah.
/// Semua kegagalan platform (izin ditolak, kanal tidak tersedia) ditelan:
/// notifikasi adalah pelengkap, bukan syarat aplikasi berjalan.
class Notify {
  Notify._();

  static final _plugin = FlutterLocalNotificationsPlugin();
  static bool _ready = false;
  static bool _failed = false;

  static const _channelId = "wgp_status";

  static Future<void> init() async {
    if (_ready || _failed) return;
    try {
      const settings = InitializationSettings(
        android: AndroidInitializationSettings("@mipmap/launcher_icon"),
      );
      final ok = await _plugin.initialize(settings);
      if (ok == false) {
        _failed = true;
        return;
      }
      await _plugin
          .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
          ?.requestNotificationsPermission();
      _ready = true;
    } catch (_) {
      _failed = true;
    }
  }

  static Future<void> show({required String title, required String body}) async {
    try {
      if (_failed) return;
      if (!_ready) await init();
      if (!_ready) return;
      await _plugin.show(
        DateTime.now().millisecondsSinceEpoch.remainder(100000),
        title,
        body,
        const NotificationDetails(
          android: AndroidNotificationDetails(
            _channelId,
            "Status Transaksi",
            channelDescription: "Notifikasi status transaksi & deposit Wargipay",
            importance: Importance.high,
            priority: Priority.high,
          ),
        ),
      );
    } catch (_) {}
  }
}
