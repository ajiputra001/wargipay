import 'dart:async';

/// Menunda eksekusi sampai pengguna berhenti mengetik.
///
/// Dipakai untuk kolom pencarian dan input nomor tujuan: tanpa ini setiap
/// ketukan memicu request baru dan respons lama bisa menimpa yang terbaru.
class Debouncer {
  Debouncer({this.duration = const Duration(milliseconds: 350)});

  final Duration duration;
  Timer? _timer;

  void run(void Function() action) {
    _timer?.cancel();
    _timer = Timer(duration, action);
  }

  void cancel() {
    _timer?.cancel();
    _timer = null;
  }

  void dispose() => cancel();
}
