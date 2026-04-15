import 'package:flutter/foundation.dart';

import '../../auth/presentation/auth_provider.dart';
import '../data/audit_repository.dart';

class AuditProvider extends ChangeNotifier {
  AuditProvider(this._auditRepository, this._authProvider);

  final AuditRepository _auditRepository;
  final AuthProvider _authProvider;

  final List<Map<String, dynamic>> _logs = <Map<String, dynamic>>[];
  bool _isLoading = false;
  String? _error;
  int _page = 1;
  final int _pageSize = 20;
  int _total = 0;
  String _entityType = '';
  String _action = '';

  List<Map<String, dynamic>> get logs => _logs;
  bool get isLoading => _isLoading;
  String? get error => _error;
  int get page => _page;
  int get total => _total;
  int get pageSize => _pageSize;
  String get entityType => _entityType;
  String get action => _action;

  Future<void> loadLogs({bool resetPage = false}) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      _error = 'Session expired. Please login again.';
      notifyListeners();
      return;
    }

    if (resetPage) {
      _page = 1;
    }

    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final (items, totalCount) = await _auditRepository.fetchAuditLogs(
        token: token,
        page: _page,
        pageSize: _pageSize,
        entityType: _entityType,
        action: _action,
      );
      _logs
        ..clear()
        ..addAll(items);
      _total = totalCount;
    } catch (error) {
      _error = error.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> applyFilter({required String entityType, required String action}) async {
    _entityType = entityType;
    _action = action;
    await loadLogs(resetPage: true);
  }

  Future<void> nextPage() async {
    if (_page * _pageSize >= _total) {
      return;
    }
    _page += 1;
    await loadLogs();
  }

  Future<void> previousPage() async {
    if (_page <= 1) {
      return;
    }
    _page -= 1;
    await loadLogs();
  }
}
