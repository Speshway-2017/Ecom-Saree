import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../config/api_config.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  const ApiException(this.message, {this.statusCode});

  @override
  String toString() => message;
}

/// Lightweight HTTP client for the Savitri Saree Mandir Express backend.
class ApiClient {
  final http.Client _client;
  final String? baseUrlOverride;

  ApiClient({http.Client? client, this.baseUrlOverride})
    : _client = client ?? http.Client();

  String get _baseUrl => baseUrlOverride ?? ApiConfig.baseUrl;

  Future<dynamic> get(String path, {String? token}) => _send(
    (baseUrl) =>
        _client.get(Uri.parse('$baseUrl$path'), headers: _headers(token)),
  );

  Future<dynamic> post(
    String path, {
    dynamic body,
    String? token,
  }) =>
      _send(
        (baseUrl) => _client.post(
          Uri.parse('$baseUrl$path'),
          headers: _headers(token),
          body: body != null ? jsonEncode(body) : null,
        ),
      );

  Future<dynamic> put(
    String path, {
    dynamic body,
    String? token,
  }) =>
      _send(
        (baseUrl) => _client.put(
          Uri.parse('$baseUrl$path'),
          headers: _headers(token),
          body: body != null ? jsonEncode(body) : null,
        ),
      );

  Future<dynamic> delete(String path, {String? token}) => _send(
    (baseUrl) =>
        _client.delete(Uri.parse('$baseUrl$path'), headers: _headers(token)),
  );

  Future<dynamic> _send(
    Future<http.Response> Function(String baseUrl) requestFn,
  ) async {
    final initialUrl = _baseUrl;
    final requestTimeout =
        baseUrlOverride == null && ApiConfig.isLocalOrPrivateUrl(initialUrl)
            ? const Duration(seconds: 4)
            : ApiConfig.timeout;
    try {
      final response = await requestFn(initialUrl).timeout(requestTimeout);
      return _decodeResponse(response);
    } on SocketException {
      return _retryWithDiscoveredServer(requestFn, initialUrl);
    } on http.ClientException {
      return _retryWithDiscoveredServer(requestFn, initialUrl);
    } on TimeoutException {
      return _retryWithDiscoveredServer(
        requestFn,
        initialUrl,
        timedOut: true,
      );
    } on FormatException {
      throw const ApiException('Invalid response format from server.');
    }
  }

  Future<dynamic> _retryWithDiscoveredServer(
    Future<http.Response> Function(String baseUrl) requestFn,
    String failedUrl, {
    bool timedOut = false,
  }) async {
    if (baseUrlOverride == null) {
      final discovered = await ApiConfig.discoverReachableUrl(
        excludeUrl: failedUrl,
      );
      if (discovered != null) {
        try {
          final response =
              await requestFn(discovered).timeout(ApiConfig.timeout);
          return _decodeResponse(response);
        } on SocketException {
          // Fall through to standard error.
        } on http.ClientException {
          // Fall through to standard error.
        } on TimeoutException {
          throw const ApiException(
            'Server request timed out. Please try again.',
          );
        } on FormatException {
          throw const ApiException('Invalid response format from server.');
        }
      }
    }

    if (timedOut) {
      throw const ApiException('Server request timed out. Please try again.');
    }
    throw const ApiException(
      'Cannot reach the server. Check your connection or backend URL.',
    );
  }

  Map<String, String> _headers(String? token) {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'ngrok-skip-browser-warning': 'true',
    };
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    return headers;
  }

  dynamic _decodeResponse(http.Response response) {
    dynamic decoded;
    if (response.body.isNotEmpty) {
      try {
        decoded = jsonDecode(response.body);
      } catch (_) {
        decoded = response.body;
      }
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return decoded;
    }

    String message = 'Request failed (${response.statusCode})';
    if (decoded is Map<String, dynamic> && decoded['error'] is String) {
      message = decoded['error'] as String;
    }
    throw ApiException(message, statusCode: response.statusCode);
  }
}

