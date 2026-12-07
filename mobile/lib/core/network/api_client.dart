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

  Future<dynamic> get(String path, {String? token}) =>
      _send(() => _client.get(Uri.parse('$_baseUrl$path'), headers: _headers(token)));

  Future<dynamic> post(
    String path, {
    dynamic body,
    String? token,
  }) =>
      _send(
        () => _client.post(
          Uri.parse('$_baseUrl$path'),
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
        () => _client.put(
          Uri.parse('$_baseUrl$path'),
          headers: _headers(token),
          body: body != null ? jsonEncode(body) : null,
        ),
      );

  Future<dynamic> delete(String path, {String? token}) =>
      _send(() => _client.delete(Uri.parse('$_baseUrl$path'), headers: _headers(token)));

  Future<dynamic> _send(Future<http.Response> Function() requestFn) async {
    try {
      final response = await requestFn().timeout(ApiConfig.timeout);
      return _decodeResponse(response);
    } on SocketException {
      throw const ApiException(
        'Cannot reach the server. Check your connection or backend URL.',
      );
    } on http.ClientException {
      throw const ApiException(
        'Cannot reach the server. Check your connection or backend URL.',
      );
    } on TimeoutException {
      throw const ApiException('Server request timed out. Please try again.');
    } on FormatException {
      throw const ApiException('Invalid response format from server.');
    }
  }

  Map<String, String> _headers(String? token) {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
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

