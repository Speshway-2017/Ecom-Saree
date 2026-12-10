import 'dart:async';
import 'dart:convert';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import '../core/config/api_config.dart';
import '../core/network/api_client.dart';
import '../firebase_options.dart';

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );
  } catch (_) {}
}

class AppNotification {
  final String id;
  final String title;
  final String body;
  final String type; // 'auth', 'order', 'update'
  final DateTime createdAt;
  final bool read;

  const AppNotification({
    required this.id,
    required this.title,
    required this.body,
    required this.type,
    required this.createdAt,
    this.read = false,
  });

  AppNotification copyWith({bool? read}) {
    return AppNotification(
      id: id,
      title: title,
      body: body,
      type: type,
      createdAt: createdAt,
      read: read ?? this.read,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'body': body,
        'type': type,
        'createdAt': createdAt.toIso8601String(),
        'read': read,
      };

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    return AppNotification(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      body: (json['body'] ?? '').toString(),
      type: (json['type'] ?? 'update').toString(),
      createdAt:
          DateTime.tryParse((json['createdAt'] ?? '').toString()) ??
          DateTime.now(),
      read: json['read'] == true,
    );
  }
}

/// Manages Firebase Cloud Messaging (Android & iOS), OS local notifications,
/// and the persisted in-app notification feed.
class NotificationService extends ChangeNotifier {
  NotificationService._();

  static final NotificationService instance = NotificationService._();
  static final GlobalKey<NavigatorState> navigatorKey =
      GlobalKey<NavigatorState>();

  static const String _storageKey = 'app_notifications';
  static const String _channelId = 'savitri_updates_popup';
  static const String _channelName = 'Savitri Sarees Updates';
  static const String _channelDesc =
      'Login confirmations, order updates, and festive offers';

  static const AndroidNotificationChannel _androidChannel =
      AndroidNotificationChannel(
        _channelId,
        _channelName,
        description: _channelDesc,
        importance: Importance.max,
        playSound: true,
        enableVibration: true,
      );

  final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();

  List<AppNotification> _notifications = [];
  bool _initialized = false;
  int _nextId = 100;
  String? _fcmToken;
  ApiClient? _lastApiClient;
  String? _lastAuthToken;
  http.Client? _sseClient;
  final Set<String> _seenStreamIds = {};
  final Map<String, DateTime> _recentTitles = {};
  VoidCallback? onOrderUpdate;

  List<AppNotification> get notifications => List.unmodifiable(_notifications);
  int get unreadCount => _notifications.where((n) => !n.read).length;
  String? get fcmToken => _fcmToken;

  Future<void> init() async {
    if (_initialized) return;
    _initialized = true;

    await _loadStoredNotifications();
    await _initLocalNotifications();
    await _initFirebaseMessaging();
  }

  Future<void> _initLocalNotifications() async {
    if (kIsWeb) return;
    try {
      const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
      const iosInit = DarwinInitializationSettings(
        requestAlertPermission: true,
        requestBadgePermission: true,
        requestSoundPermission: true,
      );
      const settings = InitializationSettings(android: androidInit, iOS: iosInit);
      await _localNotifications.initialize(settings);

      final androidPlugin = _localNotifications
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      await androidPlugin?.createNotificationChannel(_androidChannel);
    } catch (e) {
      debugPrint('Local notifications init skipped: $e');
    }
  }

  Future<void> _initFirebaseMessaging() async {
    try {
      await Firebase.initializeApp(
        options: DefaultFirebaseOptions.currentPlatform,
      );
      FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

      final messaging = FirebaseMessaging.instance;
      await messaging.setForegroundNotificationPresentationOptions(
        alert: true,
        badge: true,
        sound: true,
      );

      FirebaseMessaging.onMessage.listen((RemoteMessage message) {
        final title =
            message.notification?.title ??
            message.data['title']?.toString() ??
            'Savitri Sarees';
        final body =
            message.notification?.body ??
            message.data['body']?.toString() ??
            'You have a new update.';
        final type = message.data['type']?.toString() ?? 'update';
        if (type == 'order') {
          onOrderUpdate?.call();
        }
        showLocalNotification(
          title: title,
          body: body,
          type: type,
        );
      });

      FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
        final title = message.notification?.title;
        final body = message.notification?.body;
        if (title != null && body != null) {
          _recordNotification(title: title, body: body, type: 'update');
        }
      });

