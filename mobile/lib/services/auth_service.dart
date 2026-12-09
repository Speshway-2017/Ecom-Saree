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

  Future<AuthResult> login({
    required String email,
    required String password,
  }) async {
    final data = await _api.post(
      '/api/auth/login',
      body: {
        'email': Validators.normalizeEmail(email),
        'password': password,
      },
    );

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

    return AuthResult(token: data['token'].toString(), user: user);
  }

  /// Customer-only registration (never sends admin `inviteCode`).
  Future<AuthResult> register({
    required String name,
    required String email,
    required String password,
  }) async {
    final data = await _api.post(
      '/api/auth/register',
      body: {
        'name': name.trim(),
        'email': Validators.normalizeEmail(email),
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
