import 'package:flutter/foundation.dart';

import '../../../core/config/app_env.dart';
import '../../auth/presentation/auth_provider.dart';
import '../data/products_repository.dart';
import '../domain/product.dart';

class ProductsProvider extends ChangeNotifier {
  ProductsProvider(this._productsRepository, this._authProvider);

  final ProductsRepository _productsRepository;
  final AuthProvider _authProvider;

  final List<Product> _products = <Product>[];
  final List<Map<String, dynamic>> _categories = <Map<String, dynamic>>[];
  final List<Map<String, dynamic>> _metals = <Map<String, dynamic>>[];

  bool _isLoading = false;
  String? _error;
  int _page = 1;
  final int _pageSize = 20;
  int _total = 0;
  String _search = '';

  List<Product> get products => _products;
  List<Map<String, dynamic>> get categories => _categories;
  List<Map<String, dynamic>> get metals => _metals;
  bool get isLoading => _isLoading;
  String? get error => _error;
  int get page => _page;
  int get total => _total;
  int get pageSize => _pageSize;
  String get search => _search;

  Future<void> initialize() async {
    await Future.wait(<Future<void>>[
      loadLookups(),
      loadProducts(resetPage: true),
    ]);
  }

  Future<void> loadLookups() async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      return;
    }

    try {
      final data = await _productsRepository.fetchLookups(token: token);

      _categories
        ..clear()
        ..addAll((data['categories'] as List<dynamic>? ?? <dynamic>[]).cast<Map<String, dynamic>>());

      _metals
        ..clear()
        ..addAll((data['metals'] as List<dynamic>? ?? <dynamic>[]).cast<Map<String, dynamic>>());

      notifyListeners();
    } catch (_) {
      // Lookups are optional for rendering list.
    }
  }

  Future<void> loadProducts({bool resetPage = false}) async {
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
      final (items, totalCount) = await _productsRepository.fetchProducts(
        token: token,
        shopId: AppEnv.defaultShopId,
        page: _page,
        pageSize: _pageSize,
        search: _search,
      );

      _products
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
    await loadProducts(resetPage: true);
  }

  Future<void> nextPage() async {
    final canMove = _page * _pageSize < _total;
    if (!canMove) {
      return;
    }
    _page += 1;
    await loadProducts();
  }

  Future<void> previousPage() async {
    if (_page <= 1) {
      return;
    }
    _page -= 1;
    await loadProducts();
  }

  Future<void> saveProduct({int? productId, required Map<String, dynamic> payload}) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    if (productId == null) {
      await _productsRepository.createProduct(token: token, payload: payload);
    } else {
      await _productsRepository.updateProduct(token: token, productId: productId, payload: payload);
    }

    await loadProducts();
  }

  Future<void> deleteProduct(int productId) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _productsRepository.deleteProduct(token: token, productId: productId);
    await loadProducts();
  }

  Future<void> archiveProduct(int productId) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    await _productsRepository.archiveProduct(token: token, productId: productId);
    await loadProducts();
  }

  Future<void> toggleFeature(Product product) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    final nextValue = !product.isFeatured;
    await _productsRepository.updateFeature(
      token: token,
      productId: product.productId,
      isFeatured: nextValue,
      featuredRank: nextValue ? (product.featuredRank == 9999 ? 1 : product.featuredRank) : 9999,
    );

    await loadProducts();
  }

  Future<void> toggleStock(Product product) async {
    final token = _authProvider.accessToken;
    if (token == null || token.isEmpty) {
      throw 'Session expired. Please login again.';
    }

    final nextValue = !product.isInStock;
    await _productsRepository.updateStock(
      token: token,
      productId: product.productId,
      stockQty: nextValue ? (product.stockQty > 0 ? product.stockQty : 1) : 0,
      isInStock: nextValue,
    );

    await loadProducts();
  }
}
