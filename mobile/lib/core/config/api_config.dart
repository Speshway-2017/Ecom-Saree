/// Server connection configuration for Savitri Saree Mandir mobile app.
///
/// Defaults to `http://localhost:3001` (works on physical Android via
/// `adb reverse tcp:3001 tcp:3001`, iOS simulator, Desktop, and Web).
/// Override at build/run time with:
/// `--dart-define=API_BASE_URL=http://10.0.2.2:3001` (Android emulator)
/// or `--dart-define=API_BASE_URL=http://192.168.1.6:3001` (same Wi-Fi).
class ApiConfig {
  ApiConfig._();

  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');

  static String get baseUrl {
    if (_envBaseUrl.isNotEmpty) {
      return _envBaseUrl.endsWith('/')
          ? _envBaseUrl.substring(0, _envBaseUrl.length - 1)
          : _envBaseUrl;
    }
    return 'http://localhost:3001';
  }

  /// Resolves relative image paths (e.g. `/uploads/...` or `/images/...`)
  /// against [baseUrl].
  static String resolveMediaUrl(String path) {
    if (path.isEmpty) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    final normalized = path.startsWith('/') ? path : '/$path';
    return '$baseUrl$normalized';
  }

  static const Duration timeout = Duration(seconds: 15);
}

