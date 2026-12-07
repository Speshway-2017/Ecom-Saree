import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';
import '../../models/product.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';
import '../../widgets/product_card.dart';
import '../product/product_detail_screen.dart';

class WishlistScreen extends StatelessWidget {
  final List<Product> allProducts;
  final StoreProvider storeProvider;
  final AuthProvider authProvider;
  final VoidCallback onExplore;

  const WishlistScreen({
    super.key,
    required this.allProducts,
    required this.storeProvider,
    required this.authProvider,
    required this.onExplore,
  });

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: storeProvider,
      builder: (context, _) {
        final wishlisted = allProducts
            .where((p) => storeProvider.isWishlisted(p.id))
            .toList();

        if (wishlisted.isEmpty) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 68,
                    height: 68,
                    decoration: BoxDecoration(
                      color: AppTheme.primary.withValues(alpha: 0.1),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.favorite_border,
                      color: AppTheme.primary,
                      size: 32,
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Your Wishlist is Empty',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: AppTheme.textDark,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Save your favourite silk & handloom sarees here.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppTheme.muted, fontSize: 13),
                  ),
                  const SizedBox(height: 18),
                  ElevatedButton(
                    onPressed: onExplore,
                    child: const Text('Explore Sarees'),
                  ),
                ],
              ),
            ),
          );
        }

        return CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'My Wishlist',
                      style: TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.textDark,
                      ),
                    ),
                    Text(
                      '${wishlisted.length} ${wishlisted.length == 1 ? 'saree' : 'sarees'} saved',
                      style: const TextStyle(color: AppTheme.muted, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
              sliver: SliverGrid(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: 0.62,
                ),
                delegate: SliverChildBuilderDelegate(
                  (context, index) {
                    final product = wishlisted[index];
                    return ProductCardWidget(
                      product: product,
                      storeProvider: storeProvider,
                      authProvider: authProvider,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => ProductDetailScreen(
                            product: product,
                            storeProvider: storeProvider,
                            authProvider: authProvider,
                            relatedProducts: allProducts,
                          ),
                        ),
                      ),
                    );
                  },
                  childCount: wishlisted.length,
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

