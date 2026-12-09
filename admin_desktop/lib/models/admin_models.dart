import 'package:cloud_firestore/cloud_firestore.dart';

DateTime _parseDate(dynamic value) {
  if (value is Timestamp) return value.toDate();
  if (value is int) return DateTime.fromMillisecondsSinceEpoch(value);
  if (value is String) return DateTime.tryParse(value) ?? DateTime.now();
  return DateTime.now();
}

class AdminProduct {
  final String id;
  final String name;
  final String description;
  final String category;
  final String color;
  final String fabric;
  final double price;
  final double discountPercent;
  final int stock;
  final bool enabled;
  final List<String> images;
  final DateTime createdAt;

  const AdminProduct({
    required this.id,
    required this.name,
    required this.description,
    required this.category,
    required this.color,
    required this.fabric,
    required this.price,
    required this.discountPercent,
    required this.stock,
    required this.enabled,
    required this.images,
    required this.createdAt,
  });

  double get finalPrice => price * (1 - (discountPercent.clamp(0, 90) / 100));

  factory AdminProduct.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return AdminProduct(
      id: doc.id,
      name: (d['name'] ?? '').toString(),
      description: (d['description'] ?? '').toString(),
      category: (d['category'] ?? 'Silk Sarees').toString(),
      color: (d['color'] ?? '').toString(),
      fabric: (d['fabric'] ?? 'Pure Silk').toString(),
      price: (d['price'] is num) ? (d['price'] as num).toDouble() : 0,
      discountPercent: (d['discountPercent'] is num)
          ? (d['discountPercent'] as num).toDouble()
          : 0,
      stock: (d['stock'] is num) ? (d['stock'] as num).toInt() : 0,
      enabled: d['enabled'] != false,
      images: (d['images'] is List)
          ? (d['images'] as List).map((e) => e.toString()).toList()
          : const [],
      createdAt: _parseDate(d['createdAt']),
    );
  }

  Map<String, dynamic> toMap() => {
        'name': name,
        'description': description,
        'category': category,
        'color': color,
        'fabric': fabric,
        'price': price,
        'discountPercent': discountPercent,
        'stock': stock,
        'enabled': enabled,
        'images': images,
        'createdAt': Timestamp.fromDate(createdAt),
      };
}

class AdminOrderItem {
  final String productId;
  final String name;
  final int quantity;
  final double price;

  const AdminOrderItem({
    required this.productId,
    required this.name,
    required this.quantity,
    required this.price,
  });

  factory AdminOrderItem.fromMap(Map<String, dynamic> m) {
    return AdminOrderItem(
      productId: (m['productId'] ?? '').toString(),
      name: (m['name'] ?? 'Saree').toString(),
      quantity: (m['quantity'] is num) ? (m['quantity'] as num).toInt() : 1,
      price: (m['price'] is num) ? (m['price'] as num).toDouble() : 0,
    );
  }
}

class AdminOrder {
  final String id;
  final String customerName;
  final String customerEmail;
  final String customerPhone;
  final String shippingAddress;
  final String status; // pending, confirmed, shipped, delivered, cancelled
  final double totalAmount;
  final List<AdminOrderItem> items;
  final DateTime createdAt;

  const AdminOrder({
    required this.id,
    required this.customerName,
    required this.customerEmail,
    required this.customerPhone,
    required this.shippingAddress,
    required this.status,
    required this.totalAmount,
    required this.items,
    required this.createdAt,
  });

  factory AdminOrder.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    final rawItems = d['items'] is List ? (d['items'] as List) : const [];
    return AdminOrder(
      id: doc.id,
      customerName: (d['customerName'] ?? d['name'] ?? 'Customer').toString(),
      customerEmail: (d['customerEmail'] ?? d['user'] ?? '').toString(),
      customerPhone: (d['customerPhone'] ?? d['phone'] ?? '').toString(),
      shippingAddress: (d['shippingAddress'] ?? '').toString(),
      status: (d['status'] ?? 'pending').toString().toLowerCase(),
      totalAmount: (d['totalAmount'] is num)
          ? (d['totalAmount'] as num).toDouble()
          : ((d['total'] is num) ? (d['total'] as num).toDouble() : 0),
      items: rawItems
          .whereType<Map<String, dynamic>>()
          .map(AdminOrderItem.fromMap)
          .toList(),
      createdAt: _parseDate(d['createdAt']),
    );
  }
}

class AdminCustomer {
  final String id;
  final String name;
  final String email;
  final String phone;
  final String role;
  final DateTime createdAt;

  const AdminCustomer({
    required this.id,
    required this.name,
    required this.email,
    required this.phone,
    required this.role,
    required this.createdAt,
  });

  factory AdminCustomer.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return AdminCustomer(
      id: doc.id,
      name: (d['name'] ?? 'Customer').toString(),
      email: (d['email'] ?? '').toString(),
      phone: (d['phone'] ?? '').toString(),
      role: (d['role'] ?? 'customer').toString(),
      createdAt: _parseDate(d['createdAt']),
    );
  }
}

class AdminOffer {
  final String id;
  final String code;
  final String title;
  final double discountPercent;
  final bool active;

  const AdminOffer({
    required this.id,
    required this.code,
    required this.title,
    required this.discountPercent,
    required this.active,
  });

  factory AdminOffer.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return AdminOffer(
      id: doc.id,
      code: (d['code'] ?? '').toString(),
      title: (d['title'] ?? '').toString(),
      discountPercent: (d['discountPercent'] is num)
          ? (d['discountPercent'] as num).toDouble()
          : 0,
      active: d['active'] != false,
    );
  }
}

class AdminBanner {
  final String id;
  final String title;
  final String imageUrl;
  final String category;
  final bool active;

  const AdminBanner({
    required this.id,
    required this.title,
    required this.imageUrl,
    required this.category,
    required this.active,
  });

  factory AdminBanner.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return AdminBanner(
      id: doc.id,
      title: (d['title'] ?? '').toString(),
      imageUrl: (d['imageUrl'] ?? '').toString(),
      category: (d['category'] ?? '').toString(),
      active: d['active'] != false,
    );
  }
}

