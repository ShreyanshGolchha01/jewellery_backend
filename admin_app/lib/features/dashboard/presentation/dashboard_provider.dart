import 'package:flutter/foundation.dart';

import '../../../core/config/app_env.dart';
import '../../auth/presentation/auth_provider.dart';
import '../data/dashboard_repository.dart';

class DashboardProvider extends ChangeNotifier {
  DashboardProvider(this._dashboardRepository, this._authProvider);

  final DashboardRepository _dashboardRepository;
  final AuthProvider _authProvider;

  bool _isLoading = false;
  String? _error;
  Map<String, dynamic> _summary = <String, dynamic>{};

  bool get isLoading => _isLoading;
  String? get error => _error;
  Map<String, dynamic> get summary => _summary;

  Future<void> loadSummary() async {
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
      _summary = await _dashboardRepository.fetchSummary(
        shopId: AppEnv.defaultShopId,
        token: token,
      );
    } catch (error) {
      _error = error.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }
}
