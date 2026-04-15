import 'package:flutter/foundation.dart';

import '../../../core/config/app_env.dart';
import '../../auth/presentation/auth_provider.dart';
import '../data/offers_repository.dart';

class OffersProvider extends ChangeNotifier {
  OffersProvider(this._offersRepository, this._authProvider);

  final OffersRepository _offersRepository;
  final AuthProvider _authProvider;

  final List<Map<String, dynamic>> _offers = <Map<String, dynamic>>[];
  bool _isLoading = false;
  String? _error;
  int _page = 1;
  final int _pageSize = 20;
  int _total = 0;
  String _search = '';

  List<Map<String, dynamic>> get offers => _offers;
  bool get isLoading => _isLoading;
  String? get error => _error;
  int get page => _page;
  int get pageSize => _pageSize;
  int get total => _total;

  Future<void> loadOffers({bool resetPage = false}) async {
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
      final (items, totalCount) = await _offersRepository.fetchOffers(
        token: token,
        page: _page,
        pageSize: _pageSize,
        search: _search,
      );
      _offers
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
    await loadOffers(resetPage: true);
  }

  Future<void> nextPage() async {
    if (_page * _pageSize >= _total) {
      return;
    }
    _page += 1;
    await loadOffers();
  }

  Future<void> previousPage() async {
    if (_page <= 1) {
      return;
    }
    _page -= 1;
    await loadOffers();
  }

  Future<void> saveOffer({int? offerId, required Map<String, dynamic> payload}) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    final enrichedPayload = <String, dynamic>{
      'shopId': AppEnv.defaultShopId,
      ...payload,
    };

    if (offerId == null) {
      await _offersRepository.createOffer(token: token, payload: enrichedPayload);
    } else {
      await _offersRepository.updateOffer(token: token, offerId: offerId, payload: enrichedPayload);
    }

    await loadOffers();
  }

  Future<void> deleteOffer(int offerId) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _offersRepository.deleteOffer(token: token, offerId: offerId);
    await loadOffers();
  }
}
