import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/widgets/section_card.dart';
import 'dashboard_provider.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<DashboardProvider>().loadSummary();
    });
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<DashboardProvider>();
    final summary = provider.summary;

    if (provider.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (provider.error != null) {
      return Center(child: Text(provider.error!));
    }

    final latestRates = (summary['latestRates'] as List<dynamic>? ?? <dynamic>[])
        .cast<Map<String, dynamic>>();

    return RefreshIndicator(
      onRefresh: provider.loadSummary,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Control Center',
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 4),
          const Text('Overview of products, offers, and current rates.'),
          const SizedBox(height: 16),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              _SummaryTile(
                label: 'Total Products',
                value: '${summary['totalProducts'] ?? 0}',
              ),
              _SummaryTile(
                label: 'In Stock',
                value: '${summary['inStockProducts'] ?? 0}',
              ),
              _SummaryTile(
                label: 'Featured',
                value: '${summary['featuredProducts'] ?? 0}',
              ),
              _SummaryTile(
                label: 'Active Offers',
                value: '${summary['activeOffers'] ?? 0}',
              ),
            ],
          ),
          const SizedBox(height: 16),
          SectionCard(
            title: 'Latest Rates',
            child: latestRates.isEmpty
                ? const Text('No rates available')
                : DataTable(
                    columns: const [
                      DataColumn(label: Text('Metal')),
                      DataColumn(label: Text('Type')),
                      DataColumn(label: Text('Rate/10g')),
                    ],
                    rows: latestRates
                        .map(
                          (item) => DataRow(
                            cells: [
                              DataCell(Text('${item['metal_code'] ?? '-'}')),
                              DataCell(Text('${item['rate_type'] ?? '-'}')),
                              DataCell(Text('${item['rate_per_10g'] ?? '-'}')),
                            ],
                          ),
                        )
                        .toList(),
                  ),
          ),
        ],
      ),
    );
  }
}

class _SummaryTile extends StatelessWidget {
  const _SummaryTile({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 220,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE7DBCA)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: Theme.of(context).textTheme.bodyMedium),
          const SizedBox(height: 8),
          Text(
            value,
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
        ],
      ),
    );
  }
}
