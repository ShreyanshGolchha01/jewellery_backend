import 'package:flutter/foundation.dart';

import '../../auth/presentation/auth_provider.dart';
import '../data/shops_repository.dart';

class ShopsProvider extends ChangeNotifier {
  ShopsProvider(this._shopsRepository, this._authProvider);

  final ShopsRepository _shopsRepository;
  final AuthProvider _authProvider;

  bool _isLoading = false;
  String? _error;

  Map<String, dynamic> _profile = <String, dynamic>{};
  List<Map<String, dynamic>> _businessHours = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> _overrides = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> _bankAccounts = <Map<String, dynamic>>[];

  bool get isLoading => _isLoading;
  String? get error => _error;
  Map<String, dynamic> get profile => _profile;
  List<Map<String, dynamic>> get businessHours => _businessHours;
  List<Map<String, dynamic>> get overrides => _overrides;
  List<Map<String, dynamic>> get bankAccounts => _bankAccounts;

  String? get _token => _authProvider.accessToken;

  Future<void> loadProfile() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      _error = 'Session expired. Please login again.';
      notifyListeners();
      return;
    }

    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _profile = await _shopsRepository.fetchProfile(token: token);
    } catch (error) {
      _error = error.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> updateProfile(Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _shopsRepository.updateProfile(token: token, payload: payload);
    await loadProfile();
  }

  Future<void> loadBusinessHours() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      _error = 'Session expired. Please login again.';
      notifyListeners();
      return;
    }

    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _businessHours = await _shopsRepository.fetchBusinessHours(token: token);
    } catch (error) {
      _error = error.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> updateBusinessHours(List<Map<String, dynamic>> hours) async {
    final token = _token;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _shopsRepository.updateBusinessHours(token: token, hours: hours);
    await loadBusinessHours();
  }

  Future<void> loadOverrides() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      _error = 'Session expired. Please login again.';
      notifyListeners();
      return;
    }

    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _overrides = await _shopsRepository.fetchStatusOverrides(token: token);
    } catch (error) {
      _error = error.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> setOverride(Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _shopsRepository.setStatusOverride(token: token, payload: payload);
    await loadOverrides();
  }

  Future<void> loadBankAccounts() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      _error = 'Session expired. Please login again.';
      notifyListeners();
      return;
    }

    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _bankAccounts = await _shopsRepository.fetchBankAccounts(token: token);
    } catch (error) {
      _error = error.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> saveBankAccount({int? bankId, required Map<String, dynamic> payload}) async {
    final token = _token;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    if (bankId == null) {
      await _shopsRepository.createBankAccount(token: token, payload: payload);
    } else {
      await _shopsRepository.updateBankAccount(token: token, bankId: bankId, payload: payload);
    }

    await loadBankAccounts();
  }

  Future<void> deleteBankAccount(int bankId) async {
    final token = _token;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _shopsRepository.deleteBankAccount(token: token, bankId: bankId);
    await loadBankAccounts();
  }
}
