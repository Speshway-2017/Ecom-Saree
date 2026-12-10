import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';
import '../../models/product.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';
import '../../services/connectivity_service.dart';
import '../../widgets/cached_saree_image.dart';

class _OfflineImage extends StatelessWidget {
  final String url;
  final double? width;
  final double? height;

  const _OfflineImage({
    required this.url,
    this.width,
    this.height,
  });

  @override
  Widget build(BuildContext context) {
    final fallback = Container(
      width: width,
      height: height,
      color: AppTheme.primary.withValues(alpha: 0.06),
      alignment: Alignment.center,
      child: Icon(
        Icons.checkroom_outlined,
        color: AppTheme.primary.withValues(alpha: 0.45),
        size: 32,
      ),
    );
    if (url.trim().isEmpty) return fallback;
    return CachedSareeImage(
      url: url,
      width: width,
      height: height,
      fit: BoxFit.cover,
      memCacheWidth: 420,
      errorWidget: fallback,
    );
  }
}

/// Hub screen to inspect offline status and open any offline/sync screen.
class OfflineCenterScreen extends StatelessWidget {
  final StoreProvider storeProvider;
  final AuthProvider authProvider;
  final List<Product> cachedProducts;

  const OfflineCenterScreen({
    super.key,
    required this.storeProvider,
    required this.authProvider,
    this.cachedProducts = const [],
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: const Text('Offline & Sync')),
      body: ListenableBuilder(
        listenable: ConnectivityService.instance,
        builder: (context, _) {
          final conn = ConnectivityService.instance;
          final sampleProduct = cachedProducts.isNotEmpty
              ? cachedProducts.first
              : (storeProvider.wishlistProducts.isNotEmpty
                  ? storeProvider.wishlistProducts.first
                  : (storeProvider.cartItems.isNotEmpty
                      ? storeProvider.cartItems.first.product
                      : const Product(
                          id: 'offline-sample',
                          name: 'Banarasi Silk Saree',
                          price: 4999,
                          images: [],
                          category: 'Silk Sarees',
                          stock: 5,
                          description:
                              'Handwoven Banarasi silk saree saved for offline viewing.',
                        )));

          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.surface,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppTheme.border),
                ),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 22,
                      backgroundColor: (conn.isOnline
                              ? AppTheme.success
                              : AppTheme.error)
                          .withValues(alpha: 0.12),
                      child: Icon(
                        conn.isOnline ? Icons.wifi : Icons.wifi_off,
                        color: conn.isOnline ? AppTheme.success : AppTheme.error,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            conn.isOnline ? 'Connected Online' : 'Offline Mode',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 15,
                            ),
                          ),
                          Text(
                            'Pending sync actions: ${conn.pendingActions}',
                            style: const TextStyle(
                              fontSize: 12.5,
                              color: AppTheme.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                    TextButton(
                      onPressed: conn.checkNow,
                      child: const Text('Check'),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              _navTile(
                context,
                icon: Icons.wifi_off_outlined,
                title: 'No Internet Connection',
                subtitle: 'Offline empty/retry screen',
                page: NoInternetScreen(
                  onRetry: conn.checkNow,
                  onOpenOfflineHome: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => OfflineHomeScreen(
                        cachedProducts: cachedProducts,
                        storeProvider: storeProvider,
                        authProvider: authProvider,
                      ),
                    ),
                  ),
                ),
              ),
              _navTile(
                context,
                icon: Icons.home_outlined,
                title: 'Offline Home',
                subtitle: 'Cached saree catalog while offline',
                page: OfflineHomeScreen(
                  cachedProducts: cachedProducts,
                  storeProvider: storeProvider,
                  authProvider: authProvider,
                ),
              ),
              _navTile(
                context,
                icon: Icons.checkroom_outlined,
                title: 'Offline Product Details',
                subtitle: 'Cached saree view with offline actions',
                page: OfflineProductDetailsScreen(
                  product: sampleProduct,
                  storeProvider: storeProvider,
                ),
              ),
              _navTile(
                context,
                icon: Icons.shopping_cart_outlined,
                title: 'Offline Cart',
                subtitle: 'Locally saved cart items (${storeProvider.cartCount})',
                page: OfflineCartScreen(storeProvider: storeProvider),
              ),
              _navTile(
                context,
                icon: Icons.favorite_outline,
                title: 'Offline Wishlist',
                subtitle:
                    'Saved wishlist items (${storeProvider.wishlistProducts.length})',
                page: OfflineWishlistScreen(storeProvider: storeProvider),
              ),
              _navTile(
                context,
                icon: Icons.sync_problem_outlined,
                title: 'Sync Pending',
                subtitle: 'Queued offline changes waiting to sync',
                page: SyncPendingScreen(storeProvider: storeProvider),
              ),
              _navTile(
                context,
                icon: Icons.cloud_done_outlined,
                title: 'Sync Completed',
                subtitle: 'Confirmation after offline changes sync',
                page: const SyncCompletedScreen(),
              ),
              _navTile(
                context,
                icon: Icons.wifi_tethering,
                title: 'Connection Restored',
                subtitle: 'Back online notification & sync prompt',
                page: ConnectionRestoredScreen(storeProvider: storeProvider),
              ),
              _navTile(
                context,
                icon: Icons.credit_card_off_outlined,
                title: 'Offline Payment Unavailable',
                subtitle: 'Online payment blocked while offline',
                page: OfflinePaymentUnavailableScreen(
                  onRetry: conn.checkNow,
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _navTile(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required Widget page,
  }) {
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      color: AppTheme.surface,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: AppTheme.border),
      ),
      child: ListTile(
        leading: Container(
          width: 38,
          height: 38,
          decoration: BoxDecoration(
            color: AppTheme.primary.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: AppTheme.primary, size: 20),
        ),
        title: Text(
          title,
          style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5),
        ),
        subtitle: Text(
          subtitle,
          style: const TextStyle(fontSize: 12, color: AppTheme.muted),
        ),
        trailing: const Icon(Icons.chevron_right, color: AppTheme.muted),
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(builder: (_) => page),
        ),
      ),
    );
  }
}

