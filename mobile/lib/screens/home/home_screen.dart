import 'package:flutter/material.dart';

import '../../core/config/api_config.dart';
import '../../core/theme/app_theme.dart';
import '../../models/category_tile.dart';
import '../../models/product.dart';
import '../../providers/auth_provider.dart';
import '../../services/catalog_service.dart';

class HomeScreen extends StatefulWidget {
  final AuthProvider authProvider;
  final CatalogService catalogService;

  const HomeScreen({
    super.key,
    required this.authProvider,
    required this.catalogService,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final TextEditingController _searchController = TextEditingController();
  HomeFeed? _feed;
  bool _loading = true;
  String? _error;
  String _selectedCategory = 'All';
  String _searchQuery = '';

  @override
  void initState() {
    super.initState();
    _loadFeed();
  }

  Future<void> _loadFeed() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final feed = await widget.catalogService.fetchHomeFeed();
      if (!mounted) return;
      setState(() {
        _feed = feed;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _handleAuthAction() async {
    if (widget.authProvider.isAuthenticated) {
      await widget.authProvider.logout();
      if (!mounted) return;
      Navigator.of(context).pushNamedAndRemoveUntil('/login', (_) => false);
    } else {
      Navigator.of(context).pushNamed('/login');
    }
  }

  List<Product> _filteredProducts(List<Product> products) {
    return products.where((p) {
      final matchesCategory = _selectedCategory == 'All' ||
          p.category.toLowerCase() == _selectedCategory.toLowerCase();
      final query = _searchQuery.trim().toLowerCase();
      final matchesSearch = query.isEmpty ||
          p.name.toLowerCase().contains(query) ||
          p.category.toLowerCase().contains(query);
      return matchesCategory && matchesSearch;
    }).toList();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.authProvider,
      builder: (context, _) {
        final user = widget.authProvider.user;
        return Scaffold(
          appBar: AppBar(
            title: const Text('Savitri Saree Mandir'),
            actions: [
              IconButton(
                tooltip: user != null ? 'Sign Out' : 'Sign In',
                icon: Icon(
                  user != null ? Icons.logout_rounded : Icons.login_rounded,
                  color: AppTheme.primary,
                ),
                onPressed: _handleAuthAction,
              ),
            ],
          ),
          body: RefreshIndicator(
            color: AppTheme.primary,
            onRefresh: _loadFeed,
            child: _buildBody(user?.displayName),
          ),
        );
      },
    );
  }

  Widget _buildBody(String? displayName) {
    if (_loading) {
      return const Center(
        child: CircularProgressIndicator(color: AppTheme.primary),
      );
    }

    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 60),
          const Icon(
            Icons.cloud_off_rounded,
            size: 64,
            color: AppTheme.textMuted,
          ),
          const SizedBox(height: 16),
          const Text(
            'Could not connect to server',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppTheme.textPrimary,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            _error!,
            textAlign: TextAlign.center,
            style: const TextStyle(color: AppTheme.textMuted),
          ),
          const SizedBox(height: 24),
          ElevatedButton.icon(
            onPressed: _loadFeed,
            icon: const Icon(Icons.refresh),
            label: const Text('Retry'),
          ),
        ],
      );
    }

    final feed = _feed!;
    final filtered = _filteredProducts(feed.products);

    return ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                displayName != null
                    ? 'Namaste, $displayName'
                    : 'Namaste, Guest',
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.primary,
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Discover handwoven silk & festive sarees',
                style: TextStyle(color: AppTheme.textMuted, fontSize: 13),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: _searchController,
                onChanged: (v) => setState(() => _searchQuery = v),
                decoration: InputDecoration(
                  hintText: 'Search Kanchipuram, Banarasi, Silk...',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _searchQuery.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear),
                          onPressed: () {
                            _searchController.clear();
                            setState(() => _searchQuery = '');
                          },
                        )
                      : null,
                ),
              ),
            ],
          ),
        ),
        if (feed.banners.isNotEmpty) _BannerCarousel(banners: feed.banners),
        if (feed.categoryTiles.isNotEmpty) ...[
          const _SectionHeader(title: 'Shop by Category'),
          _CategoryStrip(
            tiles: feed.categoryTiles,
            selectedCategory: _selectedCategory,
            onSelect: (category) {
              setState(() {
                _selectedCategory =
                    _selectedCategory == category ? 'All' : category;
              });
            },
          ),
        ],
        if (feed.bestsellers.isNotEmpty && _searchQuery.isEmpty) ...[
          const _SectionHeader(title: 'Bestsellers'),
          _HorizontalProductList(products: feed.bestsellers),
        ],
        if (feed.featured.isNotEmpty && _searchQuery.isEmpty) ...[
          const _SectionHeader(title: 'Featured Collection'),
          _HorizontalProductList(products: feed.featured),
        ],
        _SectionHeader(
          title: _selectedCategory == 'All'
              ? 'All Sarees (${filtered.length})'
              : '$_selectedCategory (${filtered.length})',
          trailing: _selectedCategory != 'All'
              ? TextButton(
                  onPressed: () => setState(() => _selectedCategory = 'All'),
                  child: const Text('Clear'),
                )
              : null,
        ),
        if (filtered.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16, vertical: 24),
            child: Text(
              'No sarees match your current filter.',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppTheme.textMuted),
            ),
          )
        else
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            padding: const EdgeInsets.symmetric(horizontal: 16),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 0.68,
            ),
            itemCount: filtered.length,
            itemBuilder: (context, index) =>
                _ProductCard(product: filtered[index]),
          ),
      ],
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  final Widget? trailing;

  const _SectionHeader({required this.title, this.trailing});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 10),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppTheme.textPrimary,
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}

