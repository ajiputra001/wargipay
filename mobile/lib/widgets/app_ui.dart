import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';

class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? color;

  const AppCard({super.key, required this.child, this.padding = const EdgeInsets.all(18), this.color});

  @override
  Widget build(BuildContext context) => Card(
        color: color,
        child: Padding(padding: padding, child: child),
      );
}

class SectionTitle extends StatelessWidget {
  final String title;
  final String? action;
  final VoidCallback? onAction;

  const SectionTitle(this.title, {super.key, this.action, this.onAction});

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(child: Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: brandNavy))),
          if (action != null)
            TextButton(
              onPressed: onAction,
              child: Text(action!, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
            ),
        ],
      );
}

class PrimaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final IconData? icon;

  const PrimaryButton({super.key, required this.label, this.onPressed, this.loading = false, this.icon});

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 52,
        width: double.infinity,
        child: FilledButton.icon(
          onPressed: loading ? null : onPressed,
          icon: loading
              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              : Icon(icon ?? Icons.arrow_forward_rounded, size: 19),
          label: Text(label, style: const TextStyle(fontWeight: FontWeight.w800)),
        ),
      );
}

class StatusPill extends StatelessWidget {
  final String status;
  const StatusPill(this.status, {super.key});

  @override
  Widget build(BuildContext context) {
    final color = statusColor(status);
    return DecoratedBox(
      decoration: BoxDecoration(color: color.withOpacity(.10), borderRadius: BorderRadius.circular(99)),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        child: Text(statusLabel(status), style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w800)),
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onRetry;

  const EmptyState({super.key, this.icon = Icons.inbox_outlined, required this.title, required this.subtitle, this.onRetry});

  @override
  Widget build(BuildContext context) => AppCard(
        child: Column(
          children: [
            Container(
              width: 58,
              height: 58,
              decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(18)),
              child: Icon(icon, color: brandBlue, size: 28),
            ),
            const SizedBox(height: 14),
            Text(title, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy)),
            const SizedBox(height: 6),
            Text(subtitle, textAlign: TextAlign.center, style: const TextStyle(color: inkMuted, fontSize: 13, height: 1.4)),
            if (onRetry != null) ...[
              const SizedBox(height: 14),
              OutlinedButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh, size: 17), label: const Text('Coba lagi')),
            ],
          ],
        ),
      );
}

class AvatarCircle extends StatelessWidget {
  final String name;
  const AvatarCircle({super.key, required this.name});

  @override
  Widget build(BuildContext context) => CircleAvatar(
        radius: 22,
        backgroundColor: const Color(0xFFDCE8FF),
        child: Text(initialsOf(name), style: const TextStyle(color: brandBlue, fontWeight: FontWeight.w900)),
      );
}

class ProductTile extends StatelessWidget {
  final ProductModel product;
  final VoidCallback onTap;

  const ProductTile({super.key, required this.product, required this.onTap});

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: AppCard(
          padding: const EdgeInsets.all(15),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(14)),
                child: _operatorMark(product.operator),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(crossAxisAlignment: CrossAxisAlignment.center, children: [
                    Expanded(child: Text(product.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy))),
                    if (is5GProduct(product)) ...[const SizedBox(width: 6), const FiveGBadge()],
                  ]),
                  if (product.validity.isNotEmpty || product.family.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Text([product.family, product.validity].where((item) => item.isNotEmpty).join(' · '), style: const TextStyle(color: inkMuted, fontSize: 12)),
                    ),
                ]),
              ),
              const SizedBox(width: 8),
              Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(formatIDR(product.price), style: const TextStyle(color: brandBlue, fontWeight: FontWeight.w900)),
                const SizedBox(height: 4),
                const Icon(Icons.chevron_right_rounded, color: inkMuted, size: 20),
              ]),
            ],
          ),
        ),
      );
}

class PromoCarousel extends StatefulWidget {
  final List<BannerModel> banners;

