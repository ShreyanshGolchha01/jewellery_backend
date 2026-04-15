import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../data/auth_repository.dart';
import '../domain/auth_session.dart';

class AuthProvider extends ChangeNotifier {
  AuthProvider(this._authRepository);

  static const _storageKey = 'admin_session';

  final AuthRepository _authRepository;

  AuthSession? _session;
  bool _isLoading = false;
  bool _isInitialized = false;
  String? _error;

  AuthSession? get session => _session;
  bool get isLoading => _isLoading;
  bool get isInitialized => _isInitialized;
  String? get error => _error;
  bool get isLoggedIn => _session != null;
  String? get accessToken => _session?.accessToken;

  Future<void> initialize() async {
    final preferences = await SharedPreferences.getInstance();
    final rawSession = preferences.getString(_storageKey);

    if (rawSession != null && rawSession.isNotEmpty) {
      final decoded = jsonDecode(rawSession) as Map<String, dynamic>;
      _session = AuthSession.fromStorage(decoded);
    }

    _isInitialized = true;
    notifyListeners();
  }

  Future<bool> login({required String email, required String password}) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final session = await _authRepository.login(email: email, password: password);
      _session = session;

      final preferences = await SharedPreferences.getInstance();
      await preferences.setString(_storageKey, jsonEncode(session.toMap()));

      return true;
    } catch (error) {
      _error = error.toString();
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    _session = null;
    _error = null;

    final preferences = await SharedPreferences.getInstance();
    await preferences.remove(_storageKey);

    notifyListeners();
  }
}
