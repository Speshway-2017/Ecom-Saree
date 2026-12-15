import 'package:flutter/material.dart';

import '../../core/config/api_config.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/category_tile.dart';
import '../../models/product.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';
import '../../services/catalog_service.dart';
import '../../services/connectivity_service.dart';
import '../../services/notification_service.dart';
import '../../services/store_service.dart';
import '../../widgets/lazy_network_image.dart';
import '../../widgets/product_card.dart';
import '../../widgets/server_settings_dialog.dart';
import '../cart/cart_screen.dart';
import '../notifications/notifications_screen.dart';
import '../offline/offline_screens.dart';
import '../orders/orders_screen.dart';
import '../product/product_detail_screen.dart';
import '../products/products_screen.dart';
import '../profile/profile_screen.dart';
import '../wishlist/wishlist_screen.dart';

class HomeScreen extends StatefulWidget {
  static final ValueNotifier<int?> pendingTabNotifier = ValueNotifier<int?>(null);

  final AuthProvider authProvider;
  final CatalogService catalogService;
  final StoreProvider? storeProvider;

  const HomeScreen({
    super.key,
    required this.authProvider,
    required this.catalogService,
    this.storeProvider,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  late final StoreProvider _storeProvider =
      widget.storeProvider ??
      StoreProvider(
        storeService: StoreService(ApiClient()),
        authProvider: widget.authProvider,
      );

  late Future<HomeFeed> _feedFuture;
  List<Product> _cachedProducts = const [];
  int _tabIndex = 2; // 0: Products, 1: Wishlist, 2: Home, 3: Orders, 4: Profile
  int _ordersReturnTab = 2;
  int _wishlistReturnTab = 2;
  String? _selectedProductsCategory;

  final PageController _heroController = PageController();
  final ScrollController _categoryScrollController = ScrollController();
  int _heroPage = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _feedFuture = widget.catalogService.fetchHomeFeed();
    _loadCachedCatalog();
    _storeProvider.init();
    ConnectivityService.instance.registerSyncHandler(
      _storeProvider.syncWithServer,
    );
    ConnectivityService.instance.addListener(_onConnectivityChanged);
    HomeScreen.pendingTabNotifier.addListener(_onPendingTab);
  }

  Future<void> _loadCachedCatalog() async {
    final cached = await widget.catalogService.loadCachedProducts();
    if (mounted && cached.isNotEmpty) {
      setState(() => _cachedProducts = cached);
    }
  }

  void _onConnectivityChanged() {
    if (!mounted) return;
    final conn = ConnectivityService.instance;
    if (conn.justRestored) {
      conn.clearRestoredFlag();
      _refresh();
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) =>
              ConnectionRestoredScreen(storeProvider: _storeProvider),
        ),
      );
    } else {
      setState(() {});
    }
  }

  void _onPendingTab() {
    final next = HomeScreen.pendingTabNotifier.value;
    if (next != null && mounted) {
      HomeScreen.pendingTabNotifier.value = null;
      setState(() => _tabIndex = next);
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && mounted) {
      _refresh();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    ConnectivityService.instance.removeListener(_onConnectivityChanged);
    HomeScreen.pendingTabNotifier.removeListener(_onPendingTab);
    _heroController.dispose();
    _categoryScrollController.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    final next = widget.catalogService.fetchHomeFeed();
    setState(() {
      _feedFuture = next;
    });
    try {
      await Future.wait([next, _storeProvider.syncWithServer()]);
    } catch (_) {
      // Errors are surfaced by FutureBuilder UI
    }
  }

  void _openCart() {
    if (!ConnectivityService.instance.isOnline) {
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => OfflineCartScreen(storeProvider: _storeProvider),
        ),
      );
      return;
    }
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CartScreen(
          storeProvider: _storeProvider,
          authProvider: widget.authProvider,
          onOrderSuccess: () => setState(() => _tabIndex = 3),
        ),
      ),
    );
  }

  void _openCategory(String category) {
    setState(() {
      _selectedProductsCategory = category;
      _tabIndex = 0;
    });
  }

  void _showNotificationsSheet() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => NotificationsScreen(
          storeProvider: _storeProvider,
          onOpenOrders: () => setState(() => _tabIndex = 3),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        automaticallyImplyLeading: false,
        titleSpacing: 16,
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: AppTheme.background,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppTheme.border),
              ),
              clipBehavior: Clip.antiAlias,
              child: Transform.scale(
                scale: 1.12,
                child: Image.asset(
                  'assets/images/savitri-logo.jpg',
                  width: 34,
                  height: 34,
                  fit: BoxFit.cover,
                ),
              ),
            ),
            const SizedBox(width: 10),
            const Text(
              'Savitri Sarees',
              style: TextStyle(
                color: AppTheme.primary,
                fontWeight: FontWeight.bold,
                fontSize: 19,
              ),
            ),
          ],
        ),
        actions: [
          ListenableBuilder(
            listenable: Listenable.merge([
              widget.authProvider,
              NotificationService.instance,
            ]),
            builder: (context, _) {
              if (!widget.authProvider.isAuthenticated) {
                return const SizedBox.shrink();
              }
              final unread = NotificationService.instance.unreadCount;
              return IconButton(
                tooltip: 'Notifications',
                icon: Badge(
                  isLabelVisible: unread > 0,
                  label: Text(unread > 9 ? '9+' : '$unread'),
                  backgroundColor: AppTheme.primary,
                  child: const Icon(
                    Icons.notifications_none,
                    color: AppTheme.textDark,
                  ),
                ),
                onPressed: _showNotificationsSheet,
              );
            },
          ),
        ],
      ),
      body: FutureBuilder<HomeFeed>(
        future: _feedFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting &&
              !snapshot.hasData) {
            return const Center(
              child: CircularProgressIndicator(color: AppTheme.primary),
            );
          }

          if (snapshot.hasError && !snapshot.hasData) {
            if (!ConnectivityService.instance.isOnline) {
              if (_cachedProducts.isNotEmpty) {
                return OfflineHomeScreen(
                  cachedProducts: _cachedProducts,
                  storeProvider: _storeProvider,
                  authProvider: widget.authProvider,
                );
              }
              return NoInternetScreen(
                onRetry: () async {
                  await ConnectivityService.instance.checkNow();
                  await _refresh();
                },
                onOpenOfflineHome: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => OfflineHomeScreen(
                      cachedProducts: _cachedProducts,
                      storeProvider: _storeProvider,
                      authProvider: widget.authProvider,
                    ),
                  ),
                ),
              );
            }
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.wifi_off,
                      size: 48,
                      color: AppTheme.muted,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      snapshot.error.toString(),
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: AppTheme.muted),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Server: ${ApiConfig.baseUrl}',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: AppTheme.textMuted,
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Wrap(
                      spacing: 12,
                      runSpacing: 8,
                      alignment: WrapAlignment.center,
                      children: [
                        ElevatedButton(
                          onPressed: _refresh,
                          child: const Text('Retry'),
                        ),
                        OutlinedButton.icon(
                          onPressed: () async {
                            final changed = await showServerSettingsDialog(
                              context,
                            );
                            if (changed && mounted) {
                              _refresh();
                            }
                          },
                          icon: const Icon(Icons.dns_outlined, size: 18),
                          label: const Text('Change Server'),
                        ),
                        OutlinedButton.icon(
                          onPressed: () => Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => OfflineCenterScreen(
                                storeProvider: _storeProvider,
                                authProvider: widget.authProvider,
                              ),
                            ),
                          ),
                          icon: const Icon(Icons.cloud_off_outlined, size: 18),
                          label: const Text('Offline Mode'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          }

          final feed = snapshot.data ??
              const HomeFeed(
                banners: [],
                categoryTiles: [],
                bestsellers: [],
                featured: [],
                products: [],
              );

          switch (_tabIndex) {
            case 0:
              return ProductsScreen(
                products: feed.products,
                categories: feed.categories,
                initialCategory: _selectedProductsCategory,
                storeProvider: _storeProvider,
                authProvider: widget.authProvider,
                onRefresh: _refresh,
              );
            case 1:
              if (!ConnectivityService.instance.isOnline) {
                return OfflineWishlistScreen(storeProvider: _storeProvider);
              }
              return WishlistScreen(
                allProducts: feed.products,
                storeProvider: _storeProvider,
                authProvider: widget.authProvider,
                onExplore: () => setState(() => _tabIndex = 0),
                onBack: () => setState(() {
                  _tabIndex = _wishlistReturnTab;
                  _wishlistReturnTab = 2;
                }),
              );
            case 3:
              return OrdersScreen(
                storeProvider: _storeProvider,
                authProvider: widget.authProvider,
                onBackToHome: () => setState(() {
                  _tabIndex = _ordersReturnTab;
                  _ordersReturnTab = 2;
                }),
              );
            case 4:
              return ProfileScreen(
                authProvider: widget.authProvider,
                storeProvider: _storeProvider,
                onOpenOrders: () => setState(() {
                  _ordersReturnTab = 4;
                  _tabIndex = 3;
                }),
                onOpenWishlist: () => setState(() {
                  _wishlistReturnTab = 4;
                  _tabIndex = 1;
                }),
              );
            case 2:
            default:
              return _buildHomeTab(feed);
          }
        },
      ),
      floatingActionButton: ListenableBuilder(
        listenable: _storeProvider,
        builder: (context, _) {
          final count = _storeProvider.cartCount;
          return FloatingActionButton(
            onPressed: _openCart,
            backgroundColor: AppTheme.primary,
            foregroundColor: Colors.white,
            elevation: 4,
            shape: const CircleBorder(),
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                const Icon(Icons.shopping_cart_outlined),
                if (count > 0)
                  Positioned(
                    right: -8,
                    top: -8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 5,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: AppTheme.secondary,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        count > 99 ? '99+' : '$count',
                        style: const TextStyle(
                          color: AppTheme.textDark,
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          );
        },
      ),
      bottomNavigationBar: _buildBottomNav(),
    );
  }

  String _timeGreeting() {
    final hour = DateTime.now().hour;
    if (hour >= 5 && hour < 12) return 'Good Morning';
    if (hour >= 12 && hour < 17) return 'Good Afternoon';
    if (hour >= 17 && hour < 21) return 'Good Evening';
    return 'Good Night';
  }

  Widget _buildGreetingBanner() {
    final greeting = _timeGreeting();
    final user = widget.authProvider.user;
    final rawName = user?.name?.trim() ?? '';
    final firstName =
        rawName.isNotEmpty ? rawName.split(RegExp(r'\s+')).first : '';
    final initials = user?.initials ?? 'S';

    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFF5C1724), Color(0xFF3E0F18)],
          ),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: AppTheme.secondary.withValues(alpha: 0.45),
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF3E0F18).withValues(alpha: 0.18),
              blurRadius: 14,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 18,
                        height: 2,
                        color: AppTheme.secondary,
                      ),
                      const SizedBox(width: 7),
                      const Text(
                        'SAVITRI SAREE MANDIR',
                        style: TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 1.6,
                          color: AppTheme.secondary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    firstName.isNotEmpty ? firstName : 'Welcome',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontFamily: 'Georgia',
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    greeting,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppTheme.secondary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Handcrafted silk & heirloom weaves curated for you',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      color: Colors.white70,
                    ),
                  ),
                ],
              ),
            ),
            if (firstName.isNotEmpty) ...[
              const SizedBox(width: 12),
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: AppTheme.secondary.withValues(alpha: 0.65),
                    width: 1.5,
                  ),
                ),
                alignment: Alignment.center,
                child: Text(
                  initials,
                  style: const TextStyle(
                    fontFamily: 'Georgia',
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.secondary,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildHomeTab(HomeFeed feed) {
    final allProductsPreview = feed.products.take(6).toList(growable: false);
    return RefreshIndicator(
      color: AppTheme.primary,
      onRefresh: _refresh,
      child: CustomScrollView(
        slivers: [
          if (ConnectivityService.instance.hasPendingSync)
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
                child: InkWell(
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) =>
                          SyncPendingScreen(storeProvider: _storeProvider),
                    ),
                  ),
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 10,
                    ),
                    decoration: BoxDecoration(
                      color: AppTheme.secondary.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AppTheme.secondary.withValues(alpha: 0.45),
                      ),
                    ),
                    child: const Row(
                      children: [
                        Icon(Icons.sync_problem, color: AppTheme.primary, size: 18),
                        SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Sync Pending — Tap to sync offline changes',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: AppTheme.textDark,
                            ),
                          ),
                        ),
                        Icon(Icons.chevron_right, size: 18, color: AppTheme.muted),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          SliverToBoxAdapter(child: _buildGreetingBanner()),
          if (feed.heroSlides.isNotEmpty)
            SliverToBoxAdapter(child: _buildHeroCarousel(feed.heroSlides)),
          if (feed.categoryTiles.isNotEmpty)
            SliverToBoxAdapter(
              child: _buildCategorySection(feed.categoryTiles),
            ),
          if (feed.bestsellers.isNotEmpty)
            ..._buildProductGridSlivers('Bestsellers', feed.bestsellers),
          if (feed.featured.isNotEmpty)
            ..._buildProductGridSlivers('Featured Collection', feed.featured),
          if (allProductsPreview.isNotEmpty)
            ..._buildProductGridSlivers('All Sarees', allProductsPreview),
          if (feed.heroSlides.isEmpty &&
              feed.categoryTiles.isEmpty &&
              feed.products.isEmpty)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: Center(
                  child: Text(
                    'No sarees available right now.',
                    style: TextStyle(color: AppTheme.muted),
                  ),
                ),
              ),
            ),
          const SliverToBoxAdapter(child: SizedBox(height: 96)),
        ],
      ),
    );
  }

  Widget _buildHeroCarousel(List<HeroSlide> slides) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: SizedBox(
          height: 220,
          child: Stack(
            children: [
              PageView.builder(
                controller: _heroController,
                itemCount: slides.length,
                onPageChanged: (idx) => setState(() => _heroPage = idx),
                itemBuilder: (_, idx) {
                  final slide = slides[idx];
                  final url = ApiConfig.resolveMediaUrl(slide.image);
                  return Stack(
                    fit: StackFit.expand,
                    children: [
                      LazyNetworkImage(
                        url: url,
                        fit: BoxFit.cover,
                        alignment: Alignment.topCenter,
                        cacheWidth: 900,
                        cloudinaryWidth: 1000,
                        errorWidget: Container(
                          color: AppTheme.primary.withValues(alpha: 0.15),
                          child: const Icon(
                            Icons.image_outlined,
                            color: AppTheme.primary,
                            size: 40,
                          ),
                        ),
                      ),
                      Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.bottomCenter,
                            end: Alignment.topCenter,
                            colors: [
                              Colors.black.withValues(alpha: 0.72),
                              Colors.black.withValues(alpha: 0.28),
                              Colors.transparent,
                            ],
                          ),
                        ),
                      ),
                      Positioned(
                        left: 16,
                        right: 16,
                        bottom: 26,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              slide.title,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 22,
                                fontWeight: FontWeight.bold,
                                height: 1.1,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              slide.subtitle,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.9),
                                fontSize: 12,
                              ),
                            ),
                            const SizedBox(height: 10),
                            ElevatedButton(
                              onPressed: () => setState(() => _tabIndex = 0),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppTheme.primary,
                                foregroundColor: Colors.white,
                                minimumSize: const Size(0, 34),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 16,
                                  vertical: 6,
                                ),
                                shape: const StadiumBorder(),
                                textStyle: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              child: Text(slide.buttonLabel),
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                },
              ),
              if (slides.length > 1)
                Positioned(
                  bottom: 10,
                  left: 0,
                  right: 0,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(slides.length, (i) {
                      final active = i == _heroPage;
                      return AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        width: active ? 20 : 6,
                        height: 6,
                        decoration: BoxDecoration(
                          color: active
                              ? Colors.white
                              : Colors.white.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(10),
                        ),
                      );
                    }),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCategorySection(List<CategoryTile> tiles) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
      child: Column(
        children: [
          const Align(
            alignment: Alignment.centerLeft,
            child: Text(
              'Shop by Category',
              style: TextStyle(
                fontFamily: 'Georgia',
                fontSize: 20,
                fontWeight: FontWeight.bold,
                color: AppTheme.textDark,
              ),
            ),
          ),
          const SizedBox(height: 12),
          LayoutBuilder(
            builder: (context, constraints) {
              final cardWidth = (constraints.maxWidth - 12) / 2;
              final cardHeight = (cardWidth * 1.35).clamp(200.0, 250.0);
              return SizedBox(
                height: cardHeight,
                child: ListView.separated(
                  controller: _categoryScrollController,
                  scrollDirection: Axis.horizontal,
                  itemCount: tiles.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 12),
                  itemBuilder: (_, idx) {
                    final tile = tiles[idx];
                    final url = ApiConfig.resolveMediaUrl(tile.image);
                    return GestureDetector(
                      onTap: () => _openCategory(tile.category),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(18),
                        child: SizedBox(
                          width: cardWidth,
                          child: Stack(
                        fit: StackFit.expand,
                        children: [
                          Container(
                            color: const Color(0xFFF3ECE4),
                            child: url.isEmpty
                                ? const Icon(
                                    Icons.category_outlined,
                                    color: AppTheme.primary,
                                  )
                                : LazyNetworkImage(
                                    url: url,
                                    fit: BoxFit.cover,
                                    alignment: Alignment.topCenter,
                                    cacheWidth: 400,
                                    cloudinaryWidth: 500,
                                    errorWidget: const Icon(
                                      Icons.category_outlined,
                                      color: AppTheme.primary,
                                    ),
                                  ),
                          ),
                          Container(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.bottomCenter,
                                end: Alignment.topCenter,
                                stops: const [0.0, 0.45, 1.0],
                                colors: [
                                  Colors.black.withValues(alpha: 0.85),
                                  Colors.black.withValues(alpha: 0.22),
                                  Colors.transparent,
                                ],
                              ),
                            ),
                          ),
                          Positioned(
                            left: 14,
                            right: 12,
                            bottom: 14,
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  width: 22,
                                  height: 2.5,
                                  decoration: BoxDecoration(
                                    color: AppTheme.secondary,
                                    borderRadius: BorderRadius.circular(2),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        tile.category,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontFamily: 'Georgia',
                                          color: Colors.white,
                                          fontWeight: FontWeight.bold,
                                          fontSize: 16,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 4),
                                    const Icon(
                                      Icons.chevron_right,
                                      color: AppTheme.secondary,
                                      size: 18,
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          );
            },
          ),
        ],
      ),
    );
  }

  List<Widget> _buildProductGridSlivers(
    String title,
    List<Product> products,
  ) {
    return [
      SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontSize: 19,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textDark,
                  ),
                ),
              ),
              TextButton(
                onPressed: () => setState(() {
                  _selectedProductsCategory = 'All';
                  _tabIndex = 0;
                }),
                child: const Text('View All'),
              ),
            ],
          ),
        ),
      ),
      SliverPadding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        sliver: SliverGrid(
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 0.62,
          ),
          delegate: SliverChildBuilderDelegate(
            (_, idx) {
              final product = products[idx];
              return ListenableBuilder(
                listenable: _storeProvider,
                builder: (context, _) => ProductCardWidget(
                  product: product,
                  storeProvider: _storeProvider,
                  authProvider: widget.authProvider,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => ProductDetailScreen(
                        product: product,
                        storeProvider: _storeProvider,
                        authProvider: widget.authProvider,
                        relatedProducts: products,
                      ),
                    ),
                  ),
                ),
              );
            },
            childCount: products.length,
          ),
        ),
      ),
    ];
  }

  Widget _buildBottomNav() {
    return Container(
      decoration: BoxDecoration(
        color: AppTheme.surface,
        border: const Border(top: BorderSide(color: AppTheme.border)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.06),
            blurRadius: 10,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 64,
          child: Row(
            children: [
              _navItem(0, Icons.shopping_bag_outlined, 'Products'),
              _navItem(1, Icons.favorite_border, 'Wishlist'),
              _homeNavItem(),
              _navItem(3, Icons.inventory_2_outlined, 'Orders'),
              _navItem(
                4,
                Icons.person_outline,
                'Profile',
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _navItem(int index, IconData icon, String label) {
    final active = _tabIndex == index;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() {
          if (index == 1) _wishlistReturnTab = 2;
          if (index == 3) _ordersReturnTab = 2;
          _tabIndex = index;
        }),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 21,
              color: active ? AppTheme.primary : AppTheme.muted,
            ),
            const SizedBox(height: 3),
            Text(
              label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                color: active ? AppTheme.primary : AppTheme.muted,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _homeNavItem() {
    final active = _tabIndex == 2;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _tabIndex = 2),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: active
                    ? AppTheme.primary
                    : AppTheme.primary.withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.home_outlined,
                size: 18,
                color: active ? Colors.white : AppTheme.primary,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              'Home',
              style: TextStyle(
                fontSize: 11,
                fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                color: active ? AppTheme.primary : AppTheme.muted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