  const PromoCarousel({super.key, required this.banners});

  @override
  State<PromoCarousel> createState() => _PromoCarouselState();
}

class _PromoCarouselState extends State<PromoCarousel> {
  late final PageController controller;
  Timer? autoplay;
  int index = 0;

  @override
  void initState() {
    super.initState();
    controller = PageController(viewportFraction: .92);
    if (widget.banners.length > 1) {
      autoplay = Timer.periodic(const Duration(seconds: 5), (_) {
        if (!mounted || !controller.hasClients || widget.banners.isEmpty) return;
        final next = (index + 1) % widget.banners.length;
        controller.animateToPage(next, duration: const Duration(milliseconds: 450), curve: Curves.easeOutCubic);
      });
    }
  }

  @override
  void dispose() {
    autoplay?.cancel();
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.banners.isEmpty) return const SizedBox.shrink();
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Padding(
        padding: EdgeInsets.only(left: 2, bottom: 11),
        child: Text('Promo khusus untukmu', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: brandNavy)),
      ),
      SizedBox(
        height: 178,
        child: PageView.builder(
          controller: controller,
          itemCount: widget.banners.length,
          onPageChanged: (value) => setState(() => index = value),
          itemBuilder: (context, itemIndex) => Padding(
            padding: const EdgeInsets.only(right: 10),
            child: _bannerCard(context, widget.banners[itemIndex]),
          ),
        ),
      ),
      if (widget.banners.length > 1) ...[
        const SizedBox(height: 9),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: List.generate(widget.banners.length, (dot) => AnimatedContainer(duration: const Duration(milliseconds: 200), margin: const EdgeInsets.symmetric(horizontal: 3), width: dot == index ? 20 : 6, height: 6, decoration: BoxDecoration(color: dot == index ? brandBlue : const Color(0xFFCBD5E1), borderRadius: BorderRadius.circular(99))))),
      ],
    ]);
  }

  Widget _bannerCard(BuildContext context, BannerModel banner) {
    final image = banner.imageUrl.trim().isEmpty ? null : Api.instance.resolveUrl(banner.imageUrl);
    return LayoutBuilder(
      builder: (context, constraints) {
        final hasImage = image != null;
        final imageWidth = hasImage ? constraints.maxWidth * 0.42 : 0.0;
        return InkWell(
          onTap: banner.linkUrl.trim().isEmpty ? null : () => _openLink(context, banner.linkUrl),
          borderRadius: BorderRadius.circular(24),
          child: Ink(
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF102A72), Color(0xFF2563EB), Color(0xFF06B6D4)], begin: Alignment.topLeft, end: Alignment.bottomRight),
              borderRadius: BorderRadius.circular(24),
              boxShadow: const [BoxShadow(color: Color(0x221D4ED8), blurRadius: 18, offset: Offset(0, 8))],
            ),
            child: Stack(children: [
              Positioned(right: -32, top: -38, child: Container(width: 150, height: 150, decoration: BoxDecoration(color: Colors.white.withOpacity(.12), shape: BoxShape.circle))),
              Positioned(right: 30, bottom: -58, child: Container(width: 130, height: 130, decoration: BoxDecoration(color: Colors.cyanAccent.withOpacity(.10), shape: BoxShape.circle))),
              Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(17, 15, 10, 13),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
                      if (banner.badge.isNotEmpty) Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5), decoration: BoxDecoration(color: Colors.white.withOpacity(.18), borderRadius: BorderRadius.circular(99)), child: Text(banner.badge, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800))),
                      if (banner.badge.isNotEmpty) const SizedBox(height: 8),
                      Flexible(child: Text(banner.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontSize: 18, height: 1.1, fontWeight: FontWeight.w900))),
                      if (banner.subtitle.isNotEmpty) ...[const SizedBox(height: 6), Text(banner.subtitle, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white70, fontSize: 11, height: 1.3))],
                      if (banner.linkUrl.isNotEmpty) ...[const SizedBox(height: 9), const Row(children: [Text('Lihat promo', style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800)), SizedBox(width: 4), Icon(Icons.arrow_forward_rounded, color: Colors.white, size: 15)])],
                    ]),
                  ),
                ),
                if (hasImage)
                  Padding(
                    padding: const EdgeInsets.all(11),
                    child: Container(
                      width: imageWidth,
                      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(17), boxShadow: const [BoxShadow(color: Color(0x33102550), blurRadius: 12, offset: Offset(0, 4))]),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(17),
                        child: Image.network(
                          image,
                          fit: BoxFit.contain,
                          errorBuilder: (_, __, ___) => const Icon(Icons.campaign_rounded, color: brandBlue, size: 44),
                        ),
                      ),
                    ),
                  ),
              ]),
            ]),
          ),
        );
      },
    );
  }

  Future<void> _openLink(BuildContext context, String value) async {
    final raw = value.trim();
    final url = raw.startsWith('/') ? Uri.parse(Api.instance.resolveUrl(raw)) : Uri.tryParse(raw);
    if (url == null || (url.scheme != 'https' && url.scheme != 'http')) return;
    await launchUrl(url, mode: LaunchMode.externalApplication);
  }
}

