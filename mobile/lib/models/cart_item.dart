import 'product.dart';

class CartItem {
  final Product product;
  final int quantity;

  const CartItem({
    required this.product,
    required this.quantity,
  });

  int get lineTotal => product.price * quantity;

  CartItem copyWith({Product? product, int? quantity}) {
    return CartItem(
      product: product ?? this.product,
      quantity: quantity ?? this.quantity,
    );
  }

  factory CartItem.fromJson(Map<String, dynamic> json) {
    final prodMap = json['product'] is Map<String, dynamic>
        ? json['product'] as Map<String, dynamic>
        : json;
    final qty = json['quantity'] is int
        ? json['quantity'] as int
        : int.tryParse((json['quantity'] ?? '1').toString()) ?? 1;
    return CartItem(
      product: Product.fromJson(prodMap),
      quantity: qty < 1 ? 1 : qty,
    );
  }

  Map<String, dynamic> toApiJson() => {
        'productId': product.id,
        'quantity': quantity,
        'product': product.toJson(),
      };
}

