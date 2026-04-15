import 'package:flutter/foundation.dart';

import '../../../core/config/app_env.dart';
import '../../auth/presentation/auth_provider.dart';
import '../data/notifications_repository.dart';

class NotificationsProvider extends ChangeNotifier {
  NotificationsProvider(this._notificationsRepository, this._authProvider);

  final NotificationsRepository _notificationsRepository;
  final AuthProvider _authProvider;

  final List<Map<String, dynamic>> _notifications = <Map<String, dynamic>>[];
  bool _isLoading = false;
  String? _error;
  int _page = 1;
  final int _pageSize = 20;
  int _total = 0;
  String _search = '';

  List<Map<String, dynamic>> get notifications => _notifications;
  bool get isLoading => _isLoading;
  String? get error => _error;
  int get page => _page;
  int get pageSize => _pageSize;
  int get total => _total;

  Future<void> loadNotifications({bool resetPage = false}) async {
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
      final (items, totalCount) = await _notificationsRepository.fetchNotifications(
        token: token,
        page: _page,
        pageSize: _pageSize,
        search: _search,
      );
      _notifications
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

  Future<void> setSearch(String value) async {
    _search = value;
    await loadNotifications(resetPage: true);
  }

  Future<void> nextPage() async {
    if (_page * _pageSize >= _total) {
      return;
    }
    _page += 1;
    await loadNotifications();
  }

  Future<void> previousPage() async {
    if (_page <= 1) {
      return;
    }
    _page -= 1;
    await loadNotifications();
  }

  Future<void> saveNotification({int? notificationId, required Map<String, dynamic> payload}) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    final enrichedPayload = <String, dynamic>{
      'shopId': AppEnv.defaultShopId,
      ...payload,
    };

    if (notificationId == null) {
      await _notificationsRepository.createNotification(token: token, payload: enrichedPayload);
    } else {
      await _notificationsRepository.updateNotification(
        token: token,
        notificationId: notificationId,
        payload: enrichedPayload,
      );
    }

    await loadNotifications();
  }

  Future<void> deleteNotification(int notificationId) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _notificationsRepository.deleteNotification(token: token, notificationId: notificationId);
    await loadNotifications();
  }
}