/// 1. No Internet Connection Screen
class NoInternetScreen extends StatelessWidget {
  final Future<void> Function()? onRetry;
  final VoidCallback? onOpenOfflineHome;

  const NoInternetScreen({
    super.key,
    this.onRetry,
    this.onOpenOfflineHome,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: const Text('No Internet Connection')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  color: AppTheme.error.withValues(alpha: 0.1),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.wifi_off_rounded,
                  size: 42,
                  color: AppTheme.error,
                ),
              ),
              const SizedBox(height: 20),
              const Text(
                'No Internet Connection',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textDark,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'You appear to be offline. Check your Wi-Fi or mobile data and try again, or browse your saved sarees.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppTheme.muted, fontSize: 13.5),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () async {
                    if (onRetry != null) await onRetry!();
                    if (context.mounted && ConnectivityService.instance.isOnline) {
                      Navigator.of(context).pushReplacement(
                        MaterialPageRoute<void>(
                          builder: (_) => const ConnectionRestoredScreen(),
                        ),
                      );
                    }
                  },
                  icon: const Icon(Icons.refresh),
                  label: const Text('Retry Connection'),
                ),
              ),
              if (onOpenOfflineHome != null) ...[
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: onOpenOfflineHome,
                    icon: const Icon(Icons.offline_pin_outlined),
                    label: const Text('Browse Offline Cache'),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// 2. Offline Home Screen
class OfflineHomeScreen extends StatelessWidget {
  final List<Product> cachedProducts;
  final StoreProvider storeProvider;
  final AuthProvider authProvider;

  const OfflineHomeScreen({
    super.key,
    required this.cachedProducts,
    required this.storeProvider,
    required this.authProvider,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        title: const Text('Offline Home'),
        actions: [
          IconButton(
            tooltip: 'Offline Cart',
            icon: const Icon(Icons.shopping_cart_outlined),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => OfflineCartScreen(storeProvider: storeProvider),
              ),
            ),
          ),
          IconButton(
            tooltip: 'Offline Wishlist',
            icon: const Icon(Icons.favorite_outline),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) =>
                    OfflineWishlistScreen(storeProvider: storeProvider),
              ),
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppTheme.secondary.withValues(alpha: 0.16),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppTheme.secondary.withValues(alpha: 0.4)),
            ),
            child: const Row(
              children: [
                Icon(Icons.cloud_off, color: AppTheme.primary, size: 20),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Offline Mode — Showing locally cached sarees. Cart & wishlist changes will sync when back online.',
                    style: TextStyle(fontSize: 12.5, color: AppTheme.textDark),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Saved Catalog',
            style: TextStyle(
              fontFamily: 'Georgia',
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppTheme.textDark,
            ),
          ),
          const SizedBox(height: 12),
          if (cachedProducts.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 40),
              child: Center(
                child: Text(
                  'No cached sarees available offline yet.',
                  style: TextStyle(color: AppTheme.muted),
                ),
              ),
            )
          else
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                childAspectRatio: 0.68,
                crossAxisSpacing: 12,
                mainAxisSpacing: 12,
              ),
              itemCount: cachedProducts.length.clamp(0, 12),
              itemBuilder: (context, idx) {
                final product = cachedProducts[idx];
                return InkWell(
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => OfflineProductDetailsScreen(
                        product: product,
                        storeProvider: storeProvider,
                      ),
                    ),
                  ),
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    decoration: BoxDecoration(
                      color: AppTheme.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppTheme.border),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _OfflineImage(
                            url: product.primaryImage,
                            width: double.infinity,
                          ),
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
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '₹${product.price}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: AppTheme.primary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
        ],
      ),
    );
  }
}

