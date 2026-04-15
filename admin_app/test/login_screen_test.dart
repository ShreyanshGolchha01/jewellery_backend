import 'package:admin_app/core/network/api_client.dart';
import 'package:admin_app/features/auth/data/auth_repository.dart';
import 'package:admin_app/features/auth/domain/auth_session.dart';
import 'package:admin_app/features/auth/presentation/auth_provider.dart';
import 'package:admin_app/features/auth/presentation/login_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

class _FakeAuthRepository extends AuthRepository {
  _FakeAuthRepository() : super(ApiClient(baseUrl: 'http://localhost:4000/api/v1'));

  @override
  Future<AuthSession> login({required String email, required String password}) async {
    return AuthSession(
      adminId: 1,
      fullName: 'Tester',
      email: email,
      role: 'SUPER_ADMIN',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    );
  }
}

void main() {
  testWidgets('login screen validates required fields', (tester) async {
    final provider = AuthProvider(_FakeAuthRepository());

    await tester.pumpWidget(
      ChangeNotifierProvider<AuthProvider>.value(
        value: provider,
        child: const MaterialApp(home: LoginScreen()),
      ),
    );

    await tester.tap(find.text('Login'));
    await tester.pumpAndSettle();

    expect(find.text('Email is required'), findsOneWidget);
    expect(find.text('Password must be at least 6 characters'), findsOneWidget);
  });
}
