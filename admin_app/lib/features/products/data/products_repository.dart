import '../../../core/network/api_client.dart';
import '../domain/product.dart';

class ProductsRepository {
  ProductsRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<Map<String, dynamic>> fetchLookups({required String token}) async {
    final response = await _apiClient.get('/lookups/bootstrap', token: token);
    return response['data'] as Map<String, dynamic>? ?? <String, dynamic>{};
  }

  Future<(List<Product>, int)> fetchProducts({
    required String token,
    required int shopId,
    required int page,
    required int pageSize,
    String? search,
  }) async {
    final response = await _apiClient.get(
      '/products',
      token: token,
      queryParameters: {
        'shopId': shopId,
        'page': page,
        'pageSize': pageSize,
        if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
        'locale': 'en',
        'sortBy': 'latest',
      },
    );

    final data = (response['data'] as List<dynamic>? ?? <dynamic>[])
        .map((item) => Product.fromJson(item as Map<String, dynamic>))
        .toList();
    final total = (response['meta'] as Map<String, dynamic>? ?? <String, dynamic>{})['total'] as num?;
    return (data, total?.toInt() ?? 0);
  }

  Future<void> createProduct({required String token, required Map<String, dynamic> payload}) async {
    await _apiClient.post('/products', token: token, data: payload);
  }

  Future<void> updateProduct({
    required String token,
    required int productId,
    required Map<String, dynamic> payload,
  }) async {
    await _apiClient.put('/products/$productId', token: token, data: payload);
  }

  Future<void> deleteProduct({required String token, required int productId}) async {
    await _apiClient.delete('/products/$productId', token: token);
  }

  Future<void> archiveProduct({required String token, required int productId}) async {
    await _apiClient.patch('/products/$productId/archive', token: token);
  }

  Future<void> updateFeature({
    required String token,
    required int productId,
    required bool isFeatured,
    required int featuredRank,
  }) async {
    await _apiClient.patch(
      '/products/$productId/feature',
      token: token,
      data: {
        'isFeatured': isFeatured,
        'featuredRank': featuredRank,
      },
    );
  }

  Future<void> updateStock({
    required String token,
    required int productId,
    required int stockQty,
    required bool isInStock,
  }) async {
    await _apiClient.patch(
      '/products/$productId/stock',
      token: token,
      data: {
        'stockQty': stockQty,
        'isInStock': isInStock,
      },
    );
  }
}
