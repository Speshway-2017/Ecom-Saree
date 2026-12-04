import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:savitri_saree_mobile/core/network/api_client.dart';
import 'package:savitri_saree_mobile/core/storage/token_storage.dart';
import 'package:savitri_saree_mobile/core/theme/app_theme.dart';
import 'package:savitri_saree_mobile/core/utils/validators.dart';
import 'package:savitri_saree_mobile/providers/auth_provider.dart';
import 'package:savitri_saree_mobile/screens/auth/forgot_password_screen.dart';
import 'package:savitri_saree_mobile/screens/auth/login_screen.dart';
import 'package:savitri_saree_mobile/screens/auth/register_screen.dart';
import 'package:savitri_saree_mobile/screens/home/home_screen.dart';
import 'package:savitri_saree_mobile/screens/onboarding/onboarding_screen.dart';
import 'package:savitri_saree_mobile/screens/splash/splash_screen.dart';
import 'package:savitri_saree_mobile/services/auth_service.dart';
import 'package:savitri_saree_mobile/services/catalog_service.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('Validators', () {
    test('validates email format matching backend rules', () {
      expect(Validators.validateEmail('user@example.com'), isNull);
      expect(Validators.validateEmail('user+tag@example.com'), isNotNull);
      expect(Validators.validateEmail(''), isNotNull);
    });

    test('validates password 8-18 chars with no spaces', () {
      expect(Validators.validatePassword('Password1'), isNull);
      expect(Validators.validatePassword('short'), isNotNull);
      expect(Validators.validatePassword('has space1'), isNotNull);
    });

    test('validates name 3-30 chars, max 5 digits, optional single space', () {
      expect(Validators.validateName('Ananya Rao'), isNull);
      expect(Validators.validateName('Ab'), isNotNull);
      expect(Validators.validateName('User123456'), isNotNull);
      expect(Validators.validateName('A B C'), isNotNull);
    });
  });

  group('AuthService user-only enforcement', () {
    test('rejects admin login on customer mobile app', () async {
      final mockClient = MockClient((_) async {
        return http.Response(
          jsonEncode({
            'token': 'jwt-token',
            'user': {'email': 'admin@example.com', 'role': 'admin'},
          }),
          200,
        );
      });

      final service = AuthService(
        ApiClient(client: mockClient, baseUrlOverride: 'http://localhost:3001'),
      );

      expect(
        () => service.login(
          email: 'admin@example.com',
          password: 'Password1',
        ),
        throwsA(isA<ApiException>()),
      );
    });

    test('register does not send inviteCode and returns user', () async {
      Map<String, dynamic>? capturedBody;
      final mockClient = MockClient((request) async {
        capturedBody = jsonDecode(request.body) as Map<String, dynamic>;
        return http.Response(
          jsonEncode({
            'token': 'user-jwt',
            'user': {
              'email': 'meera@example.com',
              'name': 'Meera',
              'role': 'user',
            },
          }),
          200,
        );
      });

      final service = AuthService(
        ApiClient(client: mockClient, baseUrlOverride: 'http://localhost:3001'),
      );

      final result = await service.register(
        name: 'Meera',
        email: 'meera@example.com',
        password: 'Password1',
      );

      expect(capturedBody?.containsKey('inviteCode'), isFalse);
      expect(result.user.role, 'user');
    });
  });

  group('All 6 User Screens render', () {
    AuthProvider createAuthProvider([http.Client? client]) {
      final api = ApiClient(
        client: client ??
            MockClient((request) async {
              if (request.url.path == '/api/products') {
                return http.Response(
                  jsonEncode([
                    {
                      'id': '1',
                      'name': 'Kanchipuram Silk Saree',
                      'price': 12500,
                      'category': 'Silk',
                      'images': <String>[],
                    },
                  ]),
                  200,
                );
              }
              return http.Response('[]', 200);
            }),
        baseUrlOverride: 'http://localhost:3001',
      );
      return AuthProvider(
        authService: AuthService(api),
        tokenStorage: TokenStorage(),
      );
    }

    Widget wrapWithRoutes(
      Widget home,
      AuthProvider authProvider,
      CatalogService catalogService,
    ) {
      return MaterialApp(
        theme: AppTheme.lightTheme,
        home: home,
        routes: {
          '/onboarding': (_) => OnboardingScreen(authProvider: authProvider),
          '/login': (_) => LoginScreen(authProvider: authProvider),
          '/register': (_) => RegisterScreen(authProvider: authProvider),
          '/forgot-password': (_) =>
              ForgotPasswordScreen(authProvider: authProvider),
          '/home': (_) => HomeScreen(
                authProvider: authProvider,
                catalogService: catalogService,
              ),
        },
      );
    }

    testWidgets('1. SplashScreen renders and navigates to onboarding', (
      tester,
    ) async {
      final authProvider = createAuthProvider();
      final catalog = CatalogService(
        ApiClient(
          client: MockClient((_) async => http.Response('[]', 200)),
          baseUrlOverride: 'http://localhost:3001',
        ),
      );

      await tester.pumpWidget(
        wrapWithRoutes(
          SplashScreen(
            authProvider: authProvider,
            delay: const Duration(milliseconds: 10),
          ),
          authProvider,
          catalog,
        ),
      );

      expect(find.text('Savitri Saree Mandir'), findsOneWidget);
      await tester.pumpAndSettle();
      expect(find.text('Authentic Handloom Sarees'), findsOneWidget);
    });

    testWidgets('2. OnboardingScreen renders pages and Skip', (tester) async {
      final authProvider = createAuthProvider();
      final catalog = CatalogService(
        ApiClient(
          client: MockClient((_) async => http.Response('[]', 200)),
          baseUrlOverride: 'http://localhost:3001',
        ),
      );

      await tester.pumpWidget(
        wrapWithRoutes(
          OnboardingScreen(authProvider: authProvider),
          authProvider,
          catalog,
        ),
      );

      expect(find.text('Skip'), findsOneWidget);
      expect(find.text('Next'), findsOneWidget);
    });

    testWidgets('3. LoginScreen renders email, password, and guest button', (
      tester,
    ) async {
      final authProvider = createAuthProvider();
      final catalog = CatalogService(
        ApiClient(
          client: MockClient((_) async => http.Response('[]', 200)),
          baseUrlOverride: 'http://localhost:3001',
        ),
      );

      await tester.pumpWidget(
        wrapWithRoutes(
          LoginScreen(authProvider: authProvider),
          authProvider,
          catalog,
        ),
      );

      expect(find.text('Welcome Back'), findsOneWidget);
      expect(find.text('Sign In'), findsOneWidget);
      expect(find.text('Browse as Guest'), findsOneWidget);
      expect(find.text('Forgot Password?'), findsOneWidget);
    });

    testWidgets('4. RegisterScreen renders form fields', (tester) async {
      final authProvider = createAuthProvider();
      final catalog = CatalogService(
        ApiClient(
          client: MockClient((_) async => http.Response('[]', 200)),
          baseUrlOverride: 'http://localhost:3001',
        ),
      );

      await tester.pumpWidget(
        wrapWithRoutes(
          RegisterScreen(authProvider: authProvider),
          authProvider,
          catalog,
        ),
      );

      expect(find.text('Join Savitri Saree Mandir'), findsOneWidget);
      expect(find.text('Full Name'), findsOneWidget);
      expect(find.text('Confirm Password'), findsOneWidget);
    });

    testWidgets('5. ForgotPasswordScreen renders reset form', (tester) async {
      final authProvider = createAuthProvider();
      final catalog = CatalogService(
        ApiClient(
          client: MockClient((_) async => http.Response('[]', 200)),
          baseUrlOverride: 'http://localhost:3001',
        ),
      );

      await tester.pumpWidget(
        wrapWithRoutes(
          ForgotPasswordScreen(authProvider: authProvider),
          authProvider,
          catalog,
        ),
      );

      expect(find.text('Reset Your Password'), findsOneWidget);
      expect(find.text('Send Reset Link'), findsOneWidget);
    });

    testWidgets('6. HomeScreen fetches and displays products from server', (
      tester,
    ) async {
      final mockClient = MockClient((request) async {
        if (request.url.path == '/api/products') {
          return http.Response(
            jsonEncode([
              {
                'id': '1',
                'name': 'Kanchipuram Silk Saree',
                'price': 12500,
                'category': 'Silk',
                'images': <String>[],
              },
            ]),
            200,
          );
        }
        return http.Response('[]', 200);
      });

      final api = ApiClient(
        client: mockClient,
        baseUrlOverride: 'http://localhost:3001',
      );
      final authProvider = AuthProvider(
        authService: AuthService(api),
        tokenStorage: TokenStorage(),
      );
      final catalog = CatalogService(api);

      await tester.pumpWidget(
        wrapWithRoutes(
          HomeScreen(authProvider: authProvider, catalogService: catalog),
          authProvider,
          catalog,
        ),
      );

      await tester.pumpAndSettle();
      expect(find.text('Kanchipuram Silk Saree'), findsOneWidget);
      expect(find.text('₹12500'), findsOneWidget);
    });
  });
}
