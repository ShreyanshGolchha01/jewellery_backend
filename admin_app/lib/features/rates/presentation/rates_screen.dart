import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/widgets/app_async_view.dart';
import '../../../core/widgets/app_form_field.dart';
import '../../../core/widgets/section_card.dart';
import 'rates_provider.dart';

class RatesScreen extends StatefulWidget {
  const RatesScreen({super.key});

  @override
  State<RatesScreen> createState() => _RatesScreenState();
}

class _RatesScreenState extends State<RatesScreen> {
  final _gold22Controller = TextEditingController();
  final _gold24Controller = TextEditingController();
  final _silverController = TextEditingController();
  final _noteController = TextEditingController();
  String _rateType = 'SHOP';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<RatesProvider>().loadRates();
    });
  }

  @override
  void dispose() {
    _gold22Controller.dispose();
    _gold24Controller.dispose();
    _silverController.dispose();
    _noteController.dispose();
    super.dispose();
  }

  Future<void> _updateRates() async {
    final provider = context.read<RatesProvider>();
    final rates = provider.rates;

    int? metalIdByCode(String code) {
      final row = rates.cast<Map<String, dynamic>>().firstWhere(
            (item) => (item['metalCode'] as String?) == code,
            orElse: () => <String, dynamic>{},
          );
      return (row['metalId'] as num?)?.toInt();
    }

    final updates = <Map<String, dynamic>>[];

    void addRate(String metalCode, TextEditingController controller) {
      final metalId = metalIdByCode(metalCode);
      final value = double.tryParse(controller.text.trim());
      if (metalId != null && value != null && value > 0) {
        updates.add({'metalId': metalId, 'newRatePer10g': value});
      }
    }

    addRate('Gold22K', _gold22Controller);
    addRate('Gold24K', _gold24Controller);
    addRate('Silver', _silverController);

    if (updates.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter at least one valid rate value')),
      );
      return;
    }

    try {
      await provider.updateRates(
        rateType: _rateType,
        updates: updates,
        changeNote: _noteController.text.trim().isEmpty ? null : _noteController.text.trim(),
      );
      if (!mounted) {
        return;
      }
      _gold22Controller.clear();
      _gold24Controller.clear();
      _silverController.clear();
      _noteController.clear();
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Rates updated')));
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<RatesProvider>();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SectionCard(
          title: 'Current Rates',
          child: SizedBox(
            height: 280,
            child: AppAsyncView(
              isLoading: provider.isLoading,
              error: provider.error,
              items: provider.rates,
              emptyLabel: 'No current rates found',
              builder: () => SingleChildScrollView(
                child: DataTable(
                  columns: const [
                    DataColumn(label: Text('Metal')),
                    DataColumn(label: Text('Type')),
                    DataColumn(label: Text('Rate / 10g')),
                    DataColumn(label: Text('Updated')),
                  ],
                  rows: provider.rates
                      .map(
                        (item) => DataRow(
                          cells: [
                            DataCell(Text('${item['metalCode'] ?? '-'}')),
                            DataCell(Text('${item['rateType'] ?? '-'}')),
                            DataCell(Text('${item['ratePer10g'] ?? '-'}')),
                            DataCell(Text('${item['updatedAt'] ?? '-'}')),
                          ],
                        ),
                      )
                      .toList(),
                ),
              ),
            ),
          ),
        ),
        SectionCard(
          title: 'Update Rates',
          child: Column(
            children: [
              DropdownButtonFormField<String>(
                initialValue: _rateType,
                items: const [
                  DropdownMenuItem(value: 'SHOP', child: Text('SHOP')),
                  DropdownMenuItem(value: 'LIVE', child: Text('LIVE')),
                ],
                onChanged: (value) => setState(() => _rateType = value ?? 'SHOP'),
                decoration: const InputDecoration(labelText: 'Rate Type'),
              ),
              const SizedBox(height: 12),
              AppFormField(
                controller: _gold22Controller,
                label: 'Gold22K Rate / 10g',
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
              ),
              const SizedBox(height: 12),
              AppFormField(
                controller: _gold24Controller,
                label: 'Gold24K Rate / 10g',
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
              ),
              const SizedBox(height: 12),
              AppFormField(
                controller: _silverController,
                label: 'Silver Rate / 10g',
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
              ),
              const SizedBox(height: 12),
              AppFormField(
                controller: _noteController,
                label: 'Change Note',
              ),
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.centerRight,
                child: FilledButton.icon(
                  onPressed: _updateRates,
                  icon: const Icon(Icons.currency_rupee),
                  label: const Text('Update Rates'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
