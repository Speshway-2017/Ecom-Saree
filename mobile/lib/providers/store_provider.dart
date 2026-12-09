import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/cart_item.dart';
import '../models/order.dart';
import '../models/product.dart';
import '../services/analytics_service.dart';
import '../services/notification_service.dart';
import '../services/store_service.dart';
import 'auth_provider.dart';

class StoreProvider extends ChangeNotifier {
  static const _cartKey = 'cart_items';
  static const _wishlistKey = 'wishlist_ids';
  static const _wishlistProductsKey = 'wishlist_products';
  static const _addressKey = 'saved_shipping_address';

  final StoreService storeService;
  final AuthProvider authProvider;

  List<CartItem> _cartItems = [];
  Set<String> _wishlistIds = {};
  List<Product> _wishlistProducts = [];
  List<OrderModel> _orders = [];
  ShippingAddress _savedAddress = const ShippingAddress();
  bool _loadingOrders = false;

  StoreProvider({
    required this.storeService,
    required this.authProvider,
  });

  StoreService get _storeService => storeService;
  AuthProvider get _authProvider => authProvider;

  List<CartItem> get cartItems => List.unmodifiable(_cartItems);
  int get cartCount => _cartItems.fold<int>(0, (sum, i) => sum + i.quantity);
  int get cartSubtotal =>
      _cartItems.fold<int>(0, (sum, i) => sum + i.lineTotal);

  Set<String> get wishlistIds => Set.unmodifiable(_wishlistIds);
  List<Product> get wishlistProducts => List.unmodifiable(_wishlistProducts);
  int get wishlistCount => _wishlistIds.length;

  List<OrderModel> get orders => List.unmodifiable(_orders);
  bool get loadingOrders => _loadingOrders;
  ShippingAddress get savedAddress => _savedAddress;

  bool isInCart(String productId) =>
      _cartItems.any((item) => item.product.id == productId);

  bool isWishlisted(String productId) => _wishlistIds.contains(productId);

  Future<void> init() async {
    NotificationService.instance.onOrderUpdate = () => refreshOrders();
    await _loadLocalState();
    final token = _authProvider.token;
    if (token != null && token.isNotEmpty) {
      await syncWithServer();
    }
  }

  Future<void> syncWithServer() async {
    final token = _authProvider.token;
    if (token == null || token.isEmpty) return;
    try {
      final serverCart = await _storeService.fetchCart(token);
      if (serverCart.isNotEmpty) {
        _cartItems = serverCart;
        await _persistCart();
      }
    } catch (_) {
      // Keep local cart if server sync fails
    }

    try {
      final serverProducts = await _storeService.fetchWishlistProducts(token);
      _wishlistProducts = serverProducts;
      _wishlistIds = serverProducts.map((p) => p.id).toSet();
      await _persistWishlist();
    } catch (_) {
      // Keep local wishlist
    }

    await refreshOrders();
    notifyListeners();
  }

  Future<void> refreshOrders() async {
    await Future<void>.delayed(Duration.zero);
    final token = _authProvider.token;
    if (token == null || token.isEmpty) {
      if (_orders.isNotEmpty) {
        _orders = [];
        notifyListeners();
      }
      return;
    }
    final previousStatuses = {
      for (final o in _orders) o.id: o.status.toLowerCase(),
    };
    _loadingOrders = true;
    notifyListeners();
    try {
      final fetched = await _storeService.fetchOrders(token);
      if (previousStatuses.isNotEmpty) {
        for (final order in fetched) {
          final prev = previousStatuses[order.id];
          if (prev != null && prev != order.status.toLowerCase()) {
            await NotificationService.instance.notifyOrderStatusChanged(
              order.id,
              order.status,
            );
          }
        }
      }
      _orders = fetched;
      if (!_savedAddress.isComplete && _orders.isNotEmpty) {
        for (final order in _orders) {
          final latestAddr = order.shippingAddress;
          if (latestAddr != null && latestAddr.isComplete) {
            _savedAddress = latestAddr;
            await _persistAddress();
            break;
          }
        }
      }
    } catch (_) {
      // Leave existing orders as-is
    } finally {
      _loadingOrders = false;
      notifyListeners();
    }
  }

  Future<void> addToCart(Product product, {int quantity = 1}) async {
    final idx = _cartItems.indexWhere((i) => i.product.id == product.id);
    if (idx >= 0) {
      _cartItems[idx] = _cartItems[idx].copyWith(
        quantity: _cartItems[idx].quantity + quantity,
      );
    } else {
      _cartItems = [..._cartItems, CartItem(product: product, quantity: quantity)];
    }
    notifyListeners();
    await _persistAndSyncCart();
  }

