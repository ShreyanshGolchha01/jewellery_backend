import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/debouncer.dart';
import '../../../core/widgets/app_async_view.dart';
import '../../../core/widgets/app_form_field.dart';
import '../../../core/widgets/section_card.dart';
import 'notifications_provider.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final _searchController = TextEditingController();
  final _debouncer = Debouncer(duration: const Duration(milliseconds: 450));

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<NotificationsProvider>().loadNotifications(resetPage: true);
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    _debouncer.dispose();
    super.dispose();
  }

  Future<void> _openForm({Map<String, dynamic>? notification}) async {
    final formKey = GlobalKey<FormState>();
    final titleController = TextEditingController(text: notification?['title'] as String? ?? '');
    final messageController = TextEditingController(text: notification?['message'] as String? ?? '');
    String kind = notification?['kind'] as String? ?? 'general';
    bool isActive = notification?['isActive'] as bool? ?? true;

    final payload = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(notification == null ? 'Create Notification' : 'Update Notification'),
        content: SizedBox(
          width: 560,
          child: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: kind,
                    decoration: const InputDecoration(labelText: 'Kind'),
                    items: const [
                      DropdownMenuItem(value: 'general', child: Text('General')),
                      DropdownMenuItem(value: 'rate', child: Text('Rate')),
                      DropdownMenuItem(value: 'offer', child: Text('Offer')),
                      DropdownMenuItem(value: 'status', child: Text('Status')),
                    ],
                    onChanged: (value) => kind = value ?? 'general',
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: titleController,
                    label: 'Title',
                    validator: (value) => (value ?? '').trim().isEmpty ? 'Title required' : null,
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: messageController,
                    label: 'Message',
                    maxLines: 4,
                    validator: (value) => (value ?? '').trim().isEmpty ? 'Message required' : null,
                  ),
                  const SizedBox(height: 8),
                  StatefulBuilder(
                    builder: (context, setState) => SwitchListTile(
                      value: isActive,
                      title: const Text('Active'),
                      onChanged: (value) => setState(() => isActive = value),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              if (!formKey.currentState!.validate()) {
                return;
              }

              Navigator.pop(context, {
                'kind': kind,
                'titleDefault': titleController.text.trim(),
                'messageDefault': messageController.text.trim(),
                'isActive': isActive,
                'translationHi': {
                  'titleTranslated': titleController.text.trim(),
                  'messageTranslated': messageController.text.trim(),
                },
              });
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );

    titleController.dispose();
    messageController.dispose();

    if (payload == null || !mounted) {
      return;
    }

    try {
      await context.read<NotificationsProvider>().saveNotification(
            notificationId: (notification?['notificationId'] as num?)?.toInt(),
            payload: payload,
          );
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(notification == null ? 'Notification created' : 'Notification updated'),
        ),
      );
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  Future<void> _deleteNotification(Map<String, dynamic> notification) async {
    final shouldDelete = await showDialog<bool>(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('Delete notification?'),
            content: Text('Delete ${notification['title']}?'),
            actions: [
              TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
              FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Delete')),
            ],
          ),
        ) ??
        false;

    if (!shouldDelete || !mounted) {
      return;
    }

    try {
      await context
          .read<NotificationsProvider>()
          .deleteNotification((notification['notificationId'] as num).toInt());
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Notification deleted')));
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<NotificationsProvider>();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SectionCard(
          title: 'Notifications',
          trailing: FilledButton.icon(
            onPressed: () => _openForm(),
            icon: const Icon(Icons.add_alert),
            label: const Text('Add Notification'),
          ),
          child: Column(
            children: [
              TextField(
                controller: _searchController,
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search),
                  hintText: 'Search notifications',
                ),
                onChanged: (value) => _debouncer.run(() => provider.setSearch(value)),
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 520,
                child: AppAsyncView(
                  isLoading: provider.isLoading,
                  error: provider.error,
                  items: provider.notifications,
                  emptyLabel: 'No notifications found',
                  builder: () => SingleChildScrollView(
                    child: DataTable(
                      columns: const [
                        DataColumn(label: Text('Kind')),
                        DataColumn(label: Text('Title')),
                        DataColumn(label: Text('Active')),
                        DataColumn(label: Text('Actions')),
                      ],
                      rows: provider.notifications
                          .map(
                            (item) => DataRow(
                              cells: [
                                DataCell(Text('${item['kind'] ?? '-'}')),
                                DataCell(Text('${item['title'] ?? '-'}')),
                                DataCell(Text((item['isActive'] as bool? ?? false) ? 'Yes' : 'No')),
                                DataCell(
                                  Wrap(
                                    spacing: 8,
                                    children: [
                                      IconButton(
                                        onPressed: () => _openForm(notification: item),
                                        icon: const Icon(Icons.edit_outlined),
                                      ),
                                      IconButton(
                                        onPressed: () => _deleteNotification(item),
                                        icon: const Icon(Icons.delete_outline),
                                      ),
                                    ],
                                  ),
                                ),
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
