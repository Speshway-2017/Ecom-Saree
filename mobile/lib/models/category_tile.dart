class CategoryTile {
  final String category;
  final String image;
  final int position;

  const CategoryTile({
    required this.category,
    required this.image,
    required this.position,
  });

  factory CategoryTile.fromJson(Map<String, dynamic> json) {
    return CategoryTile(
      category: (json['category'] ?? '').toString(),
      image: (json['image'] ?? '').toString(),
      position: (json['position'] is num)
          ? (json['position'] as num).toInt()
          : int.tryParse('${json['position']}') ?? 0,
    );
  }
}

