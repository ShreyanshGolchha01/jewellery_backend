import '../../../core/config/app_env.dart';
import '../../../core/network/api_client.dart';

class NotificationsRepository {
  NotificationsRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<(List<Map<String, dynamic>>, int)> fetchNotifications({
    required String token,
    required int page,
    required int pageSize,
    String? search,
  }) async {
    final response = await _apiClient.get(
      '/notifications',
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

  Future<void> createNotification({required String token, required Map<String, dynamic> payload}) async {
    await _apiClient.post('/notifications', token: token, data: payload);
  }

  Future<void> updateNotification({
    required String token,
    required int notificationId,
    required Map<String, dynamic> payload,
  }) async {
    await _apiClient.put('/notifications/$notificationId', token: token, data: payload);
  }

  Future<void> deleteNotification({required String token, required int notificationId}) async {
    await _apiClient.delete('/notifications/$notificationId', token: token);
  }
}
