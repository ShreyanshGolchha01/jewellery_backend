import '../../../core/config/app_env.dart';
import '../../../core/network/api_client.dart';

class RatesRepository {
  RatesRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<Map<String, dynamic>> fetchCurrentRates({required String token}) async {
    final response = await _apiClient.get(
      '/rates/current',
      token: token,
      queryParameters: {
        'shopId': AppEnv.defaultShopId,
      },
    );

    return response['data'] as Map<String, dynamic>? ?? <String, dynamic>{};
  }

  Future<void> updateRates({
    required String token,
    required String rateType,
    required List<Map<String, dynamic>> updates,
    String? changeNote,
  }) async {
    await _apiClient.post(
      '/rates/update',
      token: token,
      data: {
        'shopId': AppEnv.defaultShopId,
        'rateType': rateType,
        'updates': updates,
        'changeNote': changeNote,
      },
    );
  }
}
