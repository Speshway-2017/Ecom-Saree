import 'package:firebase_analytics/firebase_analytics.dart';

/// Wraps Firebase Analytics for key customer e-commerce events.
class AnalyticsService {
  AnalyticsService._();

  static final AnalyticsService instance = AnalyticsService._();

  FirebaseAnalytics? get _analytics {
    try {
      return FirebaseAnalytics.instance;
    } catch (_) {
      return null;
    }
  }

  Future<void> logLogin() async {
    try {
      await _analytics?.logLogin(loginMethod: 'email');
    } catch (_) {}
  }

  Future<void> logSignUp() async {
    try {
      await _analytics?.logSignUp(signUpMethod: 'email');
    } catch (_) {}
  }

  Future<void> logPurchase({
    required String orderId,
    required double total,
  }) async {
    try {
      await _analytics?.logPurchase(
        transactionId: orderId,
        currency: 'INR',
        value: total,
      );
    } catch (_) {}
  }
}

