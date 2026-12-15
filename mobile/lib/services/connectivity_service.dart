import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';

enum SyncState { idle, pending, syncing, completed }

/// Tracks network reachability and offline-to-online sync state.
class ConnectivityService extends ChangeNotifier {
  ConnectivityService._();

  static final ConnectivityService instance = ConnectivityService._();

  bool _isOnline = true;
  bool _justRestored = false;
  SyncState _syncState = SyncState.idle;
  int _pendingActions = 0;
  DateTime? _lastSyncedAt;
  Timer? _timer;
  Future<void> Function()? _onSyncCallback;

  bool get isOnline => _isOnline;
  bool get justRestored => _justRestored;
  SyncState get syncState => _syncState;
  int get pendingActions => _pendingActions;
  bool get hasPendingSync => _pendingActions > 0 || _syncState == SyncState.pending;
  DateTime? get lastSyncedAt => _lastSyncedAt;

  void registerSyncHandler(Future<void> Function() callback) {
    _onSyncCallback = callback;
  }

  Future<void> init() async {
    await checkNow();
    _timer?.cancel();
    _timer = Timer.periodic(
      const Duration(seconds: 12),
      (_) => checkNow(),
    );
  }

  Future<bool> checkNow() async {
    final nextOnline = await _probeConnectivity();
    final wasOffline = !_isOnline;
    _isOnline = nextOnline;

    if (wasOffline && nextOnline) {
      _justRestored = true;
      notifyListeners();
      if (_pendingActions > 0 && _onSyncCallback != null) {
        await runSync(_onSyncCallback!);
      }
      return nextOnline;
    }

    if (wasOffline != !nextOnline) {
      notifyListeners();
    }
    return nextOnline;
  }

  Future<bool> _probeConnectivity() async {
    try {
      final uri = Uri.parse('${ApiConfig.baseUrl}/api/health');
      final response = await http
          .get(uri, headers: const {'Accept': 'application/json'})
          .timeout(const Duration(seconds: 4));
      if (response.statusCode < 500) return true;
    } catch (_) {
      // Fall back to DNS lookup below.
    }

    try {
      final result = await InternetAddress.lookup('example.com')
          .timeout(const Duration(seconds: 3));
      return result.isNotEmpty && result.first.rawAddress.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  void markPendingAction([int delta = 1]) {
    _pendingActions = (_pendingActions + delta).clamp(0, 999);
    if (_pendingActions > 0) {
      _syncState = SyncState.pending;
    }
    notifyListeners();
  }

  void clearRestoredFlag() {
    if (!_justRestored) return;
    _justRestored = false;
    notifyListeners();
  }

  Future<bool> runSync([Future<void> Function()? customSync]) async {
    final fn = customSync ?? _onSyncCallback;
    _syncState = SyncState.syncing;
    notifyListeners();
    try {
      final online = await checkNow();
      if (!online) {
        _syncState = _pendingActions > 0 ? SyncState.pending : SyncState.idle;
        notifyListeners();
        return false;
      }
      if (fn != null) {
        await fn();
      }
      _pendingActions = 0;
      _syncState = SyncState.completed;
      _lastSyncedAt = DateTime.now();
      notifyListeners();
      return true;
    } catch (_) {
      _syncState = _pendingActions > 0 ? SyncState.pending : SyncState.idle;
      notifyListeners();
      return false;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }
}

