import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/widgets/app_async_view.dart';
import '../../../core/widgets/section_card.dart';
import 'audit_provider.dart';

class AuditScreen extends StatefulWidget {
  const AuditScreen({super.key});

  @override
  State<AuditScreen> createState() => _AuditScreenState();
}

class _AuditScreenState extends State<AuditScreen> {
  final _entityController = TextEditingController();
  String _selectedAction = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AuditProvider>().loadLogs(resetPage: true);
    });
  }

  @override
  void dispose() {
    _entityController.dispose();
    super.dispose();
  }

  Future<void> _applyFilter() async {
    await context.read<AuditProvider>().applyFilter(
          entityType: _entityController.text.trim(),
          action: _selectedAction,
        );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AuditProvider>();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SectionCard(
          title: 'Audit Logs',
          child: Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _entityController,
                      decoration: const InputDecoration(labelText: 'Entity Type'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _selectedAction.isEmpty ? null : _selectedAction,
                      decoration: const InputDecoration(labelText: 'Action'),
                      items: const [
                        DropdownMenuItem(value: 'INSERT', child: Text('INSERT')),
                        DropdownMenuItem(value: 'UPDATE', child: Text('UPDATE')),
                        DropdownMenuItem(value: 'DELETE', child: Text('DELETE')),
                        DropdownMenuItem(value: 'PUBLISH', child: Text('PUBLISH')),
                        DropdownMenuItem(value: 'UNPUBLISH', child: Text('UNPUBLISH')),
                        DropdownMenuItem(value: 'LOGIN', child: Text('LOGIN')),
                        DropdownMenuItem(value: 'LOGOUT', child: Text('LOGOUT')),
                      ],
                      onChanged: (value) => _selectedAction = value ?? '',
                    ),
                  ),
                  const SizedBox(width: 12),
                  FilledButton(
                    onPressed: _applyFilter,
                    child: const Text('Apply'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 520,
                child: AppAsyncView(
                  isLoading: provider.isLoading,
                  error: provider.error,
                  items: provider.logs,
                  emptyLabel: 'No audit logs available',
                  builder: () => SingleChildScrollView(
                    child: DataTable(
                      columns: const [
                        DataColumn(label: Text('Time')),
                        DataColumn(label: Text('Admin')),
                        DataColumn(label: Text('Entity')),
                        DataColumn(label: Text('Action')),
                        DataColumn(label: Text('IP')),
                      ],
                      rows: provider.logs
                          .map(
                            (item) => DataRow(
                              cells: [
                                DataCell(Text('${item['createdAt'] ?? '-'}')),
                                DataCell(Text('${item['adminName'] ?? '-'}')),
                                DataCell(Text('${item['entityType'] ?? '-'}')),
                                DataCell(Text('${item['action'] ?? '-'}')),
                                DataCell(Text('${item['ipAddress'] ?? '-'}')),
                              ],
                            ),
                          )
                          .toList(),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Text('Page ${provider.page}'),
                  IconButton(
                    onPressed: provider.page > 1 ? provider.previousPage : null,
                    icon: const Icon(Icons.chevron_left),
                  ),
                  IconButton(
                    onPressed: provider.page * provider.pageSize < provider.total ? provider.nextPage : null,
                    icon: const Icon(Icons.chevron_right),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}