/// 3. Offline Product Details Screen
class OfflineProductDetailsScreen extends StatelessWidget {
  final Product product;
  final StoreProvider storeProvider;

  const OfflineProductDetailsScreen({
    super.key,
    required this.product,
    required this.storeProvider,
  });

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: storeProvider,
      builder: (context, _) {
        final wishlisted = storeProvider.isWishlisted(product.id);
        return Scaffold(
          backgroundColor: AppTheme.background,
          appBar: AppBar(
            title: const Text('Offline Product Details'),
            actions: [
              IconButton(
                icon: Icon(
                  wishlisted ? Icons.favorite : Icons.favorite_border,
                  color: wishlisted ? AppTheme.primary : null,
                ),
                onPressed: () {
                  storeProvider.toggleWishlist(product);
                  ConnectivityService.instance.markPendingAction();
                },
              ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: AppTheme.primary.withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.offline_bolt_outlined,
                        color: AppTheme.primary, size: 18),
                    SizedBox(width: 8),
                    Text(
                      'Viewing cached product details offline',
                      style: TextStyle(fontSize: 12.5, color: AppTheme.primary),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              ClipRRect(
                borderRadius: BorderRadius.circular(18),
                child: _OfflineImage(
                  url: product.primaryImage,
                  height: 300,
                  width: double.infinity,
                ),
              ),
              const SizedBox(height: 16),
              Text(
                product.name,
                style: const TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textDark,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                '₹${product.price}',
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.primary,
                ),
              ),
              if ((product.description ?? '').trim().isNotEmpty) ...[
                const SizedBox(height: 12),
                Text(
                  product.description!,
                  style: const TextStyle(
                    fontSize: 13.5,
                    color: AppTheme.muted,
                    height: 1.5,
                  ),
                ),
              ],
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () {
                    storeProvider.addToCart(product);
                    ConnectivityService.instance.markPendingAction();
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Saved to Offline Cart (sync pending)'),
                      ),
                    );
                  },
                  icon: const Icon(Icons.add_shopping_cart),
                  label: const Text('Add to Cart (Offline)'),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// 4. Offline Cart Screen
class OfflineCartScreen extends StatelessWidget {
  final StoreProvider storeProvider;

  const OfflineCartScreen({super.key, required this.storeProvider});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: storeProvider,
      builder: (context, _) {
        final items = storeProvider.cartItems;
        return Scaffold(
          backgroundColor: AppTheme.background,
          appBar: AppBar(title: const Text('Offline Cart')),
          body: Column(
            children: [
              Container(
                width: double.infinity,
                margin: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppTheme.secondary.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.sync_outlined, color: AppTheme.primary, size: 18),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Cart changes are saved locally and will sync automatically when online.',
                        style: TextStyle(fontSize: 12.5, color: AppTheme.textDark),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: items.isEmpty
                    ? const Center(
                        child: Text(
                          'Your offline cart is empty.',
                          style: TextStyle(color: AppTheme.muted),
                        ),
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: items.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (_, idx) {
                          final item = items[idx];
                          return Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppTheme.surface,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: AppTheme.border),
                            ),
                            child: Row(
                              children: [
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(10),
                                  child: _OfflineImage(
                                    url: item.product.primaryImage,
                                    width: 56,
                                    height: 68,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.product.name,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                      Text(
                                        'Qty: ${item.quantity} • ₹${item.lineTotal}',
                                        style: const TextStyle(
                                          color: AppTheme.primary,
                                          fontWeight: FontWeight.bold,
                                          fontSize: 13,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                IconButton(
                                  icon: const Icon(Icons.delete_outline,
                                      color: AppTheme.error),
                                  onPressed: () {
                                    storeProvider
                                        .removeFromCart(item.product.id);
                                    ConnectivityService.instance
                                        .markPendingAction();
                                  },
                                ),
                              ],
                            ),
                          );
                        },
                      ),
              ),
              if (items.isNotEmpty)
                SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) =>
                                const OfflinePaymentUnavailableScreen(),
                          ),
                        ),
                        child: Text(
                          'Proceed to Payment (₹${storeProvider.cartSubtotal})',
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

/// 5. Offline Wishlist Screen
class OfflineWishlistScreen extends StatelessWidget {
  final StoreProvider storeProvider;

  const OfflineWishlistScreen({super.key, required this.storeProvider});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: storeProvider,
      builder: (context, _) {
        final items = storeProvider.wishlistProducts;
        return Scaffold(
          backgroundColor: AppTheme.background,
          appBar: AppBar(title: const Text('Offline Wishlist')),
          body: items.isEmpty
              ? const Center(
                  child: Text(
                    'No saved sarees in offline wishlist.',
                    style: TextStyle(color: AppTheme.muted),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, idx) {
                    final product = items[idx];
                    return Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppTheme.surface,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppTheme.border),
                      ),
                      child: Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: _OfflineImage(
                              url: product.primaryImage,
                              width: 56,
                              height: 68,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  product.name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  '₹${product.price}',
                                  style: const TextStyle(
                                    color: AppTheme.primary,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          TextButton(
                            onPressed: () {
                              storeProvider.addToCart(product);
                              ConnectivityService.instance.markPendingAction();
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Moved to Offline Cart'),
                                ),
                              );
                            },
                            child: const Text('Add to Cart'),
                          ),
                        ],
                      ),
                    );
                  },
                ),
        );
      },
    );
  }
}

