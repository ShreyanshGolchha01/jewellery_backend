import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../../core/widgets/app_form_field.dart';
import '../../../core/widgets/section_card.dart';
import 'shops_provider.dart';

class ShopStatusScreen extends StatefulWidget {
  const ShopStatusScreen({super.key});

  @override
  State<ShopStatusScreen> createState() => _ShopStatusScreenState();
}

class _ShopStatusScreenState extends State<ShopStatusScreen> {
  final _noteController = TextEditingController();
  final _startController = TextEditingController();
  final _endController = TextEditingController();
  String _mode = 'AUTO';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ShopsProvider>().loadOverrides();
    });
  }

  @override
  void dispose() {
    _noteController.dispose();
    _startController.dispose();
    _endController.dispose();
    super.dispose();
  }

  Future<void> _setOverride() async {
    final start = _startController.text.trim().isEmpty ? null : _startController.text.trim();
    final end = _endController.text.trim().isEmpty ? null : _endController.text.trim();

    try {
      await context.read<ShopsProvider>().setOverride({
        'mode': _mode,
        'note': _noteController.text.trim().isEmpty ? null : _noteController.text.trim(),
        'startsAt': start,
        'endsAt': end,
        'isActive': true,
      });

      if (!mounted) {
        return;
      }

      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Status override updated')));
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ShopsProvider>();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SectionCard(
          title: 'Set Shop Override',
          trailing: FilledButton(
            onPressed: _setOverride,
            child: const Text('Apply Override'),
          ),
          child: Column(
            children: [
              DropdownButtonFormField<String>(
                initialValue: _mode,
                decoration: const InputDecoration(labelText: 'Mode'),
                items: const [
                  DropdownMenuItem(value: 'AUTO', child: Text('AUTO')),
                  DropdownMenuItem(value: 'FORCE_OPEN', child: Text('FORCE_OPEN')),
                  DropdownMenuItem(value: 'FORCE_CLOSED', child: Text('FORCE_CLOSED')),
                ],
                onChanged: (value) => setState(() => _mode = value ?? 'AUTO'),
              ),
              const SizedBox(height: 12),
              AppFormField(
                controller: _noteController,
                label: 'Note',
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: AppFormField(
                      controller: _startController,
                      label: 'Starts At (ISO)',
                      hint: DateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'").format(DateTime.now().toUtc()),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: AppFormField(
                      controller: _endController,
                      label: 'Ends At (ISO)',
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        SectionCard(
          title: 'Override History',
          child: provider.isLoading
              ? const Center(child: CircularProgressIndicator())
              : provider.error != null
                  ? Text(provider.error!)
                  : provider.overrides.isEmpty
                      ? const Text('No overrides found')
                      : DataTable(
                          columns: const [
                            DataColumn(label: Text('Mode')),
                            DataColumn(label: Text('Note')),
                            DataColumn(label: Text('Window')),
                            DataColumn(label: Text('Active')),
                            DataColumn(label: Text('Updated')),
                          ],
                          rows: provider.overrides
                              .map(
                                (overrideRow) => DataRow(
                                  cells: [
                                    DataCell(Text('${overrideRow['mode'] ?? '-'}')),
                                    DataCell(Text('${overrideRow['note'] ?? '-'}')),
                                    DataCell(
                                      Text(
                                        '${overrideRow['startsAt'] ?? '-'} to ${overrideRow['endsAt'] ?? '-'}',
                                      ),
                                    ),
                                    DataCell(
                                      Text((overrideRow['isActive'] as bool? ?? false) ? 'Yes' : 'No'),
                                    ),
                                    DataCell(Text('${overrideRow['updatedAt'] ?? '-'}')),
                                  ],
                                ),
                              )
                              .toList(),
                        ),
        ),
      ],
    );
  }
}
