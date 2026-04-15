import 'package:flutter/foundation.dart';

import '../../auth/presentation/auth_provider.dart';
import '../data/rates_repository.dart';

class RatesProvider extends ChangeNotifier {
  RatesProvider(this._ratesRepository, this._authProvider);

  final RatesRepository _ratesRepository;
  final AuthProvider _authProvider;

  bool _isLoading = false;
  String? _error;
  List<Map<String, dynamic>> _rates = <Map<String, dynamic>>[];

  bool get isLoading => _isLoading;
  String? get error => _error;
  List<Map<String, dynamic>> get rates => _rates;

  Future<void> loadRates() async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      _error = 'Session expired. Please login again.';
      notifyListeners();
      return;
    }

    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final data = await _ratesRepository.fetchCurrentRates(token: token);
      _rates = (data['rates'] as List<dynamic>? ?? <dynamic>[]).cast<Map<String, dynamic>>();
    } catch (error) {
      _error = error.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> updateRates({
    required String rateType,
    required List<Map<String, dynamic>> updates,
    String? changeNote,
  }) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _ratesRepository.updateRates(
      token: token,
      rateType: rateType,
      updates: updates,
      changeNote: changeNote,
    );

    await loadRates();
  }
}
