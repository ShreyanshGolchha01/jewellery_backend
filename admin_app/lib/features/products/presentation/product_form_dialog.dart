import 'package:flutter/material.dart';

import '../../../core/config/app_env.dart';
import '../../../core/widgets/app_form_field.dart';
import '../domain/product.dart';

class ProductFormDialog extends StatefulWidget {
  const ProductFormDialog({
    super.key,
    this.initialProduct,
    required this.categories,
    required this.metals,
  });

  final Product? initialProduct;
  final List<Map<String, dynamic>> categories;
  final List<Map<String, dynamic>> metals;

  @override
  State<ProductFormDialog> createState() => _ProductFormDialogState();
}

class _ProductFormDialogState extends State<ProductFormDialog> {
  final _formKey = GlobalKey<FormState>();

  late final TextEditingController _codeController;
  late final TextEditingController _nameController;
  late final TextEditingController _descriptionController;
  late final TextEditingController _weightController;
  late final TextEditingController _purityController;
  late final TextEditingController _stockController;
  late final TextEditingController _featuredRankController;
  late final TextEditingController _hiNameController;
  late final TextEditingController _hiDescriptionController;

  int? _selectedCategoryId;
  int? _selectedMetalId;
  bool _isFeatured = false;
  bool _isInStock = true;

  @override
  void initState() {
    super.initState();
    final initial = widget.initialProduct;

    _codeController = TextEditingController(text: initial?.code ?? '');
    _nameController = TextEditingController(text: initial?.name ?? '');
    _descriptionController = TextEditingController(text: initial?.description ?? '');
    _weightController = TextEditingController(text: initial != null ? '${initial.weight}' : '');
    _purityController = TextEditingController(text: initial?.purity ?? '22K');
    _stockController = TextEditingController(text: initial != null ? '${initial.stockQty}' : '0');
    _featuredRankController =
        TextEditingController(text: initial != null ? '${initial.featuredRank}' : '9999');
    _hiNameController = TextEditingController(text: initial?.name ?? '');
    _hiDescriptionController = TextEditingController(text: initial?.description ?? '');

    _selectedCategoryId = _valueFrom(widget.categories, 'category_id');
    _selectedMetalId = _valueFrom(widget.metals, 'metal_id');
    _isFeatured = initial?.isFeatured ?? false;
    _isInStock = initial?.isInStock ?? true;
  }

  int? _valueFrom(List<Map<String, dynamic>> items, String key) {
    if (items.isEmpty) {
      return null;
    }

    return (items.first[key] as num?)?.toInt();
  }

  @override
  void dispose() {
    _codeController.dispose();
    _nameController.dispose();
    _descriptionController.dispose();
    _weightController.dispose();
    _purityController.dispose();
    _stockController.dispose();
    _featuredRankController.dispose();
    _hiNameController.dispose();
    _hiDescriptionController.dispose();
    super.dispose();
  }

