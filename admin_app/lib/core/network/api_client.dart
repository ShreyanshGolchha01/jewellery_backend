import 'package:dio/dio.dart';

class ApiClient {
  ApiClient({required String baseUrl})
      : _dio = Dio(
          BaseOptions(
            baseUrl: baseUrl,
            connectTimeout: const Duration(seconds: 20),
            receiveTimeout: const Duration(seconds: 20),
            sendTimeout: const Duration(seconds: 20),
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
          ),
        );

  final Dio _dio;

  Future<Map<String, dynamic>> get(
    String path, {
    String? token,
    Map<String, dynamic>? queryParameters,
  }) async {
    try {
      final response = await _dio.get<Map<String, dynamic>>(
        path,
        queryParameters: queryParameters,
        options: _options(token),
      );
      return response.data ?? <String, dynamic>{};
    } on DioException catch (error) {
      throw _toMessage(error);
    }
  }

  Future<Map<String, dynamic>> post(
    String path, {
    String? token,
    Object? data,
    Map<String, dynamic>? queryParameters,
  }) async {
    try {
      final response = await _dio.post<Map<String, dynamic>>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: _options(token),
      );
      return response.data ?? <String, dynamic>{};
    } on DioException catch (error) {
      throw _toMessage(error);
    }
  }

  Future<Map<String, dynamic>> put(
    String path, {
    String? token,
    Object? data,
    Map<String, dynamic>? queryParameters,
  }) async {
    try {
      final response = await _dio.put<Map<String, dynamic>>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: _options(token),
      );
      return response.data ?? <String, dynamic>{};
    } on DioException catch (error) {
      throw _toMessage(error);
    }
  }

  Future<Map<String, dynamic>> patch(
    String path, {
    String? token,
    Object? data,
    Map<String, dynamic>? queryParameters,
  }) async {
    try {
      final response = await _dio.patch<Map<String, dynamic>>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: _options(token),
      );
      return response.data ?? <String, dynamic>{};
    } on DioException catch (error) {
      throw _toMessage(error);
    }
  }

  Future<Map<String, dynamic>> delete(
    String path, {
    String? token,
    Object? data,
    Map<String, dynamic>? queryParameters,
  }) async {
    try {
      final response = await _dio.delete<Map<String, dynamic>>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: _options(token),
      );
      return response.data ?? <String, dynamic>{};
    } on DioException catch (error) {
      throw _toMessage(error);
    }
  }

  Options _options(String? token) {
    if (token == null || token.isEmpty) {
      return Options();
    }

    return Options(
      headers: {
        'Authorization': 'Bearer $token',
      },
    );
  }

  String _toMessage(DioException error) {
    final data = error.response?.data;
    if (data is Map<String, dynamic> && data['message'] is String) {
      return data['message'] as String;
    }

    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.sendTimeout ||
        error.type == DioExceptionType.receiveTimeout) {
      return 'Request timeout. Please retry.';
    }

    return error.message ?? 'Unexpected network error';
  }
}
