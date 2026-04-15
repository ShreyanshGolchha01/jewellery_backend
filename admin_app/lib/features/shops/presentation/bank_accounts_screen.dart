import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/widgets/app_async_view.dart';
import '../../../core/widgets/app_form_field.dart';
import '../../../core/widgets/section_card.dart';
import 'shops_provider.dart';

class BankAccountsScreen extends StatefulWidget {
  const BankAccountsScreen({super.key});

  @override
  State<BankAccountsScreen> createState() => _BankAccountsScreenState();
}

class _BankAccountsScreenState extends State<BankAccountsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ShopsProvider>().loadBankAccounts();
    });
  }

  Future<void> _openForm({Map<String, dynamic>? bank}) async {
    final formKey = GlobalKey<FormState>();
    final bankName = TextEditingController(text: bank?['bankName'] as String? ?? '');
    final accountHolder = TextEditingController(text: bank?['accountHolder'] as String? ?? '');
    final accountNumber = TextEditingController(text: bank?['accountNumber'] as String? ?? '');
    final ifscCode = TextEditingController(text: bank?['ifscCode'] as String? ?? '');
    final upiId = TextEditingController(text: bank?['upiId'] as String? ?? '');
    var isPrimary = bank?['isPrimary'] as bool? ?? true;

    final payload = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(bank == null ? 'Add Bank Account' : 'Edit Bank Account'),
        content: SizedBox(
          width: 560,
          child: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  AppFormField(
                    controller: bankName,
                    label: 'Bank Name',
                    validator: (value) => (value ?? '').trim().isEmpty ? 'Bank name required' : null,
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: accountHolder,
                    label: 'Account Holder',
                    validator: (value) => (value ?? '').trim().isEmpty ? 'Account holder required' : null,
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: accountNumber,
                    label: 'Account Number',
                    validator: (value) => (value ?? '').trim().isEmpty ? 'Account number required' : null,
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: ifscCode,
                    label: 'IFSC Code',
                    validator: (value) => (value ?? '').trim().isEmpty ? 'IFSC required' : null,
                  ),
                  const SizedBox(height: 12),
                  AppFormField(
                    controller: upiId,
                    label: 'UPI ID',
                  ),
                  const SizedBox(height: 8),
                  StatefulBuilder(
                    builder: (context, setState) => SwitchListTile(
                      value: isPrimary,
                      title: const Text('Set as Primary'),
                      onChanged: (value) => setState(() => isPrimary = value),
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
                'bankName': bankName.text.trim(),
                'accountHolder': accountHolder.text.trim(),
                'accountNumber': accountNumber.text.trim(),
                'ifscCode': ifscCode.text.trim(),
                'upiId': upiId.text.trim().isEmpty ? null : upiId.text.trim(),
                'isPrimary': isPrimary,
              });
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );

    bankName.dispose();
    accountHolder.dispose();
    accountNumber.dispose();
    ifscCode.dispose();
    upiId.dispose();

    if (payload == null || !mounted) {
      return;
    }

    try {
      await context.read<ShopsProvider>().saveBankAccount(
            bankId: (bank?['bankId'] as num?)?.toInt(),
            payload: payload,
          );
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(bank == null ? 'Bank account created' : 'Bank account updated')),
      );
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  Future<void> _deleteBank(Map<String, dynamic> bank) async {
    final shouldDelete = await showDialog<bool>(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('Delete bank account?'),
            content: Text('Delete ${bank['bankName']} account?'),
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
      await context.read<ShopsProvider>().deleteBankAccount((bank['bankId'] as num).toInt());
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Bank account deleted')));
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
          title: 'Bank Accounts',
          trailing: FilledButton.icon(
            onPressed: () => _openForm(),
            icon: const Icon(Icons.add),
            label: const Text('Add Bank'),
          ),
          child: SizedBox(
            height: 520,
            child: AppAsyncView(
              isLoading: provider.isLoading,
              error: provider.error,
              items: provider.bankAccounts,
              emptyLabel: 'No bank account configured',
              builder: () => SingleChildScrollView(
                child: DataTable(
                  columns: const [
                    DataColumn(label: Text('Bank')),
                    DataColumn(label: Text('Account Holder')),
                    DataColumn(label: Text('Account Number')),
                    DataColumn(label: Text('IFSC')),
                    DataColumn(label: Text('Primary')),
                    DataColumn(label: Text('Actions')),
                  ],
                  rows: provider.bankAccounts
                      .map(
                        (bank) => DataRow(
                          cells: [
                            DataCell(Text('${bank['bankName'] ?? '-'}')),
                            DataCell(Text('${bank['accountHolder'] ?? '-'}')),
                            DataCell(Text('${bank['accountNumber'] ?? '-'}')),
                            DataCell(Text('${bank['ifscCode'] ?? '-'}')),
                            DataCell(Text((bank['isPrimary'] as bool? ?? false) ? 'Yes' : 'No')),
                            DataCell(
                              Wrap(
                                spacing: 8,
                                children: [
                                  IconButton(
                                    onPressed: () => _openForm(bank: bank),
                                    icon: const Icon(Icons.edit_outlined),
                                  ),
                                  IconButton(
                                    onPressed: () => _deleteBank(bank),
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
        ),
      ],
    );
  }
}
