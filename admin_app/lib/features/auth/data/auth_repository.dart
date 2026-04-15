import '../../../core/network/api_client.dart';
import '../domain/auth_session.dart';

class AuthRepository {
  AuthRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<AuthSession> login({required String email, required String password}) async {
    final response = await _apiClient.post(
      '/auth/login',
      data: {
        'email': email,
        'password': password,
      },
    );

    final data = response['data'] as Map<String, dynamic>? ?? <String, dynamic>{};
    return AuthSession.fromApi(data);
  }
}
