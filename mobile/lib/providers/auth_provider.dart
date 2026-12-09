import 'package:flutter/foundation.dart';

import '../core/network/api_client.dart';
import '../core/storage/token_storage.dart';
import '../models/user.dart';
import '../services/analytics_service.dart';
import '../services/auth_service.dart';
import '../services/notification_service.dart';

enum BootstrapDestination {
  onboarding,
  login,
  home,
}

class AuthProvider extends ChangeNotifier {
  final AuthService authService;
  final TokenStorage tokenStorage;

  User? _user;
  String? _token;
  bool _isLoading = false;

  AuthProvider({
    required this.authService,
    required this.tokenStorage,
  });

  User? get user => _user;
  String? get token => _token;
  bool get isAuthenticated => _user != null && _token != null;
  bool get isLoading => _isLoading;

  Future<BootstrapDestination> bootstrap() async {
    try {
      final onboardingDone = await tokenStorage.isOnboardingDone();
      if (!onboardingDone) {
        return BootstrapDestination.onboarding;
      }

      final savedToken = await tokenStorage.getToken();
      if (savedToken == null || savedToken.isEmpty) {
        return BootstrapDestination.login;
      }

      try {
        final me = await authService.getMe(savedToken);
        _token = savedToken;
        _user = me;
        notifyListeners();
        NotificationService.instance.syncWithBackend(
          authService.apiClient,
          savedToken,
        );
        return BootstrapDestination.home;
      } on ApiException catch (e) {
        if (e.statusCode == 401 || e.statusCode == 403) {
          await tokenStorage.clearToken();
          _token = null;
          _user = null;
          notifyListeners();
          return BootstrapDestination.login;
        }
        _token = savedToken;
        notifyListeners();
        return BootstrapDestination.home;
      } catch (_) {
        _token = savedToken;
        notifyListeners();
        return BootstrapDestination.home;
      }
    } catch (_) {
      return BootstrapDestination.onboarding;
    }
  }

  Future<void> completeOnboarding() async {
    await tokenStorage.setOnboardingDone();
  }

  Future<void> login({
    required String email,
    required String password,
  }) async {
    _setLoading(true);
    try {
      final result = await authService.login(email: email, password: password);
      await tokenStorage.saveToken(result.token);
      _token = result.token;
      _user = result.user;
      try {
        _user = await authService.getMe(result.token);
      } catch (_) {
        // Keep login user payload if /me is temporarily unavailable.
      }
      notifyListeners();
      NotificationService.instance.syncWithBackend(
        authService.apiClient,
        result.token,
      );
      await NotificationService.instance.notifyLoginSuccess(_user?.name);
      await AnalyticsService.instance.logLogin();
    } finally {
      _setLoading(false);
    }
  }

  Future<void> register({
    required String name,
    required String email,
    required String password,
  }) async {
    _setLoading(true);
    try {
      final result = await authService.register(
        name: name,
        email: email,
        password: password,
      );
      await tokenStorage.saveToken(result.token);
      _token = result.token;
      _user = result.user;
      notifyListeners();
      NotificationService.instance.syncWithBackend(
        authService.apiClient,
        result.token,
      );
      await NotificationService.instance.notifyRegisterSuccess(_user?.name);
      await AnalyticsService.instance.logSignUp();
    } finally {
      _setLoading(false);
    }
  }

  Future<String> forgotPassword(String email) async {
    _setLoading(true);
    try {
      return await authService.forgotPassword(email);
    } finally {
      _setLoading(false);
    }
  }

  Future<void> updateProfile({
    String? name,
    String? phone,
    String? address,
    String? city,
    String? state,
    String? pincode,
  }) async {
    final activeToken = _token;
    if (activeToken == null || activeToken.isEmpty) {
      throw const ApiException('Please login to update your profile.');
    }
    _setLoading(true);
    try {
      _user = await authService.updateProfile(
        token: activeToken,
        name: name,
        phone: phone,
        address: address,
        city: city,
        state: state,
        pincode: pincode,
      );
      notifyListeners();
    } finally {
      _setLoading(false);
    }
  }

  Future<void> logout() async {
    await tokenStorage.clearToken();
    _token = null;
    _user = null;
    notifyListeners();
  }

  Future<void> deleteAccount() async {
    final activeToken = _token;
    if (activeToken == null || activeToken.isEmpty) {
      throw const ApiException('Please login to delete your account.');
    }
    _setLoading(true);
    try {
      await authService.deleteAccount(activeToken);
      await tokenStorage.clearToken();
      _token = null;
      _user = null;
      notifyListeners();
    } finally {
      _setLoading(false);
    }
  }

  void _setLoading(bool value) {
    _isLoading = value;
    notifyListeners();
  }
}
