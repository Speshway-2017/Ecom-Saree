import 'package:flutter/material.dart';

import 'core/network/api_client.dart';
import 'core/storage/token_storage.dart';
import 'core/theme/app_theme.dart';
import 'providers/auth_provider.dart';
import 'providers/store_provider.dart';
import 'screens/auth/forgot_password_screen.dart';
import 'screens/auth/login_screen.dart';
import 'screens/auth/register_screen.dart';
import 'screens/home/home_screen.dart';
import 'screens/onboarding/onboarding_screen.dart';
import 'screens/splash/splash_screen.dart';
import 'services/auth_service.dart';
import 'services/catalog_service.dart';
import 'services/notification_service.dart';
import 'services/store_service.dart';

class _AppScrollBehavior extends MaterialScrollBehavior {
  const _AppScrollBehavior();

  @override
  Widget buildOverscrollIndicator(
    BuildContext context,
    Widget child,
    ScrollableDetails details,
  ) {
    return GlowingOverscrollIndicator(
      axisDirection: details.direction,
      color: AppTheme.primary,
      child: child,
    );
  }
}

class SavitriSareeApp extends StatefulWidget {
  final AuthProvider? authProvider;
  final CatalogService? catalogService;

  const SavitriSareeApp({
    super.key,
    this.authProvider,
    this.catalogService,
  });

  @override
  State<SavitriSareeApp> createState() => _SavitriSareeAppState();
}

class _SavitriSareeAppState extends State<SavitriSareeApp> {
  late final ApiClient _apiClient = ApiClient();
  late final AuthProvider _authProvider =
      widget.authProvider ??
      AuthProvider(
        authService: AuthService(_apiClient),
        tokenStorage: TokenStorage(),
      );
  late final CatalogService _catalogService =
      widget.catalogService ?? CatalogService(_apiClient);
  late final StoreProvider _storeProvider = StoreProvider(
    storeService: StoreService(_apiClient),
    authProvider: _authProvider,
  );

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Savitri Saree Mandir',
      navigatorKey: NotificationService.navigatorKey,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      scrollBehavior: const _AppScrollBehavior(),
      builder: (context, child) {
        return ScrollConfiguration(
          behavior: const _AppScrollBehavior(),
          child: child ?? const SizedBox.shrink(),
        );
      },
      initialRoute: '/',
      routes: {
        '/': (_) => SplashScreen(authProvider: _authProvider),
        '/onboarding': (_) => OnboardingScreen(authProvider: _authProvider),
        '/login': (_) => LoginScreen(
              authProvider: _authProvider,
              storeProvider: _storeProvider,
            ),
        '/register': (_) => RegisterScreen(
              authProvider: _authProvider,
              storeProvider: _storeProvider,
            ),
        '/forgot-password': (_) =>
            ForgotPasswordScreen(authProvider: _authProvider),
        '/home': (_) => HomeScreen(
              authProvider: _authProvider,
              catalogService: _catalogService,
              storeProvider: _storeProvider,
            ),
      },
    );
  }
}