      final initialMessage = await messaging.getInitialMessage();
      if (initialMessage?.notification != null) {
        _recordNotification(
          title: initialMessage!.notification!.title ?? 'Savitri Sarees',
          body: initialMessage.notification!.body ?? '',
          type: 'update',
        );
      }

      messaging.onTokenRefresh.listen((newToken) {
        _fcmToken = newToken;
        final api = _lastApiClient;
        final auth = _lastAuthToken;
        if (api != null && auth != null && auth.isNotEmpty) {
          unawaited(syncWithBackend(api, auth));
        }
      });

      // Request OS notification permissions after first frame so Activity is ready.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        Future<void>.delayed(const Duration(milliseconds: 600), () {
          unawaited(_setupPermissionsAndToken(messaging));
        });
      });
    } catch (e) {
      debugPrint('Firebase Messaging init skipped: $e');
    }
    _connectNotificationStream(null);
  }

  Future<void> _setupPermissionsAndToken(FirebaseMessaging messaging) async {
    try {
      await messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );
      final androidPlugin = _localNotifications
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      await androidPlugin?.requestNotificationsPermission();

      final iosPlugin = _localNotifications
          .resolvePlatformSpecificImplementation<
            IOSFlutterLocalNotificationsPlugin
          >();
      await iosPlugin?.requestPermissions(
        alert: true,
        badge: true,
        sound: true,
      );

      final token = await messaging.getToken();
      if (token != null && token.isNotEmpty) {
        _fcmToken = token;
        debugPrint('FCM Token: $token');
        final api = _lastApiClient;
        final auth = _lastAuthToken;
        if (api != null && auth != null && auth.isNotEmpty) {
          await syncWithBackend(api, auth);
        }
      }

      await messaging.subscribeToTopic('all_users');
    } catch (e) {
      debugPrint('FCM permission/token setup error: $e');
    }
  }

  /// Sends the device's FCM token to the backend for targeted push updates.
  Future<void> syncWithBackend(ApiClient apiClient, String authToken) async {
    _lastApiClient = apiClient;
    _lastAuthToken = authToken;
    _connectNotificationStream(authToken);
    var token = _fcmToken;
    if (token == null || token.isEmpty) {
      try {
        token = await FirebaseMessaging.instance.getToken();
        _fcmToken = token;
      } catch (_) {}
    }
    if (token == null || token.isEmpty || authToken.isEmpty) return;
    try {
      await apiClient.post(
        '/api/auth/fcm-token',
        token: authToken,
        body: {'fcmToken': token},
      );
    } catch (_) {
      // Non-fatal if backend does not support FCM token registration yet.
    }
  }

  void _connectNotificationStream(String? authToken) {
    _sseClient?.close();
    final client = http.Client();
    _sseClient = client;

    unawaited(() async {
      try {
        final base = ApiConfig.baseUrl;
        final query = (authToken != null && authToken.isNotEmpty)
            ? '?token=${Uri.encodeQueryComponent(authToken)}'
            : '';
        final req = http.Request(
          'GET',
          Uri.parse('$base/api/notifications/stream$query'),
        );
        req.headers['Accept'] = 'text/event-stream';
        req.headers['ngrok-skip-browser-warning'] = 'true';
        final streamed = await client.send(req);
        if (streamed.statusCode != 200) return;

        await for (final line
            in streamed.stream.transform(utf8.decoder).transform(const LineSplitter())) {
          if (line.startsWith('data: ')) {
            final raw = line.substring(6).trim();
            if (raw.isEmpty) continue;
            try {
              final decoded = jsonDecode(raw);
              if (decoded is Map<String, dynamic>) {
                final id = (decoded['id'] ?? '').toString();
                if (id.isNotEmpty && !_seenStreamIds.add(id)) continue;
                final title = (decoded['title'] ?? '').toString();
                final body = (decoded['body'] ?? '').toString();
                final type = (decoded['type'] ?? 'update').toString();
                if (title.isNotEmpty && body.isNotEmpty) {
                  if (type == 'order') {
                    onOrderUpdate?.call();
                  }
                  await showLocalNotification(
                    title: title,
                    body: body,
                    type: type,
                  );
                }
              }
            } catch (_) {}
          }
        }
      } catch (_) {
        // Ignore stream disconnect when offline or switching servers.
      }
    }());
  }

  Future<void> showLocalNotification({
    required String title,
    required String body,
    String type = 'update',
  }) async {
    final now = DateTime.now();
    final last = _recentTitles[title];
    if (last != null && now.difference(last).inSeconds < 4) {
      return;
    }
    _recentTitles[title] = now;

    await _recordNotification(title: title, body: body, type: type);

    if (kIsWeb) return;
    try {
      final details = NotificationDetails(
        android: AndroidNotificationDetails(
          _channelId,
          _channelName,
          channelDescription: _channelDesc,
          importance: Importance.max,
          priority: Priority.max,
          playSound: true,
          enableVibration: true,
          visibility: NotificationVisibility.public,
          category: AndroidNotificationCategory.message,
          autoCancel: true,
          ticker: 'Savitri Sarees',
          icon: '@mipmap/ic_launcher',
        ),
        iOS: const DarwinNotificationDetails(
          presentAlert: true,
          presentBanner: true,
          presentList: true,
          presentBadge: true,
          presentSound: true,
        ),
      );
      await _localNotifications.show(_nextId++, title, body, details);
    } catch (e) {
      debugPrint('Failed to show local notification: $e');
    }
  }

  Future<void> notifyLoginSuccess(String? name) async {
    final greeting = (name != null && name.trim().isNotEmpty)
        ? 'Welcome back, ${name.trim()}!'
        : 'Welcome back!';
    await showLocalNotification(
      title: 'Login Successful',
      body: '$greeting Explore our latest handloom saree collections.',
      type: 'auth',
    );
  }

  Future<void> notifyRegisterSuccess(String? name) async {
    final greeting = (name != null && name.trim().isNotEmpty)
        ? 'Welcome, ${name.trim()}!'
        : 'Welcome to Savitri Sarees!';
    await showLocalNotification(
      title: 'Account Created Successfully',
      body: '$greeting Your handloom shopping account is ready.',
      type: 'auth',
    );
  }

  Future<void> notifyOrderPlaced(String orderId, int totalAmount) async {
    final amountText = totalAmount > 0 ? ' (₹$totalAmount)' : '';
    await showLocalNotification(
      title: 'Order Placed Successfully',
      body:
          'Your order #$orderId$amountText is confirmed and being prepared.',
      type: 'order',
    );
  }

  Future<void> notifyOrderStatusChanged(String orderId, String status) async {
    await showLocalNotification(
      title: 'Order #$orderId Update',
      body: 'Your order status is now ${status.toUpperCase()}.',
      type: 'order',
    );
  }

  Future<void> markAllRead() async {
    if (_notifications.every((n) => n.read)) return;
    _notifications = _notifications
        .map((n) => n.copyWith(read: true))
        .toList(growable: false);
    await _persistNotifications();
    notifyListeners();
  }

  Future<void> removeNotification(String id) async {
    final next = _notifications
        .where((n) => n.id != id)
        .toList(growable: false);
    if (next.length == _notifications.length) return;
    _notifications = next;
    await _persistNotifications();
    notifyListeners();
  }

  Future<void> clearAll() async {
    _notifications = [];
    await _persistNotifications();
    notifyListeners();
  }

  Future<void> _recordNotification({
    required String title,
    required String body,
    required String type,
  }) async {
    final entry = AppNotification(
      id: DateTime.now().microsecondsSinceEpoch.toString(),
      title: title,
      body: body,
      type: type,
      createdAt: DateTime.now(),
    );
    _notifications = [entry, ..._notifications].take(30).toList();
    await _persistNotifications();
    notifyListeners();
  }

  Future<void> _loadStoredNotifications() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_storageKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is List) {
          _notifications = decoded
              .whereType<Map<String, dynamic>>()
              .map(AppNotification.fromJson)
              .toList();
          notifyListeners();
        }
      }
    } catch (_) {}
  }

  Future<void> _persistNotifications() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
        _storageKey,
        jsonEncode(_notifications.map((n) => n.toJson()).toList()),
      );
    } catch (_) {}
  }
}