/// 6. Sync Pending Screen
class SyncPendingScreen extends StatelessWidget {
  final StoreProvider? storeProvider;

  const SyncPendingScreen({super.key, this.storeProvider});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: const Text('Sync Pending')),
      body: ListenableBuilder(
        listenable: ConnectivityService.instance,
        builder: (context, _) {
          final conn = ConnectivityService.instance;
          final syncing = conn.syncState == SyncState.syncing;
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 84,
                    height: 84,
                    decoration: BoxDecoration(
                      color: AppTheme.secondary.withValues(alpha: 0.2),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.sync_problem_rounded,
                      size: 42,
                      color: AppTheme.primary,
                    ),
                  ),
                  const SizedBox(height: 20),
                  const Text(
                    'Sync Pending',
                    style: TextStyle(
                      fontFamily: 'Georgia',
                      fontSize: 22,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    '${conn.pendingActions} offline change(s) queued to sync with Savitri Sarees.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: AppTheme.muted, fontSize: 13.5),
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: syncing
                          ? null
                          : () async {
                              final ok = await conn.runSync(
                                storeProvider?.syncWithServer,
                              );
                              if (!context.mounted) return;
                              if (ok) {
                                Navigator.of(context).pushReplacement(
                                  MaterialPageRoute<void>(
                                    builder: (_) => const SyncCompletedScreen(),
                                  ),
                                );
                              } else {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text(
                                      'Still offline. Changes remain safely queued.',
                                    ),
                                  ),
                                );
                              }
                            },
                      icon: syncing
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : const Icon(Icons.sync),
                      label: Text(syncing ? 'Syncing...' : 'Sync Now'),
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

/// 7. Sync Completed Screen
class SyncCompletedScreen extends StatelessWidget {
  const SyncCompletedScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: const Text('Sync Completed')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  color: AppTheme.success.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.cloud_done_rounded,
                  size: 42,
                  color: AppTheme.success,
                ),
              ),
              const SizedBox(height: 20),
              const Text(
                'Sync Completed',
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Your cart, wishlist, and catalog are now completely up to date.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppTheme.muted, fontSize: 13.5),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Continue Shopping'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// 8. Connection Restored Screen
class ConnectionRestoredScreen extends StatelessWidget {
  final StoreProvider? storeProvider;

