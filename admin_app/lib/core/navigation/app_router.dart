import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../features/audit/presentation/audit_screen.dart';
import '../../features/auth/presentation/auth_provider.dart';
import '../../features/auth/presentation/login_screen.dart';
import '../../features/dashboard/presentation/dashboard_screen.dart';
import '../../features/notifications/presentation/notifications_screen.dart';
import '../../features/offers/presentation/offers_screen.dart';
import '../../features/products/presentation/products_screen.dart';
import '../../features/rates/presentation/rates_screen.dart';
import '../../features/shops/presentation/bank_accounts_screen.dart';
import '../../features/shops/presentation/shop_profile_screen.dart';
import '../../features/shops/presentation/shop_status_screen.dart';
import '../widgets/admin_shell.dart';

GoRouter buildRouter(AuthProvider authProvider) {
  return GoRouter(
    initialLocation: '/dashboard',
    refreshListenable: authProvider,
    redirect: (context, state) {
      if (!authProvider.isInitialized) {
        return null;
      }

      final isLoggingIn = state.matchedLocation == '/login';
      final isLoggedIn = authProvider.isLoggedIn;

      if (!isLoggedIn && !isLoggingIn) {
        return '/login';
      }

      if (isLoggedIn && isLoggingIn) {
        return '/dashboard';
      }

      return null;
    },
    routes: [
      GoRoute(
        path: '/login',
        pageBuilder: (context, state) => const MaterialPage<void>(
          child: LoginScreen(),
        ),
      ),
      ShellRoute(
        builder: (context, state, child) => AdminShell(child: child),
        routes: [
          GoRoute(
            path: '/dashboard',
            pageBuilder: (context, state) => const MaterialPage<void>(child: DashboardScreen()),
          ),
          GoRoute(
            path: '/products',
            pageBuilder: (context, state) => const MaterialPage<void>(child: ProductsScreen()),
          ),
          GoRoute(
            path: '/offers',
            pageBuilder: (context, state) => const MaterialPage<void>(child: OffersScreen()),
          ),
          GoRoute(
            path: '/rates',
            pageBuilder: (context, state) => const MaterialPage<void>(child: RatesScreen()),
          ),
          GoRoute(
            path: '/shop',
            pageBuilder: (context, state) => const MaterialPage<void>(child: ShopProfileScreen()),
          ),
          GoRoute(
            path: '/status',
            pageBuilder: (context, state) => const MaterialPage<void>(child: ShopStatusScreen()),
          ),
          GoRoute(
            path: '/banks',
            pageBuilder: (context, state) => const MaterialPage<void>(child: BankAccountsScreen()),
          ),
          GoRoute(
            path: '/notifications',
            pageBuilder: (context, state) => const MaterialPage<void>(child: NotificationsScreen()),
          ),
          GoRoute(
            path: '/audit',
            pageBuilder: (context, state) => const MaterialPage<void>(child: AuditScreen()),
          ),
        ],
      ),
    ],
  );
}
