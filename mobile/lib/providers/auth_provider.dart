import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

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
  Uint8List? _avatarBytes;
  bool _isLoading = false;

  AuthProvider({
    required this.authService,
    required this.tokenStorage,
  });

  User? get user => _user;
  String? get token => _token;
  Uint8List? get avatarBytes => _avatarBytes;
  bool get isAuthenticated => _user != null && _token != null;
  bool get isLoading => _isLoading;

  String? get _avatarStorageKey {
    final email = _user?.email.trim().toLowerCase() ?? '';
    return email.isEmpty ? null : 'profile_avatar_$email';
  }

  Future<void> _loadAvatarForUser() async {
    final key = _avatarStorageKey;
    if (key == null) {
      _avatarBytes = null;
      return;
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      final encoded = prefs.getString(key);
      if (encoded != null && encoded.isNotEmpty) {
        _avatarBytes = base64Decode(encoded);
      } else {
        _avatarBytes = null;
      }
    } catch (_) {
      _avatarBytes = null;
    }
  }

  Future<void> updateAvatar(Uint8List? bytes) async {
    final key = _avatarStorageKey;
    _avatarBytes = bytes;
    notifyListeners();
    if (key == null) return;
    final prefs = await SharedPreferences.getInstance();
    if (bytes == null || bytes.isEmpty) {
      await prefs.remove(key);
    } else {
      await prefs.setString(key, base64Encode(bytes));
    }
  }

  Future<BootstrapDestination> bootstrap() async {
    try {
      final savedToken = await tokenStorage.getToken();
      if (savedToken != null && savedToken.isNotEmpty) {
        _token = savedToken;
        await tokenStorage.setOnboardingDone();
        notifyListeners();
        unawaited(() async {
          try {
            final me = await authService.getMe(savedToken);
            _user = me;
            await _loadAvatarForUser();
            notifyListeners();
            NotificationService.instance.syncWithBackend(
              authService.apiClient,
              savedToken,
            );
          } on ApiException catch (e) {
            if (e.statusCode == 401 || e.statusCode == 403) {
              await tokenStorage.clearToken();
              _token = null;
              _user = null;
              notifyListeners();
            }
          } catch (_) {}
        }());
        return BootstrapDestination.home;
      }

      final onboardingDone = await tokenStorage.isOnboardingDone();
      if (!onboardingDone) {
        return BootstrapDestination.onboarding;
      }

      return BootstrapDestination.login;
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
      await tokenStorage.setOnboardingDone();
      _token = result.token;
      _user = result.user;
      try {
        _user = await authService.getMe(result.token);
      } catch (_) {
        // Keep login user payload if /me is temporarily unavailable.
      }
      try {
        await _loadAvatarForUser();
      } catch (_) {}
      notifyListeners();
      unawaited(
        NotificationService.instance
            .syncWithBackend(authService.apiClient, result.token)
            .catchError((_) {}),
      );
      unawaited(
        NotificationService.instance
            .notifyLoginSuccess(_user?.name)
            .catchError((_) {}),
      );
      unawaited(AnalyticsService.instance.logLogin().catchError((_) {}));
    } finally {
      _setLoading(false);
    }
  }

  Future<void> register({
    required String name,
    required String email,
    String? phone,
    required String password,
  }) async {
    _setLoading(true);
    try {
      final result = await authService.register(
        name: name,
        email: email,
        phone: phone,
        password: password,
      );
      await tokenStorage.saveToken(result.token);
      await tokenStorage.setOnboardingDone();
      _token = result.token;
      _user = result.user;
      try {
        await _loadAvatarForUser();
      } catch (_) {}
      notifyListeners();
      unawaited(
        NotificationService.instance
            .syncWithBackend(authService.apiClient, result.token)
            .catchError((_) {}),
      );
      unawaited(
        NotificationService.instance
            .notifyRegisterSuccess(_user?.name)
            .catchError((_) {}),
      );
      unawaited(AnalyticsService.instance.logSignUp().catchError((_) {}));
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
    _avatarBytes = null;
    notifyListeners();
  }

  Future<void> deleteAccount() async {
    final activeToken = _token;
    if (activeToken == null || activeToken.isEmpty) {
      throw const ApiException('Please login to delete your account.');
    }
    _setLoading(true);
    try {
      final avatarKey = _avatarStorageKey;
      await authService.deleteAccount(activeToken);
      await tokenStorage.clearToken();
      if (avatarKey != null) {
        final prefs = await SharedPreferences.getInstance();
        await prefs.remove(avatarKey);
      }
      _token = null;
      _user = null;
      _avatarBytes = null;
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