class _BannerCarousel extends StatefulWidget {
  final List<String> banners;

  const _BannerCarousel({required this.banners});

  @override
  State<_BannerCarousel> createState() => _BannerCarouselState();
}

class _BannerCarouselState extends State<_BannerCarousel> {
  late final PageController _pageController;

  @override
  void initState() {
    super.initState();
    _pageController = PageController(viewportFraction: 0.92);
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 170,
      child: PageView.builder(
        controller: _pageController,
        itemCount: widget.banners.length,
        itemBuilder: (context, index) {
          final url = ApiConfig.resolveMediaUrl(widget.banners[index]);
          return Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(14),
              child: Image.network(
                url,
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) => Container(
                  color: AppTheme.primary.withValues(alpha: 0.1),
                  alignment: Alignment.center,
                  child: const Icon(
                    Icons.image_not_supported_outlined,
                    color: AppTheme.primary,
                    size: 36,
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _CategoryStrip extends StatelessWidget {
  final List<CategoryTile> tiles;
  final String selectedCategory;
  final ValueChanged<String> onSelect;

  const _CategoryStrip({
    required this.tiles,
    required this.selectedCategory,
    required this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 108,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: tiles.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, index) {
          final tile = tiles[index];
          final selected =
              selectedCategory.toLowerCase() == tile.category.toLowerCase();
          return GestureDetector(
            onTap: () => onSelect(tile.category),
            child: SizedBox(
              width: 82,
              child: Column(
                children: [
                  Container(
                    width: 66,
                    height: 66,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: selected ? AppTheme.primary : AppTheme.secondary,
                        width: selected ? 2.5 : 1.5,
                      ),
                    ),
                    child: ClipOval(
                      child: Image.network(
                        ApiConfig.resolveMediaUrl(tile.image),
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => const Icon(
                          Icons.checkroom_outlined,
                          color: AppTheme.primary,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    tile.category,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: selected ? FontWeight.bold : FontWeight.w500,
                      color:
                          selected ? AppTheme.primary : AppTheme.textPrimary,
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _HorizontalProductList extends StatelessWidget {
  final List<Product> products;

  const _HorizontalProductList({required this.products});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 240,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: products.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, index) => SizedBox(
          width: 164,
          child: _ProductCard(product: products[index]),
        ),
      ),
    );
  }
}

class _ProductCard extends StatelessWidget {
  final Product product;

  const _ProductCard({required this.product});

  @override
  Widget build(BuildContext context) {
    final imageUrl = ApiConfig.resolveMediaUrl(product.primaryImage);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: imageUrl.isNotEmpty
                ? Image.network(
                    imageUrl,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => _placeholder(),
                  )
                : _placeholder(),
          ),
          Padding(
            padding: const EdgeInsets.all(10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  product.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 13,
                    color: AppTheme.textPrimary,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Text(
                      '₹${product.price}',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 14,
                        color: AppTheme.primary,
                      ),
                    ),
                    if (product.cutoffPrice != null &&
                        product.cutoffPrice! > product.price) ...[
                      const SizedBox(width: 6),
                      Text(
                        '₹${product.cutoffPrice}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: AppTheme.textMuted,
                          decoration: TextDecoration.lineThrough,
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _placeholder() {
    return Container(
      width: double.infinity,
      color: AppTheme.primary.withValues(alpha: 0.06),
      alignment: Alignment.center,
      child: const Icon(
        Icons.checkroom_outlined,
        size: 36,
        color: AppTheme.primary,
      ),
    );
  }
}
