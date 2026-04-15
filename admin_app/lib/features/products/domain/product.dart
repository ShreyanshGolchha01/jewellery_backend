class Product {
  Product({
    required this.productId,
    required this.code,
    required this.name,
    required this.description,
    required this.weight,
    required this.category,
    required this.metalType,
    required this.purity,
    required this.isFeatured,
    required this.featuredRank,
    required this.isInStock,
    required this.stockQty,
    required this.status,
    required this.imageUrl,
  });

  final int productId;
  final String code;
  final String name;
  final String description;
  final double weight;
  final String category;
  final String metalType;
  final String purity;
  final bool isFeatured;
  final int featuredRank;
  final bool isInStock;
  final int stockQty;
  final String status;
  final String? imageUrl;

  factory Product.fromJson(Map<String, dynamic> json) {
    return Product(
      productId: (json['productId'] as num?)?.toInt() ?? 0,
      code: json['code'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      weight: (json['weight'] as num?)?.toDouble() ?? 0,
      category: json['category'] as String? ?? '',
      metalType: json['metalType'] as String? ?? '',
      purity: json['purity'] as String? ?? '',
      isFeatured: json['isFeatured'] as bool? ?? false,
      featuredRank: (json['featuredRank'] as num?)?.toInt() ?? 9999,
      isInStock: json['isInStock'] as bool? ?? false,
      stockQty: (json['stockQty'] as num?)?.toInt() ?? 0,
      status: json['status'] as String? ?? '',
      imageUrl: json['imageUrl'] as String?,
    );
  }
}