  Future<void> updateCartQuantity(String productId, int quantity) async {
    if (quantity <= 0) {
      await removeFromCart(productId);
      return;
    }
    _cartItems = _cartItems
        .map((i) => i.product.id == productId ? i.copyWith(quantity: quantity) : i)
        .toList();
    notifyListeners();
    await _persistAndSyncCart();
  }

  Future<void> removeFromCart(String productId) async {
    _cartItems = _cartItems.where((i) => i.product.id != productId).toList();
    notifyListeners();
    await _persistAndSyncCart();
  }

  Future<void> clearCart() async {
    _cartItems = [];
    notifyListeners();
    await _persistCart();
    final token = _authProvider.token;
    if (token != null && token.isNotEmpty) {
      try {
        await _storeService.clearServerCart(token);
      } catch (_) {}
    }
  }

  Future<void> toggleWishlist(Product product) async {
    final wasWishlisted = _wishlistIds.contains(product.id);
    if (wasWishlisted) {
      _wishlistIds = {..._wishlistIds}..remove(product.id);
      _wishlistProducts =
          _wishlistProducts.where((p) => p.id != product.id).toList();
    } else {
      _wishlistIds = {..._wishlistIds, product.id};
      _wishlistProducts = [
        product,
        ..._wishlistProducts.where((p) => p.id != product.id),
      ];
    }
    notifyListeners();
    await _persistWishlist();

    final token = _authProvider.token;
    if (token != null && token.isNotEmpty) {
      try {
        if (wasWishlisted) {
          await _storeService.removeFromWishlist(token, product.id);
        } else {
          await _storeService.addToWishlist(token, product);
        }
      } catch (_) {}
    }
  }

  Future<void> saveAddress(ShippingAddress address) async {
    _savedAddress = address;
    notifyListeners();
    await _persistAddress();
  }

  Future<OrderModel> placeOrder({
    required ShippingAddress shippingAddress,
    required String paymentMethod,
    List<CartItem>? overrideItems,
  }) async {
    final token = _authProvider.token;
    if (token == null || token.isEmpty) {
      throw Exception('Please login to place your order.');
    }
    final itemsToOrder = overrideItems ?? _cartItems;
    final order = await _storeService.placeOrder(
      token: token,
      items: itemsToOrder,
      shippingAddress: shippingAddress,
      paymentMethod: paymentMethod,
    );
    await saveAddress(shippingAddress);
    if (overrideItems == null) {
      await clearCart();
    }
    await refreshOrders();
    await NotificationService.instance.notifyOrderPlaced(
      order.id,
      order.total,
    );
    await AnalyticsService.instance.logPurchase(
      orderId: order.id,
      total: order.total.toDouble(),
    );
    return order;
  }

  Future<void> _loadLocalState() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final rawCart = prefs.getString(_cartKey);
      if (rawCart != null && rawCart.isNotEmpty) {
        final decoded = jsonDecode(rawCart);
        if (decoded is List) {
          _cartItems = decoded
              .whereType<Map<String, dynamic>>()
              .map(CartItem.fromJson)
              .toList();
        }
      }
      final rawWish = prefs.getStringList(_wishlistKey);
      if (rawWish != null) {
        _wishlistIds = rawWish.toSet();
      }
      final rawWishProducts = prefs.getString(_wishlistProductsKey);
      if (rawWishProducts != null && rawWishProducts.isNotEmpty) {
        final decoded = jsonDecode(rawWishProducts);
        if (decoded is List) {
          _wishlistProducts = decoded
              .whereType<Map<String, dynamic>>()
              .map(Product.fromJson)
              .toList();
        }
      }
      final rawAddr = prefs.getString(_addressKey);
      if (rawAddr != null && rawAddr.isNotEmpty) {
        final decoded = jsonDecode(rawAddr);
        if (decoded is Map<String, dynamic>) {
          _savedAddress = ShippingAddress.fromJson(decoded);
        }
      }
    } catch (_) {}
    notifyListeners();
  }

  Future<void> _persistAndSyncCart() async {
    await _persistCart();
    final token = _authProvider.token;
    if (token != null && token.isNotEmpty) {
      try {
        await _storeService.syncCart(token, _cartItems);
      } catch (_) {}
    }
  }

  Future<void> _persistCart() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
        _cartKey,
        jsonEncode(_cartItems.map((i) => i.toApiJson()).toList()),
      );
    } catch (_) {}
  }

  Future<void> _persistWishlist() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList(_wishlistKey, _wishlistIds.toList());
      await prefs.setString(
        _wishlistProductsKey,
        jsonEncode(_wishlistProducts.map((p) => p.toJson()).toList()),
      );
    } catch (_) {}
  }

  Future<void> _persistAddress() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_addressKey, jsonEncode(_savedAddress.toJson()));
    } catch (_) {}
  }
}
