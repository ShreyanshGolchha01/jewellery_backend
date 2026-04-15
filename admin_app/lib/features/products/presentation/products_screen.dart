import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/debouncer.dart';
import '../../../core/widgets/app_async_view.dart';
import '../../../core/widgets/section_card.dart';
import '../domain/product.dart';
import 'product_form_dialog.dart';
import 'products_provider.dart';

class ProductsScreen extends StatefulWidget {
  const ProductsScreen({super.key});

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  final _searchController = TextEditingController();
  final _debouncer = Debouncer(duration: const Duration(milliseconds: 450));

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ProductsProvider>().initialize();
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    _debouncer.dispose();
    super.dispose();
  }

  Future<void> _openForm({Product? product}) async {
    final provider = context.read<ProductsProvider>();

    final payload = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (context) => ProductFormDialog(
        initialProduct: product,
        categories: provider.categories,
        metals: provider.metals,
      ),
    );

    if (payload == null || !mounted) {
      return;
    }

    try {
      await provider.saveProduct(productId: product?.productId, payload: payload);
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(product == null ? 'Product created' : 'Product updated')),
      );
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  Future<void> _confirmDelete(Product product) async {
    final shouldDelete = await showDialog<bool>(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('Delete product?'),
            content: Text('This will permanently delete ${product.code}.'),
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
      await context.read<ProductsProvider>().deleteProduct(product.productId);
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Product deleted')));
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  Future<void> _confirmArchive(Product product) async {
    final shouldArchive = await showDialog<bool>(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('Archive product?'),
            content: Text('Archive ${product.code} from active listing?'),
            actions: [
              TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
              FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Archive')),
            ],
          ),
        ) ??
        false;

    if (!shouldArchive || !mounted) {
      return;
    }

    try {
      await context.read<ProductsProvider>().archiveProduct(product.productId);
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Product archived')));
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  Future<void> _toggleFeature(Product product) async {
    try {
      await context.read<ProductsProvider>().toggleFeature(product);
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Feature updated for ${product.code}')),
      );
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  Future<void> _toggleStock(Product product) async {
    try {
      await context.read<ProductsProvider>().toggleStock(product);
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Stock updated for ${product.code}')),
      );
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ProductsProvider>();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SectionCard(
          title: 'Products',
          trailing: FilledButton.icon(
            onPressed: () => _openForm(),
            icon: const Icon(Icons.add),
            label: const Text('Add Product'),
          ),
          child: Column(
            children: [
              TextField(
                controller: _searchController,
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search),
                  hintText: 'Search by code, name, description',
                ),
                onChanged: (value) {
                  _debouncer.run(() => provider.setSearch(value));
                },
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 520,
                child: AppAsyncView(
                  isLoading: provider.isLoading,
                  error: provider.error,
                  items: provider.products,
                  emptyLabel: 'No products found',
                  builder: () => _ProductsTable(
                    products: provider.products,
                    onEdit: _openForm,
                    onDelete: _confirmDelete,
                    onArchive: _confirmArchive,
                    onToggleFeature: _toggleFeature,
                    onToggleStock: _toggleStock,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Text('Page ${provider.page}'),
                  const SizedBox(width: 8),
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

class _ProductsTable extends StatelessWidget {
  const _ProductsTable({
    required this.products,
    required this.onEdit,
    required this.onDelete,
    required this.onArchive,
    required this.onToggleFeature,
    required this.onToggleStock,
  });

  final List<Product> products;
  final Future<void> Function({Product? product}) onEdit;
  final Future<void> Function(Product product) onDelete;
  final Future<void> Function(Product product) onArchive;
  final Future<void> Function(Product product) onToggleFeature;
  final Future<void> Function(Product product) onToggleStock;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: DataTable(
        columnSpacing: 20,
        columns: const [
          DataColumn(label: Text('Code')),
          DataColumn(label: Text('Name')),
          DataColumn(label: Text('Weight')),
          DataColumn(label: Text('Status')),
          DataColumn(label: Text('Actions')),
        ],
        rows: products
            .map(
              (product) => DataRow(
                cells: [
                  DataCell(Text(product.code)),
                  DataCell(Text(product.name)),
                  DataCell(Text('${product.weight}g')),
                  DataCell(
                    Wrap(
                      spacing: 8,
                      children: [
                        Chip(
                          label: Text(product.isInStock ? 'In Stock' : 'Out'),
                          backgroundColor:
                              product.isInStock ? const Color(0xFFD7F6E8) : const Color(0xFFFBE2DF),
                        ),
                        Chip(
                          label: Text(product.isFeatured ? 'Featured' : 'Normal'),
                          backgroundColor: product.isFeatured
                              ? const Color(0xFFFFEBC2)
                              : const Color(0xFFECECEC),
                        ),
                      ],
                    ),
                  ),
                  DataCell(
                    Wrap(
                      spacing: 6,
                      children: [
                        IconButton(
                          tooltip: 'Edit',
                          onPressed: () => onEdit(product: product),
                          icon: const Icon(Icons.edit_outlined),
                        ),
                        IconButton(
                          tooltip: 'Feature Toggle',
                          onPressed: () => onToggleFeature(product),
                          icon: const Icon(Icons.star_border),
                        ),
                        IconButton(
                          tooltip: 'Stock Toggle',
                          onPressed: () => onToggleStock(product),
                          icon: const Icon(Icons.inventory_2_outlined),
                        ),
                        IconButton(
                          tooltip: 'Archive',
                          onPressed: () => onArchive(product),
                          icon: const Icon(Icons.archive_outlined),
                        ),
                        IconButton(
                          tooltip: 'Delete',
                          onPressed: () => onDelete(product),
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
    );
  }
}
