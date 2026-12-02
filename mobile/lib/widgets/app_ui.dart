import 'package:flutter/material.dart';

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
                child: Center(child: Text(product.operator.length > 3 ? product.operator.substring(0, 3) : product.operator, style: const TextStyle(color: brandBlue, fontSize: 11, fontWeight: FontWeight.w900))),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(product.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: brandNavy)),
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

IconData categoryIcon(String slug) => switch (slug) {
      'pulsa' => Icons.smartphone_rounded,
      'paket-data' => Icons.wifi_rounded,
      'masa-aktif' => Icons.schedule_rounded,
      'pln' => Icons.bolt_rounded,
      'ewallet' => Icons.account_balance_wallet_rounded,
      'game' => Icons.sports_esports_rounded,
      'streaming' => Icons.play_circle_outline_rounded,
      'apps' => Icons.auto_awesome_rounded,
      'pascabayar' => Icons.receipt_long_rounded,
      _ => Icons.grid_view_rounded,
    };
