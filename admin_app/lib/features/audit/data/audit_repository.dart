import '../../../core/network/api_client.dart';

class AuditRepository {
  AuditRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<(List<Map<String, dynamic>>, int)> fetchAuditLogs({
    required String token,
    required int page,
    required int pageSize,
    String? entityType,
    String? action,
  }) async {
    final response = await _apiClient.get(
      '/audit-logs',
      token: token,
      queryParameters: {
        'page': page,
        'pageSize': pageSize,
        if (entityType != null && entityType.trim().isNotEmpty) 'entityType': entityType.trim(),
        if (action != null && action.trim().isNotEmpty) 'action': action.trim(),
      },
    );

    final data = (response['data'] as List<dynamic>? ?? <dynamic>[])
        .map((item) => item as Map<String, dynamic>)
        .toList();
    final total = (response['meta'] as Map<String, dynamic>? ?? <String, dynamic>{})['total'] as num?;
    return (data, total?.toInt() ?? 0);
  }
}
