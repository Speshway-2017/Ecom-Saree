import 'package:shared_preferences/shared_preferences.dart';

import '../core/network/api_client.dart';
import '../core/utils/validators.dart';
import '../models/user.dart';

class AuthResult {
  final String token;
  final User user;

  const AuthResult({required this.token, required this.user});
}

class AuthService {
  final ApiClient _api;

  AuthService(this._api);

  ApiClient get apiClient => _api;

  Future<void> _cachePhoneMapping(User user) async {
    final rawPhone = user.phone?.replaceAll(RegExp(r'\D'), '') ?? '';
    final normalizedPhone = rawPhone.length > 10
        ? rawPhone.substring(rawPhone.length - 10)
        : rawPhone;
    final email = Validators.normalizeEmail(user.email);
    if (normalizedPhone.length != 10 || email.isEmpty) return;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('phone_email_$normalizedPhone', email);
  }

  Future<String?> _lookupCachedEmailForPhone(String phoneDigits) async {
    final normalized = phoneDigits.length > 10
        ? phoneDigits.substring(phoneDigits.length - 10)
        : phoneDigits;
    if (normalized.length != 10) return null;
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('phone_email_$normalized');
  }

  Future<AuthResult> login({
    required String email,
    required String password,
  }) async {
    final raw = email.trim();
    final isEmail = raw.contains('@');
    final digits = raw.replaceAll(RegExp(r'\D'), '');

    dynamic data;
    try {
      data = await _api.post(
        '/api/auth/login',
        body: {
          'email': isEmail ? Validators.normalizeEmail(raw) : raw,
          if (!isEmail && digits.isNotEmpty) 'phone': digits,
          'password': password,
        },
      );
    } on ApiException catch (e) {
      if (!isEmail && e.statusCode == 400) {
        final cachedEmail = await _lookupCachedEmailForPhone(digits);
        if (cachedEmail != null && cachedEmail.isNotEmpty) {
          data = await _api.post(
            '/api/auth/login',
            body: {
              'email': cachedEmail,
              'password': password,
            },
          );
        } else {
          rethrow;
        }
      } else {
        rethrow;
      }
    }

    if (data is! Map<String, dynamic> ||
        data['token'] == null ||
        data['user'] is! Map<String, dynamic>) {
      throw const ApiException('Unexpected login response from server.');
    }

    final user = User.fromJson(data['user'] as Map<String, dynamic>);
    if (user.isAdmin) {
      throw const ApiException(
        'This mobile app is for customers only. Please use the web admin portal.',
        statusCode: 403,
      );
    }

    await _cachePhoneMapping(user);
    return AuthResult(token: data['token'].toString(), user: user);
  }

  /// Customer-only registration (never sends admin `inviteCode`).
  Future<AuthResult> register({
    required String name,
    required String email,
    String? phone,
    required String password,
  }) async {
    final trimmedPhone = phone?.trim() ?? '';
    final data = await _api.post(
      '/api/auth/register',
      body: {
        'name': name.trim(),
        'email': Validators.normalizeEmail(email),
        if (trimmedPhone.isNotEmpty) 'phone': trimmedPhone,
        'password': password,
      },
    );

    if (data is! Map<String, dynamic> ||
        data['token'] == null ||
        data['user'] is! Map<String, dynamic>) {
      throw const ApiException('Unexpected registration response from server.');
    }

    final user = User.fromJson(data['user'] as Map<String, dynamic>);
    if (user.isAdmin) {
      throw const ApiException(
        'This mobile app is for customers only. Please use the web admin portal.',
        statusCode: 403,
      );
    }
    await _cachePhoneMapping(user);
    return AuthResult(token: data['token'].toString(), user: user);
  }

  Future<User> getMe(String token) async {
    final data = await _api.get('/api/auth/me', token: token);
    if (data is! Map<String, dynamic>) {
      throw const ApiException('Unexpected profile response from server.');
    }
    final user = User.fromJson(data);
    if (user.isAdmin) {
      throw const ApiException(
        'This mobile app is for customers only.',
        statusCode: 403,
      );
    }
    await _cachePhoneMapping(user);
    return user;
  }

  Future<User> updateProfile({
    required String token,
    String? name,
    String? phone,
    String? address,
    String? city,
    String? state,
    String? pincode,
  }) async {
    final data = await _api.put(
      '/api/auth/profile',
      token: token,
      body: {
        if (name != null) 'name': name.trim(),
        if (phone != null) 'phone': phone.trim(),
        if (address != null) 'address': address.trim(),
        if (city != null) 'city': city.trim(),
        if (state != null) 'state': state.trim(),
        if (pincode != null) 'pincode': pincode.trim(),
      },
    );
    if (data is! Map<String, dynamic>) {
      throw const ApiException('Unexpected profile update response.');
    }
    return User.fromJson(data);
  }

  Future<String> forgotPassword(String email) async {
    final data = await _api.post(
      '/api/auth/forgot-password',
      body: {'email': Validators.normalizeEmail(email)},
    );
    if (data is Map<String, dynamic> && data['message'] is String) {
      return data['message'] as String;
    }
    return 'If an account exists for that email, a reset link has been sent.';
  }

  Future<void> deleteAccount(String token) async {
    await _api.delete('/api/auth/me', token: token);
  }
}
