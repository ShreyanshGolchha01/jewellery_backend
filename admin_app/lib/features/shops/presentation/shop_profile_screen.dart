import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/widgets/app_form_field.dart';
import '../../../core/widgets/section_card.dart';
import 'shops_provider.dart';

class ShopProfileScreen extends StatefulWidget {
  const ShopProfileScreen({super.key});

  @override
  State<ShopProfileScreen> createState() => _ShopProfileScreenState();
}

class _ShopProfileScreenState extends State<ShopProfileScreen> {
  final _formKey = GlobalKey<FormState>();

  final _nameController = TextEditingController();
  final _addressController = TextEditingController();
  final _cityController = TextEditingController();
  final _stateController = TextEditingController();
  final _pincodeController = TextEditingController();
  final _countryController = TextEditingController();
  final _phoneController = TextEditingController();
  final _timezoneController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final provider = context.read<ShopsProvider>();
      await provider.loadProfile();
      await provider.loadBusinessHours();
      _hydrate(provider.profile);
    });
  }

  void _hydrate(Map<String, dynamic> profile) {
    _nameController.text = profile['name'] as String? ?? '';
    _addressController.text = profile['addressLine1'] as String? ?? '';
    _cityController.text = profile['city'] as String? ?? '';
    _stateController.text = profile['state'] as String? ?? '';
    _pincodeController.text = profile['pincode'] as String? ?? '';
    _countryController.text = profile['country'] as String? ?? 'India';
    _phoneController.text = profile['primaryPhone'] as String? ?? '';
    _timezoneController.text = profile['timezone'] as String? ?? 'Asia/Kolkata';
  }

  @override
  void dispose() {
    _nameController.dispose();
    _addressController.dispose();
    _cityController.dispose();
    _stateController.dispose();
    _pincodeController.dispose();
    _countryController.dispose();
    _phoneController.dispose();
    _timezoneController.dispose();
    super.dispose();
  }

  Future<void> _saveProfile() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }

    try {
      await context.read<ShopsProvider>().updateProfile({
        'name': _nameController.text.trim(),
        'addressLine1': _addressController.text.trim(),
        'city': _cityController.text.trim(),
        'state': _stateController.text.trim(),
        'pincode': _pincodeController.text.trim(),
        'country': _countryController.text.trim(),
        'primaryPhone': _phoneController.text.trim(),
        'timezone': _timezoneController.text.trim(),
      });

      if (!mounted) {
        return;
      }

      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Shop profile updated')));
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  Future<void> _editHoursDialog() async {
    final provider = context.read<ShopsProvider>();
    final sourceHours = provider.businessHours;

    final rows = List<Map<String, dynamic>>.from(
      sourceHours.map((item) => Map<String, dynamic>.from(item)),
    );

    while (rows.length < 7) {
      rows.add({
        'weekdayNo': rows.length + 1,
        'openTime': '10:00:00',
        'closeTime': '20:00:00',
        'isClosed': false,
      });
    }

    final shouldSave = await showDialog<bool>(
          context: context,
          builder: (context) => StatefulBuilder(
            builder: (context, setState) => AlertDialog(
              title: const Text('Business Hours'),
              content: SizedBox(
                width: 680,
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: rows.length,
                  separatorBuilder: (_, itemIndex) => const Divider(height: 8),
                  itemBuilder: (context, index) {
                    final row = rows[index];
                    return Row(
                      children: [
                        SizedBox(width: 70, child: Text('Day ${row['weekdayNo']}')),
                        const SizedBox(width: 8),
                        Expanded(
                          child: TextFormField(
                            initialValue: row['openTime'] as String? ?? '',
                            decoration: const InputDecoration(labelText: 'Open'),
                            onChanged: (value) => row['openTime'] = value,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: TextFormField(
                            initialValue: row['closeTime'] as String? ?? '',
                            decoration: const InputDecoration(labelText: 'Close'),
                            onChanged: (value) => row['closeTime'] = value,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Checkbox(
                          value: row['isClosed'] as bool? ?? false,
                          onChanged: (value) {
                            setState(() => row['isClosed'] = value ?? false);
                          },
                        ),
                        const Text('Closed'),
                      ],
                    );
                  },
                ),
              ),
              actions: [
                TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
                FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Save')),
              ],
            ),
          ),
        ) ??
        false;

    if (!shouldSave || !mounted) {
      return;
    }

    try {
      final payload = rows
          .map(
            (row) => {
              'weekdayNo': row['weekdayNo'],
              'openTime': (row['openTime'] as String?)?.trim().isEmpty == true ? null : row['openTime'],
              'closeTime': (row['closeTime'] as String?)?.trim().isEmpty == true ? null : row['closeTime'],
              'isClosed': row['isClosed'] as bool? ?? false,
            },
          )
          .toList();

      await provider.updateBusinessHours(payload);
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Business hours updated')));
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

    if (provider.isLoading && provider.profile.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    if (provider.error != null && provider.profile.isEmpty) {
      return Center(child: Text(provider.error!));
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SectionCard(
          title: 'Shop Profile',
          trailing: FilledButton(
            onPressed: _saveProfile,
            child: const Text('Save Profile'),
          ),
          child: Form(
            key: _formKey,
            child: Column(
              children: [
                AppFormField(
                  controller: _nameController,
                  label: 'Shop Name',
                  validator: (value) => (value ?? '').trim().isEmpty ? 'Shop name required' : null,
                ),
                const SizedBox(height: 12),
                AppFormField(
                  controller: _addressController,
                  label: 'Address',
                  validator: (value) => (value ?? '').trim().isEmpty ? 'Address required' : null,
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: AppFormField(
                        controller: _cityController,
                        label: 'City',
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: AppFormField(
                        controller: _stateController,
                        label: 'State',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: AppFormField(
                        controller: _pincodeController,
                        label: 'Pincode',
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: AppFormField(
                        controller: _countryController,
                        label: 'Country',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: AppFormField(
                        controller: _phoneController,
                        label: 'Primary Phone',
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: AppFormField(
                        controller: _timezoneController,
                        label: 'Timezone',
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        SectionCard(
          title: 'Business Hours',
          trailing: FilledButton(
            onPressed: _editHoursDialog,
            child: const Text('Edit Hours'),
          ),
          child: provider.businessHours.isEmpty
              ? const Text('No business hour rows found')
              : DataTable(
                  columns: const [
                    DataColumn(label: Text('Weekday')),
                    DataColumn(label: Text('Open')),
                    DataColumn(label: Text('Close')),
                    DataColumn(label: Text('Closed')),
                  ],
                  rows: provider.businessHours
                      .map(
                        (hour) => DataRow(
                          cells: [
                            DataCell(Text('${hour['weekdayNo']}')),
                            DataCell(Text('${hour['openTime'] ?? '-'}')),
                            DataCell(Text('${hour['closeTime'] ?? '-'}')),
                            DataCell(Text((hour['isClosed'] as bool? ?? false) ? 'Yes' : 'No')),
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
