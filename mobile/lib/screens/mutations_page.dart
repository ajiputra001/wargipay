import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/app_ui.dart';

class MutationsPage extends StatefulWidget {
  const MutationsPage({super.key});

  @override
  State<MutationsPage> createState() => _MutationsPageState();
}

class _MutationsPageState extends State<MutationsPage> {
  List<MutationModel> items = const [];
  bool loading = true;
  String? error;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final rows = await Api.instance.mutations();
      if (mounted) setState(() => items = rows);
    } on ApiException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Mutasi belum dapat dimuat.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Mutasi saldo')),
        body: RefreshIndicator(
          onRefresh: load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(18, 4, 18, 30),
            children: [
              const Text('Buku besar akun', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w900, color: brandNavy)),
              const SizedBox(height: 7),
              const Text('Semua pergerakan dana tercatat transparan.', style: TextStyle(color: inkMuted)),
              const SizedBox(height: 18),
              if (loading)
                const Center(child: Padding(padding: EdgeInsets.all(30), child: CircularProgressIndicator()))
              else if (error != null)
                EmptyState(title: error!, subtitle: 'Coba lagi.', onRetry: load)
              else if (items.isEmpty)
                const EmptyState(icon: Icons.swap_vert_rounded, title: 'Belum ada mutasi', subtitle: 'Mutasi akan muncul setelah deposit, pembelian, atau refund.')
              else
                ...items.map(_mutationTile),
            ],
          ),
        ),
      );

  Widget _mutationTile(MutationModel item) => Padding(
        padding: const EdgeInsets.only(bottom: 9),
        child: AppCard(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: item.amount >= 0 ? const Color(0xFFECFDF5) : const Color(0xFFFFF1F2),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(
                  item.amount >= 0 ? Icons.arrow_downward_rounded : Icons.arrow_upward_rounded,
                  color: item.amount >= 0 ? const Color(0xFF047857) : const Color(0xFFBE123C),
                  size: 19,
                ),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(item.description, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  Text(formatDate(item.createdAt), style: const TextStyle(color: inkMuted, fontSize: 11)),
                ]),
              ),
              const SizedBox(width: 8),
              Text(
                '${item.amount >= 0 ? '+' : ''}${formatIDR(item.amount)}',
                style: TextStyle(color: item.amount >= 0 ? const Color(0xFF047857) : const Color(0xFFBE123C), fontWeight: FontWeight.w900),
              ),
            ],
          ),
        ),
      );
}
