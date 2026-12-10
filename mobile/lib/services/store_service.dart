import '../core/network/api_client.dart';
import '../models/cart_item.dart';
import '../models/order.dart';
import '../models/product.dart';

class StoreService {
  final ApiClient _api;

  StoreService(this._api);

  Future<List<CartItem>> fetchCart(String token) async {
    final res = await _api.get('/api/cart', token: token);
    if (res is! List) return const [];
    return res
        .whereType<Map<String, dynamic>>()
        .map(CartItem.fromJson)
        .toList();
  }

  Future<void> syncCart(String token, List<CartItem> items) async {
    await _api.put(
      '/api/cart',
      token: token,
      body: {'items': items.map((i) => i.toApiJson()).toList()},
    );
  }

  Future<void> clearServerCart(String token) async {
    await _api.delete('/api/cart', token: token);
  }

  Future<List<Product>> fetchWishlistProducts(String token) async {
    final res = await _api.get('/api/wishlist', token: token);
    if (res is! List) return const [];
    return res
        .whereType<Map<String, dynamic>>()
        .map(Product.fromJson)
        .where((p) => p.id.isNotEmpty)
        .toList();
  }

  Future<List<String>> fetchWishlistIds(String token) async {
    final res = await _api.get('/api/wishlist', token: token);
    if (res is! List) return const [];
    return res
        .map((e) {
          if (e is Map) {
            return (e['productId'] ?? e['id'] ?? e['_id'] ?? '').toString();
          }
          return e.toString();
        })
        .where((id) => id.isNotEmpty)
        .toList();
  }

  Future<void> addToWishlist(String token, Product product) async {
    await _api.post(
      '/api/wishlist',
      token: token,
      body: {'productId': product.id, 'product': product.toJson()},
    );
  }

  Future<void> removeFromWishlist(String token, String productId) async {
    await _api.delete('/api/wishlist/$productId', token: token);
  }

  Future<List<OrderModel>> fetchOrders(String token) async {
    final res = await _api.get('/api/orders', token: token);
    if (res is! List) return const [];
    return res
        .whereType<Map<String, dynamic>>()
        .map(OrderModel.fromJson)
        .toList();
  }

  Future<OrderModel> placeOrder({
    required String token,
    required List<CartItem> items,
    required ShippingAddress shippingAddress,
    required String paymentMethod,
  }) async {
    final total = items.fold<int>(0, (sum, item) => sum + item.lineTotal);
    await _api.post(
      '/api/checkout',
      token: token,
      body: {
        ...shippingAddress.toJson(),
        'payment': paymentMethod,
        'paymentMethod': paymentMethod,
        'paymentStatus': paymentMethod == 'cod' ? 'pending' : 'paid',
        'total': total,
      },
    );
    final res = await _api.post(
      '/api/orders',
      token: token,
      body: {
        'items': items
            .map((i) => {
                  'productId': i.product.id,
                  'name': i.product.name,
                  'price': i.product.price,
                  'quantity': i.quantity,
                  'image': i.product.primaryImage,
                })
            .toList(),
        'shipping': shippingAddress.toJson(),
        'shippingAddress': shippingAddress.toJson(),
        'paymentMethod': paymentMethod,
        'total': total,
      },
    );
    if (res is Map<String, dynamic>) {
      return OrderModel.fromJson(res);
    }
    throw const ApiException('Unexpected order response from server.');
  }
}

