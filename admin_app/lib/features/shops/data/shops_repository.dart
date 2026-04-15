import '../../../core/config/app_env.dart';
import '../../../core/network/api_client.dart';

class ShopsRepository {
  ShopsRepository(this._apiClient);

  final ApiClient _apiClient;

  int get _shopId => AppEnv.defaultShopId;

  Future<Map<String, dynamic>> fetchProfile({required String token}) async {
    final response = await _apiClient.get('/shops/$_shopId/profile', token: token);
    return response['data'] as Map<String, dynamic>? ?? <String, dynamic>{};
  }

  Future<void> updateProfile({required String token, required Map<String, dynamic> payload}) async {
    await _apiClient.put('/shops/$_shopId/profile', token: token, data: payload);
  }

  Future<List<Map<String, dynamic>>> fetchBusinessHours({required String token}) async {
    final response = await _apiClient.get('/shops/$_shopId/business-hours', token: token);
    return (response['data'] as List<dynamic>? ?? <dynamic>[]).cast<Map<String, dynamic>>();
  }

  Future<void> updateBusinessHours({required String token, required List<Map<String, dynamic>> hours}) async {
    await _apiClient.put(
      '/shops/$_shopId/business-hours',
      token: token,
      data: {'hours': hours},
    );
  }

  Future<List<Map<String, dynamic>>> fetchStatusOverrides({required String token}) async {
    final response = await _apiClient.get('/shops/$_shopId/status-override', token: token);
    return (response['data'] as List<dynamic>? ?? <dynamic>[]).cast<Map<String, dynamic>>();
  }

  Future<void> setStatusOverride({required String token, required Map<String, dynamic> payload}) async {
    await _apiClient.put('/shops/$_shopId/status-override/current', token: token, data: payload);
  }

  Future<List<Map<String, dynamic>>> fetchBankAccounts({required String token}) async {
    final response = await _apiClient.get('/shops/$_shopId/bank-accounts', token: token);
    return (response['data'] as List<dynamic>? ?? <dynamic>[]).cast<Map<String, dynamic>>();
  }

  Future<void> createBankAccount({required String token, required Map<String, dynamic> payload}) async {
    await _apiClient.post('/shops/$_shopId/bank-accounts', token: token, data: payload);
  }

  Future<void> updateBankAccount({
    required String token,
    required int bankId,
    required Map<String, dynamic> payload,
  }) async {
    await _apiClient.put('/shops/$_shopId/bank-accounts/$bankId', token: token, data: payload);
  }

  Future<void> deleteBankAccount({required String token, required int bankId}) async {
    await _apiClient.delete('/shops/$_shopId/bank-accounts/$bankId', token: token);
  }
}
