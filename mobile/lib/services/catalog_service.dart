import '../core/network/api_client.dart';
import '../models/category_tile.dart';
import '../models/product.dart';

class HomeFeed {
  final List<String> banners;
  final List<CategoryTile> categoryTiles;
  final List<Product> bestsellers;
  final List<Product> featured;
  final List<Product> products;

  const HomeFeed({
    required this.banners,
    required this.categoryTiles,
    required this.bestsellers,
    required this.featured,
    required this.products,
  });
}

class CatalogService {
  final ApiClient _api;

  CatalogService(this._api);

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
      _safeGetList('/api/banners'),
      _safeGetList('/api/category-tiles'),
      _safeGetList('/api/bestsellers'),
      _safeGetList('/api/featured'),
      _api.get('/api/products'),
    ]);

    final banners = (results[0] as List)
        .map((e) => e.toString())
        .where((e) => e.isNotEmpty)
        .toList();

    final tiles = (results[1] as List)
        .whereType<Map<String, dynamic>>()
        .map(CategoryTile.fromJson)
        .toList();

    final bestsellers = (results[2] as List)
        .whereType<Map<String, dynamic>>()
        .map(Product.fromJson)
        .toList();

    final featured = (results[3] as List)
        .whereType<Map<String, dynamic>>()
        .map(Product.fromJson)
        .toList();

    final rawProducts = results[4];
    final products = rawProducts is List
        ? rawProducts
            .whereType<Map<String, dynamic>>()
            .map(Product.fromJson)
            .toList()
        : <Product>[];

    return HomeFeed(
      banners: banners,
      categoryTiles: tiles,
      bestsellers: bestsellers,
      featured: featured,
      products: products,
    );
  }

  Future<List<dynamic>> _safeGetList(String path) async {
    try {
      final res = await _api.get(path);
      return res is List ? res : const [];
    } catch (_) {
      return const [];
    }
  }
}