Widget _operatorMark(String operator) => OperatorMark(operator: operator);

/// Logo operator/dompet digital dari aset brand; fallback ke inisial bila
/// aset belum tersedia (mis. operator baru dari provider).
class OperatorMark extends StatelessWidget {
  final String operator;
  final double size;

  const OperatorMark({super.key, required this.operator, this.size = 28});

  @override
  Widget build(BuildContext context) {
    final asset = operator.toLowerCase();
    return Image.asset(
      'assets/brand/providers/$asset.png',
      width: size,
      height: size,
      fit: BoxFit.contain,
      errorBuilder: (_, __, ___) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        child: Text(
          operator.length > 3 ? operator.substring(0, 3) : operator,
          style: TextStyle(color: brandBlue, fontSize: size * .38, fontWeight: FontWeight.w900),
        ),
      ),
    );
  }
}

final RegExp _fiveGPattern = RegExp(r'\b5G\b', caseSensitive: false);

bool is5GProduct(ProductModel product) => _fiveGPattern.hasMatch(product.name);

class FiveGBadge extends StatelessWidget {
  const FiveGBadge({super.key});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
        decoration: BoxDecoration(
          gradient: const LinearGradient(colors: [Color(0xFF6366F1), Color(0xFF8B5CF6)]),
          borderRadius: BorderRadius.circular(8),
        ),
        child: const Text('5G', style: TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w900, letterSpacing: .4)),
      );
}

IconData categoryIcon(String slug) => switch (slug) {
      'pulsa' => Icons.smartphone_rounded,
      'paket-data' => Icons.wifi_rounded,
      'masa-aktif' => Icons.schedule_rounded,
      'pln' => Icons.bolt_rounded,
      'ewallet' => Icons.account_balance_wallet_rounded,
      'game' => Icons.sports_esports_rounded,
      'streaming' => Icons.play_circle_outline_rounded,
      'apps' => Icons.auto_awesome_rounded,
      'esim' => Icons.sim_card_rounded,
      'gas' => Icons.local_fire_department_rounded,
      'pascabayar' => Icons.receipt_long_rounded,
      'pln-pascabayar' => Icons.bolt_rounded,
      'bpjs' => Icons.favorite_rounded,
      'internet-tv' => Icons.router_rounded,
      'pbb' => Icons.account_balance_rounded,
      'gas-pascabayar' => Icons.local_fire_department_rounded,
      'multifinance' => Icons.business_rounded,
      'ewallet-pascabayar' => Icons.account_balance_wallet_rounded,
      'pdam' => Icons.water_drop_rounded,
      _ => Icons.grid_view_rounded,
    };