  const ConnectionRestoredScreen({super.key, this.storeProvider});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: const Text('Connection Restored')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  color: AppTheme.success.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.wifi_rounded,
                  size: 42,
                  color: AppTheme.success,
                ),
              ),
              const SizedBox(height: 20),
              const Text(
                'Connection Restored',
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'You are back online. Sync your saved changes to continue seamlessly.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppTheme.muted, fontSize: 13.5),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () async {
                    ConnectivityService.instance.clearRestoredFlag();
                    if (storeProvider != null) {
                      await ConnectivityService.instance.runSync(
                        storeProvider!.syncWithServer,
                      );
                    }
                    if (!context.mounted) return;
                    Navigator.of(context).pushReplacement(
                      MaterialPageRoute<void>(
                        builder: (_) => const SyncCompletedScreen(),
                      ),
                    );
                  },
                  icon: const Icon(Icons.sync),
                  label: const Text('Sync & Continue'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// 9. Offline Payment Unavailable Screen
class OfflinePaymentUnavailableScreen extends StatelessWidget {
  final Future<void> Function()? onRetry;

  const OfflinePaymentUnavailableScreen({super.key, this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: const Text('Offline Payment Unavailable')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  color: AppTheme.error.withValues(alpha: 0.1),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.credit_card_off_rounded,
                  size: 42,
                  color: AppTheme.error,
                ),
              ),
              const SizedBox(height: 20),
              const Text(
                'Online Payment Unavailable',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Razorpay and online payments require an active internet connection. Your cart is saved safely—please reconnect or choose Cash on Delivery when online.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppTheme.muted, fontSize: 13.5),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () async {
                    if (onRetry != null) {
                      await onRetry!();
                    } else {
                      await ConnectivityService.instance.checkNow();
                    }
                    if (!context.mounted) return;
                    if (ConnectivityService.instance.isOnline) {
                      Navigator.of(context).pop();
                    } else {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Still offline. Please check your connection.'),
                        ),
                      );
                    }
                  },
                  icon: const Icon(Icons.refresh),
                  label: const Text('Retry Connection'),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Back to Checkout'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
