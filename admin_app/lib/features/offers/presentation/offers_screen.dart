import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/debouncer.dart';
import '../../../core/widgets/app_async_view.dart';
import '../../../core/widgets/app_form_field.dart';
import '../../../core/widgets/section_card.dart';
import 'offers_provider.dart';

class OffersScreen extends StatefulWidget {
  const OffersScreen({super.key});

  @override
  State<OffersScreen> createState() => _OffersScreenState();
}

class _OffersScreenState extends State<OffersScreen> {
  final _searchController = TextEditingController();
  final _debouncer = Debouncer(duration: const Duration(milliseconds: 450));

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<OffersProvider>().loadOffers(resetPage: true);
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    _debouncer.dispose();
    super.dispose();
  }

  Future<void> _openForm({Map<String, dynamic>? offer}) async {
    final formKey = GlobalKey<FormState>();
    final codeController = TextEditingController(text: offer?['code'] as String? ?? '');
    final titleController = TextEditingController(text: offer?['title'] as String? ?? '');
    final descriptionController = TextEditingController(text: offer?['description'] as String? ?? '');
    final imageController = TextEditingController(text: offer?['imageUrl'] as String? ?? '');
    final validityController = TextEditingController(text: offer?['validUntil'] as String? ?? '');
    final priorityController = TextEditingController(text: '${offer?['priority'] ?? 100}');
    var isActive = offer?['isActive'] as bool? ?? true;

    final payload = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(offer == null ? 'Create Offer' : 'Update Offer'),
        content: SizedBox(
          width: 620,
          child: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (offer == null)
                    AppFormField(
                      controller: codeController,
                      label: 'Offer Code',
                      validator: (value) => (value ?? '').trim().isEmpty ? 'Offer code required' : null,
                    ),
                  if (offer == null) const SizedBox(height: 12),
                  AppFormField(
                    controller: titleController,
                    label: 'Title (English)',
                    validator: (value) => (value ?? '').trim().isEmpty ? 'Title required' : null,
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: descriptionController,
                    label: 'Description (English)',
                    maxLines: 3,
                    validator: (value) => (value ?? '').trim().isEmpty ? 'Description required' : null,
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: validityController,
                    label: 'Validity Label',
                    hint: 'Valid till 07 May 2026',
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: imageController,
                    label: 'Image URL',
                    validator: (value) => (value ?? '').trim().isEmpty ? 'Image URL required' : null,
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: priorityController,
                    label: 'Priority',
                    keyboardType: TextInputType.number,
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
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              if (!formKey.currentState!.validate()) {
                return;
              }

              final today = DateFormat('yyyy-MM-dd').format(DateTime.now());
              Navigator.of(context).pop({
                if (offer == null) 'offerCode': codeController.text.trim(),
                'titleDefault': titleController.text.trim(),
                'descriptionDefault': descriptionController.text.trim(),
                'validityLabelDefault': validityController.text.trim().isEmpty
                    ? null
                    : validityController.text.trim(),
                'validFrom': today,
                'validTo': null,
                'imageUrl': imageController.text.trim(),
                'priority': int.tryParse(priorityController.text.trim()) ?? 100,
                'isActive': isActive,
                'translationHi': {
                  'titleTranslated': titleController.text.trim(),
                  'descriptionTranslated': descriptionController.text.trim(),
                  'validityLabelTranslated': validityController.text.trim(),
                },
              });
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );

    codeController.dispose();
    titleController.dispose();
    descriptionController.dispose();
    imageController.dispose();
    validityController.dispose();
    priorityController.dispose();

    if (payload == null || !mounted) {
      return;
    }

    try {
      await context.read<OffersProvider>().saveOffer(
            offerId: (offer?['offerId'] as num?)?.toInt(),
            payload: payload,
          );
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(offer == null ? 'Offer created' : 'Offer updated')),
      );
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  Future<void> _deleteOffer(Map<String, dynamic> offer) async {
    final shouldDelete = await showDialog<bool>(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('Delete offer?'),
            content: Text('Delete ${offer['code']} permanently?'),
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
      await context.read<OffersProvider>().deleteOffer((offer['offerId'] as num).toInt());
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Offer deleted')));
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<OffersProvider>();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SectionCard(
          title: 'Offers',
          trailing: FilledButton.icon(
            onPressed: () => _openForm(),
            icon: const Icon(Icons.add),
            label: const Text('Add Offer'),
          ),
          child: Column(
            children: [
              TextField(
                controller: _searchController,
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search),
                  hintText: 'Search offers',
                ),
                onChanged: (value) => _debouncer.run(() => provider.setSearch(value)),
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 520,
                child: AppAsyncView(
                  isLoading: provider.isLoading,
                  error: provider.error,
                  items: provider.offers,
                  emptyLabel: 'No offers found',
                  builder: () => SingleChildScrollView(
                    child: DataTable(
                      columns: const [
                        DataColumn(label: Text('Code')),
                        DataColumn(label: Text('Title')),
                        DataColumn(label: Text('Priority')),
                        DataColumn(label: Text('Active')),
                        DataColumn(label: Text('Actions')),
                      ],
                      rows: provider.offers
                          .map(
                            (offer) => DataRow(
                              cells: [
                                DataCell(Text(offer['code'] as String? ?? '')),
                                DataCell(Text(offer['title'] as String? ?? '')),
                                DataCell(Text('${offer['priority'] ?? 100}')),
                                DataCell(Text((offer['isActive'] as bool? ?? false) ? 'Yes' : 'No')),
                                DataCell(
                                  Wrap(
                                    spacing: 8,
                                    children: [
                                      IconButton(
                                        icon: const Icon(Icons.edit_outlined),
                                        onPressed: () => _openForm(offer: offer),
                                      ),
                                      IconButton(
                                        icon: const Icon(Icons.delete_outline),
                                        onPressed: () => _deleteOffer(offer),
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
