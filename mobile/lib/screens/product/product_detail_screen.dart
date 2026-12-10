import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/config/api_config.dart';
import '../../core/theme/app_theme.dart';
import '../../models/cart_item.dart';
import '../../models/product.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';
import '../../widgets/cached_saree_image.dart';
import '../../widgets/product_card.dart';
import '../cart/cart_screen.dart';
import '../cart/checkout_screen.dart';

class ProductDetailScreen extends StatefulWidget {
  final Product product;
  final StoreProvider storeProvider;
  final AuthProvider authProvider;
  final List<Product> relatedProducts;

  const ProductDetailScreen({
    super.key,
    required this.product,
    required this.storeProvider,
    required this.authProvider,
    this.relatedProducts = const [],
  });

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ReviewEntry {
  final String author;
  final int rating;
  final String date;
  final String comment;

  const _ReviewEntry({
    required this.author,
    required this.rating,
    required this.date,
    required this.comment,
  });
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  final PageController _pageController = PageController();
  int _selectedImage = 0;

  final List<_ReviewEntry> _reviews = [
    const _ReviewEntry(
      author: 'Ananya Reddy',
      rating: 5,
      date: '2026-11-18',
      comment:
          'Absolutely gorgeous saree! The silk texture feels rich, drapes effortlessly, and the zari border looks even better in person.',
    ),
    const _ReviewEntry(
      author: 'Priya Sharma',
      rating: 5,
      date: '2026-11-04',
      comment:
          'Wore this for a family wedding and received so many compliments. Color matches the photos and delivery was super quick.',
    ),
    const _ReviewEntry(
      author: 'Lakshmi Devi',
      rating: 4,
      date: '2026-10-27',
      comment:
          'Very elegant weave and comfortable to wear all day. Packaging from Savitri Sarees was neat and festive.',
    ),
  ];

  void _openWriteReviewSheet() {
    int selectedStars = 5;
    final nameCtrl = TextEditingController(
      text: widget.authProvider.user?.displayName ?? '',
    );
    final commentCtrl = TextEditingController();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            16,
            20,
            20 + MediaQuery.of(ctx).viewInsets.bottom,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Write a Review',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 12),
                Row(
                  children: List.generate(5, (i) {
                    final star = i + 1;
                    return IconButton(
                      onPressed: () =>
                          setSheetState(() => selectedStars = star),
                      icon: Icon(
                        star <= selectedStars
                            ? Icons.star
                            : Icons.star_border,
                        color: AppTheme.secondary,
                        size: 28,
                      ),
                    );
                  }),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(labelText: 'Your Name'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: commentCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Share your experience',
                  ),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () {
                    final comment = commentCtrl.text.trim();
                    if (comment.isEmpty) return;
                    final now = DateTime.now();
                    final dateStr =
                        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
                    setState(() {
                      _reviews.insert(
                        0,
                        _ReviewEntry(
                          author: nameCtrl.text.trim().isEmpty
                              ? 'Customer'
                              : nameCtrl.text.trim(),
                          rating: selectedStars,
                          date: dateStr,
                          comment: comment,
                        ),
                      );
                    });
                    Navigator.pop(ctx);
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Thank you for your review!')),
                    );
                  },
                  child: const Text('Submit Review'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _handleAddToCart() async {
    await widget.storeProvider.addToCart(widget.product);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Product added to cart'),
        duration: Duration(seconds: 1),
      ),
    );
  }

  Future<void> _handleBuyNow() async {
    if (!widget.authProvider.isAuthenticated) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please login to proceed to checkout')),
      );
      Navigator.of(context).pushNamed('/login');
      return;
    }
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CheckoutScreen(
          storeProvider: widget.storeProvider,
          authProvider: widget.authProvider,
          buyNowItem: CartItem(product: widget.product, quantity: 1),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final images = p.images.isNotEmpty ? p.images : [''];
    final stock = p.stock ?? 10;
    final discount = p.effectiveDiscount;

    return ListenableBuilder(
      listenable: widget.storeProvider,
      builder: (context, _) {
        final wishlisted = widget.storeProvider.isWishlisted(p.id);

        return Scaffold(
          backgroundColor: AppTheme.background,
          body: CustomScrollView(
            slivers: [
              SliverToBoxAdapter(
                child: SizedBox(
                  height: 390,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      PageView.builder(
                        controller: _pageController,
                        itemCount: images.length,
                        onPageChanged: (idx) =>
                            setState(() => _selectedImage = idx),
                        itemBuilder: (_, idx) {
                          final url = ApiConfig.resolveMediaUrl(images[idx]);
                          return Container(
                            color: const Color(0xFFF3ECE4),
                            child: url.isEmpty
                                ? const Icon(
                                    Icons.image_outlined,
                                    size: 56,
                                    color: AppTheme.muted,
                                  )
                                : CachedSareeImage(
                                    url: url,
                                    fit: BoxFit.cover,
                                    memCacheWidth: 960,
                                    errorWidget: const Icon(
                                      Icons.broken_image_outlined,
                                      size: 48,
                                      color: AppTheme.muted,
                                    ),
                                  ),
                          );
                        },
                      ),
                      // Top floating back & action buttons
                      Positioned(
                        top: MediaQuery.of(context).padding.top + 8,
                        left: 12,
                        right: 12,
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            _circleButton(
                              icon: Icons.chevron_left,
                              onTap: () => Navigator.of(context).pop(),
                            ),
                            Column(
                              children: [
                                _circleButton(
                                  icon: wishlisted
                                      ? Icons.favorite
                                      : Icons.favorite_border,
                                  iconColor: wishlisted
                                      ? AppTheme.primary
                                      : AppTheme.textDark,
                                  onTap: () =>
                                      widget.storeProvider.toggleWishlist(p),
                                ),
                                const SizedBox(height: 8),
                                _circleButton(
                                  icon: Icons.share_outlined,
                                  onTap: () async {
                                    await Clipboard.setData(
                                      ClipboardData(
                                        text: '${p.name} — ₹${p.price}',
                                      ),
                                    );
                                    if (!context.mounted) return;
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                        content: Text(
                                          'Product info copied to clipboard',
                                        ),
                                      ),
                                    );
                                  },
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      // Rating pill bottom-left
                      Positioned(
                        left: 14,
                        bottom: 24,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.94),
                            borderRadius: BorderRadius.circular(20),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.08),
                                blurRadius: 6,
                              ),
                            ],
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                p.rating.toStringAsFixed(1),
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 12,
                                  color: AppTheme.textDark,
                                ),
                              ),
                              const SizedBox(width: 3),
                              const Icon(
                                Icons.star,
                                size: 13,
                                color: AppTheme.secondary,
                              ),
                              Container(
                                height: 11,
                                width: 1,
                                margin: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                ),
                                color: AppTheme.border,
                              ),
                              Text(
                                '${p.reviewCount}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: AppTheme.muted,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      if (images.length > 1)
                        Positioned(
                          bottom: 24,
                          right: 14,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.black54,
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Text(
                              '${_selectedImage + 1}/${images.length}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              // Elevated rounded sheet
              SliverToBoxAdapter(
                child: Transform.translate(
                  offset: const Offset(0, -16),
                  child: Container(
                    decoration: const BoxDecoration(
                      color: AppTheme.background,
                      borderRadius: BorderRadius.vertical(
                        top: Radius.circular(24),
                      ),
                    ),
                    padding: const EdgeInsets.fromLTRB(16, 20, 16, 24),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          p.name.toUpperCase(),
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                            letterSpacing: 0.4,
                            color: AppTheme.textDark,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.baseline,
                          textBaseline: TextBaseline.alphabetic,
                          children: [
                            Text(
                              '₹${p.price}',
                              style: const TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.bold,
                                color: AppTheme.textDark,
                              ),
                            ),
                            if (p.cutoffPrice != null &&
                                p.cutoffPrice! > p.price) ...[
                              const SizedBox(width: 8),
                              Text(
                                '₹${p.cutoffPrice}',
                                style: const TextStyle(
                                  fontSize: 15,
                                  color: AppTheme.muted,
                                  decoration: TextDecoration.lineThrough,
                                ),
                              ),
                            ],
                            if (discount > 0) ...[
                              const SizedBox(width: 8),
                              Text(
                                '$discount% OFF',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.bold,
                                  color: Color(0xFF15803D),
                                ),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 16),
                        // Trust & Delivery Strip
                        Container(
                          padding: const EdgeInsets.symmetric(
                            vertical: 12,
                            horizontal: 8,
                          ),
                          decoration: BoxDecoration(
                            color: AppTheme.surface,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: AppTheme.border),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: _trustItem(
                                  icon: Icons.check,
                                  iconColor: stock > 0
                                      ? const Color(0xFF15803D)
                                      : AppTheme.error,
                                  label: stock > 0
                                      ? '$stock in Stock'
                                      : 'Sold Out',
                                ),
                              ),
                              Container(
                                width: 1,
                                height: 28,
                                color: AppTheme.border,
                              ),
                              Expanded(
                                child: _trustItem(
                                  icon: Icons.local_shipping_outlined,
                                  iconColor: AppTheme.primary,
                                  label: '5–6 Day Delivery',
                                ),
                              ),
                              Container(
                                width: 1,
                                height: 28,
                                color: AppTheme.border,
                              ),
                              Expanded(
                                child: _trustItem(
                                  icon: Icons.verified_user_outlined,
                                  iconColor: AppTheme.primary,
                                  label: 'Pure Handloom',
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                        // Grouped Product Details & Care Instructions Card
                        Material(
                          color: AppTheme.surface,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(18),
                            side: const BorderSide(color: AppTheme.border),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: Theme(
                            data: Theme.of(context).copyWith(
                              dividerColor: Colors.transparent,
                            ),
                            child: Column(
                              children: [
                                ExpansionTile(
                                  initiallyExpanded: true,
                                  tilePadding: const EdgeInsets.symmetric(
                                    horizontal: 16,
                                  ),
                                  childrenPadding: const EdgeInsets.fromLTRB(
                                    16,
                                    0,
                                    16,
                                    16,
                                  ),
                                  title: const Text(
                                    'Product Details',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                      fontSize: 15,
                                      color: AppTheme.textDark,
                                    ),
                                  ),
                                  children: [
                                    Align(
                                      alignment: Alignment.centerLeft,
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text.rich(
                                            TextSpan(
                                              children: [
                                                const TextSpan(
                                                  text: 'Product Code: ',
                                                  style: TextStyle(
                                                    fontWeight: FontWeight.bold,
                                                    color: AppTheme.textDark,
                                                  ),
                                                ),
                                                TextSpan(
                                                  text: p.id,
                                                  style: const TextStyle(
                                                    color: AppTheme.muted,
                                                  ),
                                                ),
                                              ],
                                            ),
                                            style: const TextStyle(
                                              fontSize: 13,
                                            ),
                                          ),
                                          const SizedBox(height: 8),
                                          const Text(
                                            'Note: Product color may slightly vary due to lighting or monitor settings.',
                                            style: TextStyle(
                                              fontSize: 12.5,
                                              height: 1.45,
                                              color: AppTheme.muted,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                                const Divider(height: 1),
                                const ExpansionTile(
                                  initiallyExpanded: false,
                                  tilePadding: EdgeInsets.symmetric(
                                    horizontal: 16,
                                  ),
                                  childrenPadding: EdgeInsets.fromLTRB(
                                    16,
                                    0,
                                    16,
                                    16,
                                  ),
                                  title: Text(
                                    'Care Instructions',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                      fontSize: 15,
                                      color: AppTheme.textDark,
                                    ),
                                  ),
                                  children: [
                                    Align(
                                      alignment: Alignment.centerLeft,
                                      child: Text(
                                        'Dry clean only recommended for pure silk and zari weaves. Store wrapped in a soft muslin cloth away from direct sunlight.',
                                        style: TextStyle(
                                          fontSize: 13,
                                          height: 1.5,
                                          color: AppTheme.muted,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),

                        // You May Also Like
                        Builder(
                          builder: (context) {
                            final suggestions = widget.relatedProducts
                                .where((item) => item.id != p.id)
                                .take(8)
                                .toList();
                            if (suggestions.isEmpty) {
                              return const SizedBox.shrink();
                            }
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const SizedBox(height: 24),
                                const Text(
                                  'You May Also Like',
                                  style: TextStyle(
                                    fontFamily: 'Georgia',
                                    fontSize: 20,
                                    fontWeight: FontWeight.bold,
                                    color: AppTheme.textDark,
                                  ),
                                ),
                                const SizedBox(height: 12),
                                SizedBox(
                                  height: 265,
                                  child: ListView.separated(
                                    scrollDirection: Axis.horizontal,
                                    itemCount: suggestions.length,
                                    separatorBuilder: (_, _) =>
                                        const SizedBox(width: 12),
                                    itemBuilder: (_, idx) {
                                      final item = suggestions[idx];
                                      return SizedBox(
                                        width: 162,
                                        child: ProductCardWidget(
                                          product: item,
                                          storeProvider: widget.storeProvider,
                                          authProvider: widget.authProvider,
                                          onTap: () => Navigator.of(context).push(
                                            MaterialPageRoute<void>(
                                              builder: (_) =>
                                                  ProductDetailScreen(
                                                product: item,
                                                storeProvider:
                                                    widget.storeProvider,
                                                authProvider:
                                                    widget.authProvider,
                                                relatedProducts:
                                                    widget.relatedProducts,
                                              ),
                                            ),
                                          ),
                                        ),
                                      );
                                    },
                                  ),
                                ),
                              ],
                            );
                          },
                        ),

                        // Customer Reviews
                        const SizedBox(height: 24),
                        const Text(
                          'Customer Reviews',
                          style: TextStyle(
                            fontFamily: 'Georgia',
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                            color: AppTheme.textDark,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Row(
                          children: [
                            const Icon(
                              Icons.star,
                              size: 16,
                              color: AppTheme.secondary,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              '${p.rating.toStringAsFixed(1)} • ${_reviews.length} reviews',
                              style: const TextStyle(
                                fontSize: 13,
                                color: AppTheme.muted,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        OutlinedButton.icon(
                          onPressed: _openWriteReviewSheet,
                          icon: const Icon(
                            Icons.rate_review_outlined,
                            size: 16,
                          ),
                          label: const Text('Write a Review'),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 38),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 8,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            side: const BorderSide(color: AppTheme.border),
                          ),
                        ),
                        const SizedBox(height: 12),
                        ..._reviews.map(
                          (rev) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: AppTheme.surface,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: AppTheme.border),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        rev.author,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 14,
                                          color: AppTheme.textDark,
                                        ),
                                      ),
                                      Text(
                                        rev.date,
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          color: AppTheme.muted,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Row(
                                    children: List.generate(
                                      5,
                                      (i) => Icon(
                                        i < rev.rating
                                            ? Icons.star
                                            : Icons.star_border,
                                        size: 15,
                                        color: AppTheme.secondary,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    rev.comment,
                                    style: const TextStyle(
                                      fontSize: 13,
                                      height: 1.45,
                                      color: AppTheme.muted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
          floatingActionButton: FloatingActionButton(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => CartScreen(
                  storeProvider: widget.storeProvider,
                  authProvider: widget.authProvider,
                ),
              ),
            ),
            backgroundColor: AppTheme.primary,
            foregroundColor: Colors.white,
            elevation: 4,
            shape: const CircleBorder(),
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                const Icon(Icons.shopping_cart_outlined),
                if (widget.storeProvider.cartCount > 0)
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
                        widget.storeProvider.cartCount > 99
                            ? '99+'
                            : '${widget.storeProvider.cartCount}',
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
          ),
          // Sticky bottom bar: Add to cart + Buy now
          bottomNavigationBar: Container(
            padding: EdgeInsets.fromLTRB(
              16,
              12,
              16,
              12 + MediaQuery.of(context).padding.bottom,
            ),
            decoration: BoxDecoration(
              color: AppTheme.surface,
              border: const Border(top: BorderSide(color: AppTheme.border)),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.06),
                  blurRadius: 12,
                  offset: const Offset(0, -3),
                ),
              ],
            ),
            child: Row(
              children: [
                Expanded(
                  child: SizedBox(
                    height: 46,
                    child: OutlinedButton.icon(
                      onPressed: stock < 1 ? null : _handleAddToCart,
                      icon: const Icon(
                        Icons.shopping_cart_outlined,
                        size: 18,
                      ),
                      label: const Text(
                        'Add to cart',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppTheme.primary,
                        side: const BorderSide(color: AppTheme.border),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: SizedBox(
                    height: 46,
                    child: ElevatedButton(
                      onPressed: stock < 1 ? null : _handleBuyNow,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.secondary,
                        foregroundColor: AppTheme.textDark,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: const Text(
                        'Buy now',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _circleButton({
    required IconData icon,
    required VoidCallback onTap,
    Color iconColor = AppTheme.textDark,
  }) {
    return Material(
      color: Colors.white.withValues(alpha: 0.92),
      shape: const CircleBorder(),
      elevation: 2,
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: SizedBox(
          width: 38,
          height: 38,
          child: Icon(icon, size: 20, color: iconColor),
        ),
      ),
    );
  }

  Widget _trustItem({
    required IconData icon,
    required Color iconColor,
    required String label,
  }) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 17, color: iconColor),
        const SizedBox(height: 4),
        Text(
          label,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w500,
            color: AppTheme.textDark,
          ),
        ),
      ],
    );
  }
}

