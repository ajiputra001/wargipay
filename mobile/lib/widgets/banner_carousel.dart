import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';

/// Carousel banner promosi di beranda.
///
/// Gambar diunggah admin lewat panel web (`/admin/banners`). Kalau belum ada
/// banner, widget ini menampilkan kartu sambutan bergradien supaya beranda
/// tidak kosong.
class BannerCarousel extends StatefulWidget {
  final List<Map> banners;
  final void Function(Map banner)? onTap;

  const BannerCarousel({super.key, required this.banners, this.onTap});

  @override
  State<BannerCarousel> createState() => _BannerCarouselState();
}

class _BannerCarouselState extends State<BannerCarousel> {
  final _controller = PageController(viewportFraction: 0.94);
  Timer? _timer;
  int _index = 0;

  @override
  void initState() {
    super.initState();
    _restartTimer();
  }

  @override
  void didUpdateWidget(covariant BannerCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.banners.length != widget.banners.length) {
      _index = 0;
      _restartTimer();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _restartTimer() {
    _timer?.cancel();
    if (widget.banners.length < 2) return;
    _timer = Timer.periodic(const Duration(seconds: 6), (_) {
      if (!mounted || !_controller.hasClients) return;
      final next = (_index + 1) % widget.banners.length;
      _controller.animateToPage(
        next,
        duration: const Duration(milliseconds: 420),
        curve: Curves.easeOutCubic,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final banners = widget.banners;
    if (banners.isEmpty) {
      return _FallbackCard();
    }

    return Column(
      children: [
        SizedBox(
          height: 156,
          child: PageView.builder(
            controller: _controller,
            itemCount: banners.length,
            onPageChanged: (value) => setState(() => _index = value),
            itemBuilder: (context, i) {
              final banner = banners[i];
              return GestureDetector(
                onTap: widget.onTap == null ? null : () => widget.onTap!(banner),
                child: Padding(
                  padding: EdgeInsets.only(
                    left: i == 0 ? 2 : 5,
                    right: i == banners.length - 1 ? 2 : 5,
                  ),
                  child: _BannerCard(banner: banner),
                ),
              );
            },
          ),
        ),
        if (banners.length > 1) ...[
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(banners.length, (i) {
              final active = i == _index;
              return AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                margin: const EdgeInsets.symmetric(horizontal: 2.5),
                width: active ? 18 : 6,
                height: 6,
                decoration: BoxDecoration(
                  color: active ? const Color(0xFF1D4ED8) : const Color(0xFFCBD5E1),
                  borderRadius: BorderRadius.circular(99),
                ),
              );
            }),
          ),
        ],
      ],
    );
  }

  Widget _FallbackCard() {
    return Container(
      height: 140,
      width: double.infinity,
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF0F172A), Color(0xFF1D4ED8)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
      ),
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: const [
          Text("Wargipay",
              style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900)),
          SizedBox(height: 6),
          Text("Pulsa, paket data, token PLN, e-wallet, game & streaming — proses otomatis 24 jam.",
              style: TextStyle(color: Colors.white70, fontSize: 11, height: 1.5)),
        ],
      ),
    );
  }
}

class _BannerCard extends StatelessWidget {
  final Map banner;
  const _BannerCard({required this.banner});

  @override
  Widget build(BuildContext context) {
    final imageUrl = Api.instance.resolveUrl("${banner["imageUrl"] ?? ""}");
    final badge = "${banner["badge"] ?? ""}";
    final title = "${banner["title"] ?? ""}";
    final subtitle = "${banner["subtitle"] ?? ""}";

    // Kalau admin sudah mengunggah gambar jadi (berisi judul + label),
    // jangan tambahkan teks lagi — sebelumnya judul tampil dobel.
    if (imageUrl.isNotEmpty) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(20),
        child: Image.network(
          imageUrl,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => const _BannerGradient(),
          loadingBuilder: (context, child, progress) =>
              progress == null ? child : const _BannerGradient(),
        ),
      );
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(20),
      child: Stack(
        fit: StackFit.expand,
        children: [
          const _BannerGradient(),
          // Lapisan gelap supaya teks tetap terbaca di atas gambar apa pun.
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [Colors.transparent, Color(0xCC0F172A)],
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (badge.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.92),
                      borderRadius: BorderRadius.circular(99),
                    ),
                    child: Text(badge.toUpperCase(),
                        style: const TextStyle(
                            fontSize: 8.5,
                            fontWeight: FontWeight.w900,
                            color: Color(0xFF1D4ED8),
                            letterSpacing: 0.4)),
                  ),
                const Spacer(),
                Text(title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        color: Colors.white, fontSize: 16, fontWeight: FontWeight.w900, height: 1.2)),
                if (subtitle.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(subtitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Colors.white70, fontSize: 10.5, height: 1.35)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _BannerGradient extends StatelessWidget {
  const _BannerGradient();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF1E3A8A), Color(0xFF0EA5E9)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
    );
  }
}
