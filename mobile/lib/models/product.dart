class Product {
  final String id;
  final String name;
  final int price;
  final int? cutoffPrice;
  final int? discount;
  final String category;
  final String? subcategory;
  final String? description;
  final List<String> images;
  final int? stock;

  const Product({
    required this.id,
    required this.name,
    required this.price,
    this.cutoffPrice,
    this.discount,
    required this.category,
    this.subcategory,
    this.description,
    required this.images,
    this.stock,
  });

  String get primaryImage => images.isNotEmpty ? images.first : '';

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
      subcategory: json['subcategory']?.toString(),
      description: json['description']?.toString(),
      images: rawImages,
      stock: _parseInt(json['stock']),
    );
  }

  static int? _parseInt(dynamic value) {
    if (value == null) return null;
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value.toString());
  }
}
