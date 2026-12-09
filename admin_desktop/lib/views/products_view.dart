import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../models/admin_models.dart';
import '../services/admin_firebase_service.dart';
import '../theme/admin_theme.dart';

class ProductsView extends StatefulWidget {
  final List<AdminProduct> products;
  final AdminFirebaseService service;

  const ProductsView({
    super.key,
    required this.products,
    required this.service,
  });

  @override
  State<ProductsView> createState() => _ProductsViewState();
}

class _ProductsViewState extends State<ProductsView> {
  String _search = '';
  String _categoryFilter = 'All';

  Future<void> _openProductDialog([AdminProduct? existing]) async {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final descCtrl = TextEditingController(text: existing?.description ?? '');
    final catCtrl = TextEditingController(text: existing?.category ?? 'Silk Sarees');
    final colorCtrl = TextEditingController(text: existing?.color ?? 'Maroon');
    final fabricCtrl = TextEditingController(text: existing?.fabric ?? 'Pure Silk');
    final priceCtrl = TextEditingController(
      text: existing != null ? existing.price.toStringAsFixed(0) : '',
    );
    final discountCtrl = TextEditingController(
      text: existing != null ? existing.discountPercent.toStringAsFixed(0) : '0',
    );
    final stockCtrl = TextEditingController(
      text: existing != null ? existing.stock.toString() : '10',
    );
    var enabled = existing?.enabled ?? true;
    final existingImages = List<String>.from(existing?.images ?? const []);
    final newFiles = <Uint8List>[];
    final newNames = <String>[];
    var saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(existing == null ? 'Add Saree Product' : 'Edit Saree Product'),
          content: SizedBox(
            width: 560,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    controller: nameCtrl,
                    decoration: const InputDecoration(labelText: 'Product Name'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: descCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(labelText: 'Description'),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: catCtrl,
                          decoration: const InputDecoration(labelText: 'Category'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: fabricCtrl,
                          decoration: const InputDecoration(labelText: 'Fabric'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: colorCtrl,
                          decoration: const InputDecoration(labelText: 'Color'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: priceCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Price (₹)'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: discountCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Discount %'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: stockCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Stock'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  SwitchListTile(
                    value: enabled,
                    onChanged: (v) => setDialogState(() => enabled = v),
                    title: const Text('Product Enabled'),
                    contentPadding: EdgeInsets.zero,
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      OutlinedButton.icon(
                        onPressed: () async {
                          final picked = await FilePicker.platform.pickFiles(
                            allowMultiple: true,
                            type: FileType.image,
                            withData: true,
                          );
                          if (picked != null) {
                            setDialogState(() {
                              for (final f in picked.files) {
                                if (f.bytes != null) {
                                  newFiles.add(f.bytes!);
                                  newNames.add(f.name);
                                }
                              }
                            });
                          }
                        },
                        icon: const Icon(Icons.add_photo_alternate_outlined),
                        label: const Text('Upload Images'),
                      ),
                      const SizedBox(width: 12),
                      Text(
                        '${existingImages.length} saved, ${newFiles.length} new',
                        style: const TextStyle(color: AdminTheme.textMuted),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: saving ? null : () => Navigator.of(ctx).pop(),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      setDialogState(() => saving = true);
                      final id = existing?.id ??
                          DateTime.now().millisecondsSinceEpoch.toString();
                      var uploaded = <String>[];
                      if (newFiles.isNotEmpty) {
                        uploaded = await widget.service.uploadProductImages(
                          productId: id,
                          files: newFiles,
                          fileNames: newNames,
                        );
                      }
                      final product = AdminProduct(
                        id: id,
                        name: nameCtrl.text.trim(),
                        description: descCtrl.text.trim(),
                        category: catCtrl.text.trim(),
                        color: colorCtrl.text.trim(),
                        fabric: fabricCtrl.text.trim(),
                        price: double.tryParse(priceCtrl.text.trim()) ?? 0,
                        discountPercent:
                            double.tryParse(discountCtrl.text.trim()) ?? 0,
                        stock: int.tryParse(stockCtrl.text.trim()) ?? 0,
                        enabled: enabled,
                        images: [...existingImages, ...uploaded],
                        createdAt: existing?.createdAt ?? DateTime.now(),
                      );
                      await widget.service.saveProduct(
                        product,
                        isNew: existing == null,
                      );
                      if (ctx.mounted) Navigator.of(ctx).pop();
                    },
              child: Text(saving ? 'Saving...' : 'Save Product'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final categories = <String>{
      'All',
      ...widget.products.map((p) => p.category),
    }.toList();

    final filtered = widget.products.where((p) {
      final matchesCat =
          _categoryFilter == 'All' || p.category == _categoryFilter;
      final q = _search.toLowerCase();
      final matchesSearch = q.isEmpty ||
          p.name.toLowerCase().contains(q) ||
          p.category.toLowerCase().contains(q) ||
          p.fabric.toLowerCase().contains(q);
      return matchesCat && matchesSearch;
    }).toList();

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Text(
                'Product Management',
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Spacer(),
              SizedBox(
                width: 240,
                child: TextField(
                  onChanged: (v) => setState(() => _search = v),
                  decoration: const InputDecoration(
                    hintText: 'Search sarees...',
                    prefixIcon: Icon(Icons.search),
                    isDense: true,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              DropdownButton<String>(
                value: categories.contains(_categoryFilter)
                    ? _categoryFilter
                    : 'All',
                items: categories
                    .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                    .toList(),
                onChanged: (v) => setState(() => _categoryFilter = v ?? 'All'),
              ),
              const SizedBox(width: 12),
              ElevatedButton.icon(
                onPressed: () => _openProductDialog(),
                icon: const Icon(Icons.add),
                label: const Text('Add Product'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Expanded(
            child: Card(
              child: filtered.isEmpty
                  ? const Center(
                      child: Text(
                        'No products found.',
                        style: TextStyle(color: AdminTheme.textMuted),
                      ),
                    )
                  : SingleChildScrollView(
                      child: DataTable(
                        columns: const [
                          DataColumn(label: Text('Name')),
                          DataColumn(label: Text('Category')),
                          DataColumn(label: Text('Fabric / Color')),
                          DataColumn(label: Text('Price')),
                          DataColumn(label: Text('Stock')),
                          DataColumn(label: Text('Enabled')),
                          DataColumn(label: Text('Actions')),
                        ],
                        rows: filtered.map((p) {
                          return DataRow(
                            cells: [
                              DataCell(Text(p.name)),
                              DataCell(Text(p.category)),
                              DataCell(Text('${p.fabric} • ${p.color}')),
                              DataCell(
                                Text(
                                  p.discountPercent > 0
                                      ? '₹${p.finalPrice.toInt()} (-${p.discountPercent.toInt()}%)'
                                      : '₹${p.price.toInt()}',
                                ),
                              ),
                              DataCell(Text('${p.stock}')),
                              DataCell(
                                Switch(
                                  value: p.enabled,
                                  onChanged: (v) => widget.service
                                      .toggleProductEnabled(p.id, v),
                                ),
                              ),
                              DataCell(
                                Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    IconButton(
                                      tooltip: 'Edit',
                                      icon: const Icon(Icons.edit_outlined),
                                      onPressed: () => _openProductDialog(p),
                                    ),
                                    IconButton(
                                      tooltip: 'Delete',
                                      icon: const Icon(
                                        Icons.delete_outline,
                                        color: AdminTheme.error,
                                      ),
                                      onPressed: () =>
                                          widget.service.deleteProduct(p.id),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          );
                        }).toList(),
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

