import 'dart:async';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

/// Server connection configuration for Savitri Saree Mandir mobile app.
///
/// Supports any network and any server at runtime via [setBaseUrl] (persisted
/// in [SharedPreferences]), build-time `--dart-define=API_BASE_URL=...`, or
/// automatic failover across local/LAN/emulator candidates.
class ApiConfig {
  ApiConfig._();

  static const bool useProduction = true;
  static const String _storageKey = 'server_base_url';
  static const String _productionBaseUrl = 'https://saree.speshway.site';
  static const String _legacyDeadUrl = 'https://ecomb.speshwayhrms.com';
  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const List<String> _localCandidates = [
    'http://localhost:3001',
    'http://192.168.1.6:3001',
    'http://10.0.2.2:3001',
  ];

  static String? _savedBaseUrl;
  static String? _sessionBaseUrl;
  static Future<String?>? _discoveryInFlight;

  /// Loads any user-configured server URL from local storage and ensures
  /// stale/unreachable local URLs fail over automatically on startup.
  static Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final stored = prefs.getString(_storageKey);
    if (stored != null && stored.trim().isNotEmpty) {
      final normalized = normalizeUrl(stored);
      if (normalized == _legacyDeadUrl) {
        await prefs.remove(_storageKey);
      } else {
        _savedBaseUrl = normalized;
      }
    }

    // Run startup reachability checks in the background so app launch is instant.
    final saved = _savedBaseUrl;
    if (saved != null && isLocalOrPrivateUrl(saved)) {
      unawaited(() async {
        final ok = await _isReachable(saved, timeout: const Duration(seconds: 2));
        if (!ok) {
          await discoverReachableUrl(excludeUrl: saved);
        }
      }());
      return;
    }

