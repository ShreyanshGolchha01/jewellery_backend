import 'package:flutter/material.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:provider/provider.dart';

import 'core/config/app_env.dart';
import 'core/navigation/app_router.dart';
import 'core/network/api_client.dart';
import 'core/theme/app_theme.dart';
import 'features/audit/data/audit_repository.dart';
import 'features/audit/presentation/audit_provider.dart';
import 'features/auth/data/auth_repository.dart';
import 'features/auth/presentation/auth_provider.dart';
import 'features/dashboard/data/dashboard_repository.dart';
import 'features/dashboard/presentation/dashboard_provider.dart';
import 'features/notifications/data/notifications_repository.dart';
import 'features/notifications/presentation/notifications_provider.dart';
import 'features/offers/data/offers_repository.dart';
import 'features/offers/presentation/offers_provider.dart';
import 'features/products/data/products_repository.dart';
import 'features/products/presentation/products_provider.dart';
import 'features/rates/data/rates_repository.dart';
import 'features/rates/presentation/rates_provider.dart';
import 'features/shops/data/shops_repository.dart';
import 'features/shops/presentation/shops_provider.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await dotenv.load(fileName: '.env');
  runApp(const AdminApp());
}

class AdminApp extends StatefulWidget {
  const AdminApp({super.key});

  @override
  State<AdminApp> createState() => _AdminAppState();
}

class _AdminAppState extends State<AdminApp> {
  late final ApiClient _apiClient;

  late final AuthProvider _authProvider;
  late final DashboardProvider _dashboardProvider;
  late final ProductsProvider _productsProvider;
  late final OffersProvider _offersProvider;
  late final RatesProvider _ratesProvider;
  late final ShopsProvider _shopsProvider;
  late final NotificationsProvider _notificationsProvider;
  late final AuditProvider _auditProvider;

  late final router = buildRouter(_authProvider);

  @override
  void initState() {
    super.initState();

    _apiClient = ApiClient(baseUrl: AppEnv.apiBaseUrl);

    _authProvider = AuthProvider(AuthRepository(_apiClient));
    _dashboardProvider = DashboardProvider(DashboardRepository(_apiClient), _authProvider);
    _productsProvider = ProductsProvider(ProductsRepository(_apiClient), _authProvider);
    _offersProvider = OffersProvider(OffersRepository(_apiClient), _authProvider);
    _ratesProvider = RatesProvider(RatesRepository(_apiClient), _authProvider);
    _shopsProvider = ShopsProvider(ShopsRepository(_apiClient), _authProvider);
    _notificationsProvider = NotificationsProvider(NotificationsRepository(_apiClient), _authProvider);
    _auditProvider = AuditProvider(AuditRepository(_apiClient), _authProvider);

    _authProvider.initialize();
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider<AuthProvider>.value(value: _authProvider),
        ChangeNotifierProvider<DashboardProvider>.value(value: _dashboardProvider),
        ChangeNotifierProvider<ProductsProvider>.value(value: _productsProvider),
        ChangeNotifierProvider<OffersProvider>.value(value: _offersProvider),
        ChangeNotifierProvider<RatesProvider>.value(value: _ratesProvider),
        ChangeNotifierProvider<ShopsProvider>.value(value: _shopsProvider),
        ChangeNotifierProvider<NotificationsProvider>.value(value: _notificationsProvider),
        ChangeNotifierProvider<AuditProvider>.value(value: _auditProvider),
      ],
      child: MaterialApp.router(
        title: 'Jewellery Admin',
        theme: AppTheme.light,
        routerConfig: router,
      ),
    );
  }
}
