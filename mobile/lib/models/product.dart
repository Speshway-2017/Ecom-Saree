class Product {
  final String id;
  final String name;
  final int price;
  final int? cutoffPrice;
  final int? discount;
  final String category;
  final String? parentCategory;
  final String? subcategory;
  final String? description;
  final List<String> images;
  final int? stock;
  final double rating;
  final int reviewCount;
  final String? fabric;
  final String? blouse;

  const Product({
    required this.id,
    required this.name,
    required this.price,
    this.cutoffPrice,
    this.discount,
    required this.category,
    this.parentCategory,
    this.subcategory,
    this.description,
    required this.images,
    this.stock,
    this.rating = 4.7,
    this.reviewCount = 3,
    this.fabric,
    this.blouse,
  });

  String get primaryImage => images.isNotEmpty ? images.first : '';

  int get effectiveDiscount {
    if (discount != null && discount! > 0) return discount!;
    if (cutoffPrice != null && cutoffPrice! > price && cutoffPrice! > 0) {
      return (((cutoffPrice! - price) / cutoffPrice!) * 100).round();
    }
    return 0;
  }

  factory Product.fromJson(Map<String, dynamic> json) {
    final rawImages = <String>[];
    if (json['images'] is List) {
      for (final item in json['images'] as List) {
        if (item != null && item.toString().isNotEmpty) {
          rawImages.add(item.toString());
        }
      }
    } else if (json['image'] != null && json['image'].toString().isNotEmpty) {
      rawImages.add(json['image'].toString());
    }

    return Product(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      name: (json['name'] ?? 'Saree').toString(),
      price: _parseInt(json['price']) ?? 0,
      cutoffPrice: _parseInt(
        json['originalPrice'] ?? json['cutoffPrice'] ?? json['cutoff'],
      ),
      discount: _parseInt(json['discount']),
      category: (json['category'] ?? '').toString(),
      parentCategory: json['parentCategory']?.toString(),
      subcategory: json['subcategory']?.toString(),
      description: json['description']?.toString(),
      images: rawImages,
      stock: _parseInt(json['stock']),
      rating: _parseDouble(json['rating']) ?? 4.7,
      reviewCount: _parseInt(json['reviewCount'] ?? json['reviewsCount']) ?? 3,
      fabric: json['fabric']?.toString(),
      blouse: json['blouse']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'price': price,
        if (cutoffPrice != null) 'originalPrice': cutoffPrice,
        if (discount != null) 'discount': discount,
        'category': category,
        if (subcategory != null) 'subcategory': subcategory,
        if (description != null) 'description': description,
        'images': images,
        if (stock != null) 'stock': stock,
        'rating': rating,
        'reviewCount': reviewCount,
      };

  static int? _parseInt(dynamic value) {
    if (value == null) return null;
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value.toString());
  }

  static double? _parseDouble(dynamic value) {
    if (value == null) return null;
    if (value is double) return value;
    if (value is num) return value.toDouble();
    return double.tryParse(value.toString());
  }
}
