import '../../../core/network/api_client.dart';

class DashboardRepository {
  DashboardRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<Map<String, dynamic>> fetchSummary({required int shopId, required String token}) async {
    final response = await _apiClient.get(
      '/dashboard/summary',
      token: token,
      queryParameters: {
        'shopId': shopId,
      },
    );

    return response['data'] as Map<String, dynamic>? ?? <String, dynamic>{};
  }
}