    if (!useProduction && saved == null && _envBaseUrl.isEmpty) {
      await _discoverFirstReachable(
        _localCandidates,
        timeout: const Duration(milliseconds: 900),
      );
    }
  }

  /// Returns true if [url] points to localhost, an Android emulator host,
  /// or a private LAN IPv4 address.
  static bool isLocalOrPrivateUrl(String url) {
    final host = Uri.tryParse(url)?.host.toLowerCase() ?? '';
    if (host.isEmpty) return false;
    if (host == 'localhost' || host == '127.0.0.1' || host == '10.0.2.2') {
      return true;
    }
    if (host.startsWith('192.168.') || host.startsWith('10.')) {
      return true;
    }
    if (host.startsWith('172.')) {
      final parts = host.split('.');
      if (parts.length >= 2) {
        final second = int.tryParse(parts[1]) ?? -1;
        if (second >= 16 && second <= 31) return true;
      }
    }
    return false;
  }

  static Future<bool> _isReachable(
    String base, {
    Duration timeout = const Duration(seconds: 3),
  }) async {
    try {
      final response = await http
          .get(
            Uri.parse('$base/api/health'),
            headers: const {
              'Accept': 'application/json',
              'ngrok-skip-browser-warning': 'true',
            },
          )
          .timeout(timeout);
      return response.statusCode < 500;
    } catch (_) {
      return false;
    }
  }

  /// Normalizes a user-entered server URL (trims whitespace, adds `https://` if
  /// no scheme is present—or `http://` for local/LAN hosts—and strips trailing slashes).
  static String normalizeUrl(String raw) {
    var value = raw.trim();
    if (value.isEmpty) return '';
    final lower = value.toLowerCase();
    if (lower.contains('://') &&
        !lower.startsWith('http://') &&
        !lower.startsWith('https://')) {
      return '';
    }
    if (!lower.startsWith('http://') && !lower.startsWith('https://')) {
      final isLocal = lower.startsWith('localhost') ||
          lower.startsWith('127.0.0.1') ||
          lower.startsWith('10.') ||
          lower.startsWith('172.') ||
          lower.startsWith('192.168.');
      value = isLocal ? 'http://$value' : 'https://$value';
    }
    while (value.endsWith('/')) {
      value = value.substring(0, value.length - 1);
    }
    return value;
  }

  /// Default server URL when no runtime override is saved.
  static String get defaultBaseUrl {
    if (_envBaseUrl.isNotEmpty) {
      return normalizeUrl(_envBaseUrl);
    }
    return _productionBaseUrl;
  }

  /// Currently active server base URL.
  static String get baseUrl {
    final session = _sessionBaseUrl;
    if (session != null && session.isNotEmpty) {
      return session;
    }
    final saved = _savedBaseUrl;
    if (saved != null && saved.isNotEmpty) {
      return saved;
    }
    return defaultBaseUrl;
  }

  /// Ordered, deduplicated list of candidate server URLs to probe on failover.
  static List<String> get candidateUrls {
    final seen = <String>{};
    final result = <String>[];
    for (final raw in [
      ?_savedBaseUrl,
      if (_envBaseUrl.isNotEmpty) _envBaseUrl,
      if (useProduction) _productionBaseUrl,
      ..._localCandidates,
      if (!useProduction) _productionBaseUrl,
    ]) {
      final normalized = normalizeUrl(raw);
      if (normalized.isNotEmpty && seen.add(normalized)) {
        result.add(normalized);
      }
    }
    return result;
  }

  /// Probes candidate URLs in parallel and switches [baseUrl] to the first
  /// reachable backend for this session.
  static Future<String?> discoverReachableUrl({String? excludeUrl}) {
    final inFlight = _discoveryInFlight;
    if (inFlight != null) return inFlight;

    final future = _runDiscovery(excludeUrl: excludeUrl).whenComplete(() {
      _discoveryInFlight = null;
    });
    _discoveryInFlight = future;
    return future;
  }

  static Future<String?> _runDiscovery({String? excludeUrl}) async {
    final candidates = candidateUrls
        .where((url) => url != excludeUrl)
        .toList(growable: false);
    if (candidates.isEmpty) return null;

    return _discoverFirstReachable(
      candidates,
      timeout: const Duration(seconds: 5),
    );
  }

  static Future<String?> _discoverFirstReachable(
    List<String> candidates, {
    required Duration timeout,
  }) async {
    if (candidates.isEmpty) return null;

    final completer = Completer<String?>();
    var remaining = candidates.length;

    for (final candidate in candidates) {
      http
          .get(
            Uri.parse('$candidate/api/health'),
            headers: const {
              'Accept': 'application/json',
              'ngrok-skip-browser-warning': 'true',
            },
          )
          .timeout(timeout)
          .then((response) {
            if (response.statusCode < 500 && !completer.isCompleted) {
              _sessionBaseUrl = candidate;
              completer.complete(candidate);
            }
          })
          .catchError((_) {})
          .whenComplete(() {
            remaining--;
            if (remaining == 0 && !completer.isCompleted) {
              completer.complete(null);
            }
          });
    }

    return completer.future;
  }

  /// Persists a custom server base URL for all subsequent API & media calls.
  static Future<void> setBaseUrl(String raw) async {
    final normalized = normalizeUrl(raw);
    if (normalized.isEmpty) {
      await resetBaseUrl();
      return;
    }
    _savedBaseUrl = normalized;
    _sessionBaseUrl = normalized;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storageKey, normalized);
  }

  /// Clears any saved custom server URL and reverts to [defaultBaseUrl].
  static Future<void> resetBaseUrl() async {
    _savedBaseUrl = null;
    _sessionBaseUrl = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_storageKey);
  }

  /// Resolves relative image paths (e.g. `/uploads/...` or `/images/...`)
  /// against [baseUrl].
  static String resolveMediaUrl(String path) {
    final trimmed = path.trim();
    if (trimmed.isEmpty) return '';
    final lower = trimmed.toLowerCase();
    if (lower.startsWith('http://') || lower.startsWith('https://')) {
      return trimmed;
    }
    if (trimmed.contains(':') && !trimmed.startsWith('/')) {
      return '';
    }
    final normalized = trimmed.startsWith('/') ? trimmed : '/$trimmed';
    return '$baseUrl$normalized';
  }

  static const Duration timeout = Duration(seconds: 15);
}