  void _submit() {
    if (!_formKey.currentState!.validate()) {
      return;
    }

    final payload = <String, dynamic>{
      'shopId': AppEnv.defaultShopId,
      if (widget.initialProduct == null) 'productCode': _codeController.text.trim(),
      'categoryId': _selectedCategoryId,
      'metalId': _selectedMetalId,
      'purityLabel': _purityController.text.trim(),
      'weightGrams': double.tryParse(_weightController.text.trim()) ?? 0,
      'nameDefault': _nameController.text.trim(),
      'descriptionDefault': _descriptionController.text.trim(),
      'isFeatured': _isFeatured,
      'featuredRank': int.tryParse(_featuredRankController.text.trim()) ?? 9999,
      'isInStock': _isInStock,
      'stockQty': int.tryParse(_stockController.text.trim()) ?? 0,
      'status': 'ACTIVE',
      'translationHi': {
        'nameTranslated': _hiNameController.text.trim().isEmpty
            ? _nameController.text.trim()
            : _hiNameController.text.trim(),
        'descriptionTranslated': _hiDescriptionController.text.trim().isEmpty
            ? _descriptionController.text.trim()
            : _hiDescriptionController.text.trim(),
      },
    };

    Navigator.of(context).pop(payload);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.initialProduct == null ? 'Create Product' : 'Update Product'),
      content: SizedBox(
        width: 640,
        child: SingleChildScrollView(
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (widget.initialProduct == null)
                  AppFormField(
                    controller: _codeController,
                    label: 'Product Code',
                    validator: (value) {
                      if ((value ?? '').trim().isEmpty) {
                        return 'Product code is required';
                      }
                      return null;
                    },
                  ),
                if (widget.initialProduct == null) const SizedBox(height: 12),
                AppFormField(
                  controller: _nameController,
                  label: 'Name (English)',
                  validator: (value) {
                    if ((value ?? '').trim().isEmpty) {
                      return 'Product name is required';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                AppFormField(
                  controller: _descriptionController,
                  label: 'Description (English)',
                  maxLines: 3,
                  validator: (value) {
                    if ((value ?? '').trim().isEmpty) {
                      return 'Description is required';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<int>(
                        initialValue: _selectedCategoryId,
                        decoration: const InputDecoration(labelText: 'Category'),
                        items: widget.categories
                            .map(
                              (category) => DropdownMenuItem<int>(
                                value: (category['category_id'] as num?)?.toInt(),
                                child: Text(category['name_default'] as String? ?? '-'),
                              ),
                            )
                            .toList(),
                        validator: (value) => value == null ? 'Category required' : null,
                        onChanged: (value) => setState(() => _selectedCategoryId = value),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: DropdownButtonFormField<int>(
                        initialValue: _selectedMetalId,
                        decoration: const InputDecoration(labelText: 'Metal'),
                        items: widget.metals
                            .map(
                              (metal) => DropdownMenuItem<int>(
                                value: (metal['metal_id'] as num?)?.toInt(),
                                child: Text(metal['metal_code'] as String? ?? '-'),
                              ),
                            )
                            .toList(),
                        validator: (value) => value == null ? 'Metal required' : null,
                        onChanged: (value) => setState(() => _selectedMetalId = value),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: AppFormField(
                        controller: _weightController,
                        label: 'Weight (grams)',
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        validator: (value) {
                          final parsed = double.tryParse((value ?? '').trim());
                          if (parsed == null || parsed <= 0) {
                            return 'Valid weight required';
                          }
                          return null;
                        },
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: AppFormField(
                        controller: _purityController,
                        label: 'Purity Label',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: AppFormField(
                        controller: _stockController,
                        label: 'Stock Qty',
                        keyboardType: TextInputType.number,
                        validator: (value) {
                          final parsed = int.tryParse((value ?? '').trim());
                          if (parsed == null || parsed < 0) {
                            return 'Stock cannot be negative';
                          }
                          return null;
                        },
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: AppFormField(
                        controller: _featuredRankController,
                        label: 'Featured Rank',
                        keyboardType: TextInputType.number,
                        validator: (value) {
                          final parsed = int.tryParse((value ?? '').trim());
                          if (parsed == null || parsed < 1) {
                            return 'Rank must be >= 1';
                          }
                          return null;
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                SwitchListTile(
                  value: _isFeatured,
                  title: const Text('Featured Product'),
                  onChanged: (value) => setState(() => _isFeatured = value),
                ),
                SwitchListTile(
                  value: _isInStock,
                  title: const Text('In Stock'),
                  onChanged: (value) => setState(() => _isInStock = value),
                ),
                const SizedBox(height: 12),
                AppFormField(
                  controller: _hiNameController,
                  label: 'Name (Hindi)',
                ),
                const SizedBox(height: 12),
                AppFormField(
                  controller: _hiDescriptionController,
                  label: 'Description (Hindi)',
                  maxLines: 3,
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
          onPressed: _submit,
          child: const Text('Save'),
        ),
      ],
    );
  }
}
