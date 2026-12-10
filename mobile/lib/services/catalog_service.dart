import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../core/network/api_client.dart';
import '../models/category_tile.dart';
import '../models/product.dart';

class HeroSlide {
  final String image;
  final String title;
  final String subtitle;
  final String buttonLabel;

  const HeroSlide({
    required this.image,
    required this.title,
    required this.subtitle,
    this.buttonLabel = 'Shop Now',
  });
}

class HomeFeed {
  final List<String> banners;
  final List<HeroSlide> heroSlides;
  final List<CategoryTile> categoryTiles;
  final List<String> categories;
  final List<Product> bestsellers;
  final List<Product> featured;
  final List<Product> products;

  const HomeFeed({
    required this.banners,
    this.heroSlides = const [],
    required this.categoryTiles,
    this.categories = const [],
    required this.bestsellers,
    required this.featured,
    required this.products,
  });
}

class CatalogService {
  final ApiClient _api;

  CatalogService(this._api);

  static const _defaultTitles = [
    'Timeless Elegance',
    'Premium Craftsmanship',
    'Festive Heritage',
  ];
  static const _defaultSubtitles = [
    'Discover our exquisite collection of handcrafted silk sarees',
    'Intricate designs with traditional artistry',
    'Celebrate every occasion in timeless Indian weaves',
  ];

  Future<bool> checkHealth() async {
    try {
      final res = await _api.get('/api/health');
      return res is Map<String, dynamic> && res['ok'] == true;
    } catch (_) {
      return false;
    }
  }

  Future<HomeFeed> fetchHomeFeed() async {
    final results = await Future.wait<dynamic>([
      _safeGetList('/api/carousel'),
      _safeGetList('/api/banners'),
      _safeGetList('/api/category-tiles'),
      _safeGetList('/api/bestsellers'),
      _safeGetList('/api/featured'),
      _api.get('/api/products'),
      _safeGetMap('/api/settings'),
      _safeGetList('/api/categories'),
    ]);

    final carousel = (results[0] as List)
        .map((e) => e.toString())
        .where((e) => e.isNotEmpty)
        .toList();
    final rawBanners = (results[1] as List)
        .map((e) => e.toString())
        .where((e) => e.isNotEmpty)
        .toList();
    final banners = carousel.isNotEmpty ? carousel : rawBanners;

    final settings = results[6] as Map<String, dynamic>;
    final titles = (settings['heroTitles'] is List)
        ? (settings['heroTitles'] as List).map((e) => e?.toString().trim() ?? '').toList()
        : const <String>[];
    final subtitles = (settings['heroSubtitles'] is List)
        ? (settings['heroSubtitles'] as List).map((e) => e?.toString().trim() ?? '').toList()
        : const <String>[];
    final btnLabels = (settings['heroButtonLabels'] is List)
        ? (settings['heroButtonLabels'] as List).map((e) => e?.toString().trim() ?? '').toList()
        : const <String>[];

    final heroSlides = List<HeroSlide>.generate(banners.length, (i) {
      final t = (i < titles.length && titles[i].isNotEmpty)
          ? titles[i]
          : (i == 0 && (settings['heroTitle']?.toString().trim().isNotEmpty ?? false)
              ? settings['heroTitle'].toString().trim()
              : _defaultTitles[i % _defaultTitles.length]);
      final s = (i < subtitles.length && subtitles[i].isNotEmpty)
          ? subtitles[i]
          : (i == 0 && (settings['heroSubtitle']?.toString().trim().isNotEmpty ?? false)
              ? settings['heroSubtitle'].toString().trim()
              : _defaultSubtitles[i % _defaultSubtitles.length]);
      final b = (i < btnLabels.length && btnLabels[i].isNotEmpty)
          ? btnLabels[i]
          : (btnLabels.isNotEmpty && btnLabels.first.isNotEmpty
              ? btnLabels.first
              : (settings['heroButtonLabel']?.toString().trim().isNotEmpty ?? false
                  ? settings['heroButtonLabel'].toString().trim()
                  : 'Shop Now'));
      return HeroSlide(image: banners[i], title: t, subtitle: s, buttonLabel: b);
    });

    final tiles = (results[2] as List)
        .whereType<Map<String, dynamic>>()
        .map(CategoryTile.fromJson)
        .toList();

    final bestsellers = (results[3] as List)
        .whereType<Map<String, dynamic>>()
        .map(Product.fromJson)
        .toList();

    final featured = (results[4] as List)
        .whereType<Map<String, dynamic>>()
        .map(Product.fromJson)
        .toList();

    final rawProducts = results[5];
    final products = rawProducts is List
        ? rawProducts
            .whereType<Map<String, dynamic>>()
            .map(Product.fromJson)
            .toList()
        : <Product>[];

    if (rawProducts is List && rawProducts.isNotEmpty) {
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString(
          'cached_products_v1',
          jsonEncode(rawProducts.take(40).toList()),
        );
      } catch (_) {}
    }

    final categories = (results[7] as List)
        .map((e) => e is Map ? (e['name'] ?? '').toString() : e.toString())
        .where((e) => e.trim().isNotEmpty)
        .toList();

    return HomeFeed(
      banners: banners,
      heroSlides: heroSlides,
      categoryTiles: tiles,
      categories: categories,
      bestsellers: bestsellers,
      featured: featured,
      products: products,
    );
  }

  Future<List<Product>> loadCachedProducts() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('cached_products_v1');
      if (raw == null || raw.isEmpty) return const [];
      final decoded = jsonDecode(raw);
      if (decoded is List) {
        return decoded
            .whereType<Map<String, dynamic>>()
            .map(Product.fromJson)
            .toList();
      }
    } catch (_) {}
    return const [];
  }

  Future<List<dynamic>> _safeGetList(String path) async {
    try {
      final res = await _api.get(path);
      return res is List ? res : const [];
    } catch (_) {
      return const [];
    }
  }

  Future<Map<String, dynamic>> _safeGetMap(String path) async {
    try {
      final res = await _api.get(path);
      return res is Map<String, dynamic> ? res : const {};
    } catch (_) {
      return const {};
    }
  }
}

