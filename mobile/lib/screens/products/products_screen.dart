import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';
import '../../models/product.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';
import '../../widgets/product_card.dart';
import '../product/product_detail_screen.dart';

enum ProductSort { featured, priceLowHigh, priceHighLow }

class ProductsScreen extends StatefulWidget {
  final List<Product> products;
  final List<String> categories;
  final String? initialCategory;
  final StoreProvider storeProvider;
  final AuthProvider authProvider;
  final Future<void> Function() onRefresh;

  const ProductsScreen({
    super.key,
    required this.products,
    required this.categories,
    this.initialCategory,
    required this.storeProvider,
    required this.authProvider,
    required this.onRefresh,
  });

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  static const int _pageSize = 20;

  final TextEditingController _searchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  late String _selectedCategory = widget.initialCategory ?? 'All';
  ProductSort _sort = ProductSort.featured;
  String _query = '';
  int _visibleCount = _pageSize;
  bool _isLoadingMore = false;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
  }

  @override
  void didUpdateWidget(covariant ProductsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialCategory != null &&
        widget.initialCategory != oldWidget.initialCategory) {
      _selectedCategory = widget.initialCategory!;
      _visibleCount = _pageSize;
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (!_scrollController.hasClients || _isLoadingMore) return;
    final pos = _scrollController.position;
    if (pos.pixels >= pos.maxScrollExtent - 320) {
      final total = _filtered.length;
      if (_visibleCount < total) {
        setState(() => _isLoadingMore = true);
        Future<void>.delayed(const Duration(milliseconds: 120), () {
          if (!mounted) return;
          setState(() {
            _visibleCount = (_visibleCount + _pageSize).clamp(0, total);
            _isLoadingMore = false;
          });
        });
      }
    }
  }

  static const Map<String, List<String>> _mergedCategories = {
    'Banarasi Sarees': ['banarasi'],
    'Silk Sarees': ['silk', 'mysore', 'paithani', 'kanchipuram'],
    'Pattu Sarees': ['pattu', 'dharmavaram', 'kanchi'],
    'Cotton Sarees': ['cotton'],
    'Cotton & Linen': ['lenin', 'linen', 'cotton&lenin'],
    'Designer Sarees': ['designer', 'kundan', 'net'],
    'Georgette Sarees': ['georgette', 'chiffon'],
    'Kalamkari Sarees': ['kalamkari'],
    'Jute Sarees': ['jute'],
    'Saree Elite': ['elite', 'catalogue', 'banjara', 'pochampally'],
  };

  List<String> get _allCategories {
    final result = <String>['All', ..._mergedCategories.keys];
    final seen = result.map((e) => e.toLowerCase()).toSet();
    final mergedKeywords = _mergedCategories.values.expand((v) => v).toSet();
    for (final raw in widget.categories) {
      final cat = raw.trim();
      if (cat.isEmpty) continue;
      final lower = cat.toLowerCase();
      if (seen.contains(lower)) continue;
      final coveredByMerged =
          mergedKeywords.any((kw) => lower.contains(kw) || kw.contains(lower));
      if (!coveredByMerged && seen.add(lower)) {
        result.add(cat);
      }
    }
    return result;
  }

  bool _matchesSelectedCategory(Product p, String sel) {
    if (sel == 'all') return true;
    final cat = p.category.trim().toLowerCase();
    final sub = (p.subcategory ?? '').trim().toLowerCase();
    final par = (p.parentCategory ?? '').trim().toLowerCase();
    final combined = '$cat $sub $par ${p.name.toLowerCase()}';

    for (final entry in _mergedCategories.entries) {
      if (entry.key.toLowerCase() == sel) {
        return entry.value.any((kw) => combined.contains(kw));
      }
    }

    return cat == sel ||
        sub == sel ||
        par == sel ||
        cat.contains(sel) ||
        par.contains(sel);
  }

  List<Product> get _filtered {
    final q = _query.trim().toLowerCase();
    final sel = _selectedCategory.trim().toLowerCase();
    final list = widget.products.where((p) {
      if (!_matchesSelectedCategory(p, sel)) return false;
      if (q.isEmpty) return true;
      final cat = p.category.trim().toLowerCase();
      final par = (p.parentCategory ?? '').trim().toLowerCase();
      return p.name.toLowerCase().contains(q) ||
          cat.contains(q) ||
          par.contains(q);
    }).toList();

    switch (_sort) {
      case ProductSort.priceLowHigh:
        list.sort((a, b) => a.price.compareTo(b.price));
      case ProductSort.priceHighLow:
        list.sort((a, b) => b.price.compareTo(a.price));
      case ProductSort.featured:
        break;
    }
    return list;
  }

  void _openSortFilterSheet() {
    final cats = _allCategories;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setSheetState) {
            return SafeArea(
              top: false,
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.of(ctx).size.height * 0.78,
                ),
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(
                          color: AppTheme.border,
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        const Expanded(
                          child: Text(
                            'Filter & Sort',
                            style: TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.bold,
                              color: AppTheme.textDark,
                            ),
                          ),
                        ),
                        if (_selectedCategory != 'All' ||
                            _sort != ProductSort.featured)
                          TextButton(
                            onPressed: () {
                              setState(() {
                                _selectedCategory = 'All';
                                _sort = ProductSort.featured;
                                _visibleCount = _pageSize;
                              });
                              Navigator.pop(ctx);
                            },
                            child: const Text('Reset'),
                          ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'CATEGORIES',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.8,
                        color: AppTheme.muted,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: cats.map((cat) {
                        final selected =
                            cat.toLowerCase() == _selectedCategory.toLowerCase();
                        return ChoiceChip(
                          label: Text(cat),
                          selected: selected,
                          onSelected: (_) {
                            setState(() {
                              _selectedCategory = cat;
                              _visibleCount = _pageSize;
                            });
                            setSheetState(() {});
                          },
                          selectedColor: AppTheme.primary,
                          backgroundColor: AppTheme.background,
                          labelStyle: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                            color: selected ? Colors.white : AppTheme.textDark,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(20),
                            side: BorderSide(
                              color: selected ? AppTheme.primary : AppTheme.border,
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'SORT BY',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.8,
                        color: AppTheme.muted,
                      ),
                    ),
                    const SizedBox(height: 6),
                    ...<MapEntry<ProductSort, String>>[
                      const MapEntry(ProductSort.featured, 'Featured'),
                      const MapEntry(
                        ProductSort.priceLowHigh,
                        'Price: Low to High',
                      ),
                      const MapEntry(
                        ProductSort.priceHighLow,
                        'Price: High to Low',
                      ),
                    ].map((entry) {
                      final active = _sort == entry.key;
                      return ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          entry.value,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight:
                                active ? FontWeight.bold : FontWeight.w500,
                            color: active ? AppTheme.primary : AppTheme.textDark,
                          ),
                        ),
                        trailing: active
                            ? const Icon(
                                Icons.check_circle,
                                color: AppTheme.primary,
                                size: 20,
                              )
                            : const Icon(
                                Icons.radio_button_unchecked,
                                color: AppTheme.muted,
                                size: 20,
                              ),
                        onTap: () {
                          setState(() {
                            _sort = entry.key;
                            _visibleCount = _pageSize;
                          });
                          Navigator.pop(ctx);
                        },
                      );
                    }),
                  ],
                ),
              ),
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final items = _filtered;
    final visibleCount = _visibleCount.clamp(0, items.length);
    final visibleItems = items.take(visibleCount).toList(growable: false);
    final hasMore = visibleCount < items.length;
    final hasActiveFilter =
        _selectedCategory != 'All' || _sort != ProductSort.featured;

    return RefreshIndicator(
      color: AppTheme.primary,
      onRefresh: widget.onRefresh,
      child: CustomScrollView(
        controller: _scrollController,
        slivers: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          _selectedCategory == 'All'
                              ? 'All Sarees'
                              : _selectedCategory,
                          style: const TextStyle(
                            fontSize: 21,
                            fontWeight: FontWeight.bold,
                            color: AppTheme.textDark,
                          ),
                        ),
                      ),
                      Text(
                        '${items.length} ${items.length == 1 ? 'saree' : 'sarees'}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppTheme.muted,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _searchController,
                          onChanged: (v) => setState(() {
                            _query = v;
                            _visibleCount = _pageSize;
                          }),
                          decoration: InputDecoration(
                            hintText: 'Search sarees...',
                            prefixIcon: const Icon(Icons.search, size: 20),
                            suffixIcon: _query.isNotEmpty
                                ? IconButton(
                                    icon: const Icon(Icons.close, size: 18),
                                    onPressed: () {
                                      _searchController.clear();
                                      setState(() {
                                        _query = '';
                                        _visibleCount = _pageSize;
                                      });
                                    },
                                  )
                                : null,
                            contentPadding: const EdgeInsets.symmetric(
                              vertical: 10,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      InkWell(
                        onTap: _openSortFilterSheet,
                        borderRadius: BorderRadius.circular(12),
                        child: Container(
                          height: 46,
                          padding: const EdgeInsets.symmetric(horizontal: 14),
                          decoration: BoxDecoration(
                            color: hasActiveFilter
                                ? AppTheme.primary
                                : AppTheme.surface,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: hasActiveFilter
                                  ? AppTheme.primary
                                  : AppTheme.border,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.tune,
                                size: 17,
                                color: hasActiveFilter
                                    ? Colors.white
                                    : AppTheme.primary,
                              ),
                              const SizedBox(width: 5),
                              Text(
                                'Sort',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: hasActiveFilter
                                      ? Colors.white
                                      : AppTheme.textDark,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          if (items.isEmpty)
            const SliverFillRemaining(
              hasScrollBody: false,
              child: Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'No sarees match your search.',
                    style: TextStyle(color: AppTheme.muted),
                  ),
                ),
              ),
            )
          else
            SliverPadding(
              padding: EdgeInsets.fromLTRB(16, 8, 16, hasMore ? 16 : 96),
              sliver: SliverGrid(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: 0.62,
                ),
                delegate: SliverChildBuilderDelegate(
                  (context, index) {
                    final product = visibleItems[index];
                    return ListenableBuilder(
                      listenable: widget.storeProvider,
                      builder: (context, _) => ProductCardWidget(
                        product: product,
                        storeProvider: widget.storeProvider,
                        authProvider: widget.authProvider,
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => ProductDetailScreen(
                              product: product,
                              storeProvider: widget.storeProvider,
                              authProvider: widget.authProvider,
                              relatedProducts: widget.products,
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                  childCount: visibleItems.length,
                ),
              ),
            ),
          if (hasMore)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(16, 8, 16, 96),
                child: Center(
                  child: SizedBox(
                    width: 24,
                    height: 24,
                    child: CircularProgressIndicator(
                      strokeWidth: 2.2,
                      color: AppTheme.primary,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
