import '../../../core/config/app_env.dart';
import '../../../core/network/api_client.dart';

class OffersRepository {
  OffersRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<(List<Map<String, dynamic>>, int)> fetchOffers({
    required String token,
    required int page,
    required int pageSize,
    String? search,
  }) async {
    final response = await _apiClient.get(
      '/offers',
      token: token,
      queryParameters: {
        'shopId': AppEnv.defaultShopId,
        'page': page,
        'pageSize': pageSize,
        'locale': 'en',
        if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
      },
    );

    final data = (response['data'] as List<dynamic>? ?? <dynamic>[])
        .map((item) => item as Map<String, dynamic>)
        .toList();
    final total = (response['meta'] as Map<String, dynamic>? ?? <String, dynamic>{})['total'] as num?;
    return (data, total?.toInt() ?? 0);
  }

  Future<void> createOffer({required String token, required Map<String, dynamic> payload}) async {
    await _apiClient.post('/offers', token: token, data: payload);
  }

  Future<void> updateOffer({
    required String token,
    required int offerId,
    required Map<String, dynamic> payload,
  }) async {
    await _apiClient.put('/offers/$offerId', token: token, data: payload);
  }

  Future<void> deleteOffer({required String token, required int offerId}) async {
    await _apiClient.delete('/offers/$offerId', token: token);
  }
}
