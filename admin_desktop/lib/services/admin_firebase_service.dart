import 'dart:typed_data';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_storage/firebase_storage.dart';

import '../models/admin_models.dart';

class AdminFirebaseService {
  final FirebaseAuth _auth = FirebaseAuth.instance;
  final FirebaseFirestore _db = FirebaseFirestore.instance;
  final FirebaseStorage _storage = FirebaseStorage.instance;

  Stream<User?> get authStateChanges => _auth.authStateChanges();
  User? get currentUser => _auth.currentUser;

  Future<void> signIn(String email, String password) async {
    await _auth.signInWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
  }

  Future<void> signOut() => _auth.signOut();

  Stream<List<AdminProduct>> watchProducts() {
    return _db
        .collection('products')
        .orderBy('createdAt', descending: true)
        .snapshots()
        .map((s) => s.docs.map(AdminProduct.fromDoc).toList());
  }

  Stream<List<AdminOrder>> watchOrders() {
    return _db
        .collection('orders')
        .orderBy('createdAt', descending: true)
        .snapshots()
        .map((s) => s.docs.map(AdminOrder.fromDoc).toList());
  }

  Stream<List<AdminCustomer>> watchCustomers() {
    return _db
        .collection('users')
        .snapshots()
        .map((s) => s.docs.map(AdminCustomer.fromDoc).toList());
  }

  Stream<List<AdminOffer>> watchOffers() {
    return _db
        .collection('offers')
        .snapshots()
        .map((s) => s.docs.map(AdminOffer.fromDoc).toList());
  }

  Stream<List<AdminBanner>> watchBanners() {
    return _db
        .collection('banners')
        .snapshots()
        .map((s) => s.docs.map(AdminBanner.fromDoc).toList());
  }

  Future<List<String>> uploadProductImages({
    required String productId,
    required List<Uint8List> files,
    required List<String> fileNames,
  }) async {
    final urls = <String>[];
    for (var i = 0; i < files.length; i++) {
      final name = '${DateTime.now().millisecondsSinceEpoch}_${fileNames[i]}';
      final ref = _storage.ref('products/$productId/$name');
      await ref.putData(files[i]);
      urls.add(await ref.getDownloadURL());
    }
    return urls;
  }

  Future<void> saveProduct(AdminProduct product, {bool isNew = false}) async {
    final docRef = isNew
        ? _db.collection('products').doc()
        : _db.collection('products').doc(product.id);
    await docRef.set(product.toMap(), SetOptions(merge: true));
  }

  Future<void> toggleProductEnabled(String id, bool enabled) {
    return _db.collection('products').doc(id).update({'enabled': enabled});
  }

  Future<void> deleteProduct(String id) {
    return _db.collection('products').doc(id).delete();
  }

  Future<void> updateOrderStatus({
    required String orderId,
    required String status,
    String? customerEmail,
  }) async {
    await _db.collection('orders').doc(orderId).update({
      'status': status,
      'updatedAt': FieldValue.serverTimestamp(),
    });
    await sendNotification(
      targetType: 'order',
      customerEmail: customerEmail,
      orderId: orderId,
      title: 'Order #$orderId Update',
      body: 'Your order status is now ${status.toUpperCase()}.',
    );
  }

  Future<void> createOffer({
    required String code,
    required String title,
    required double discountPercent,
  }) {
    return _db.collection('offers').add({
      'code': code.trim().toUpperCase(),
      'title': title.trim(),
      'discountPercent': discountPercent,
      'active': true,
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  Future<void> toggleOffer(String id, bool active) {
    return _db.collection('offers').doc(id).update({'active': active});
  }

  Future<void> deleteOffer(String id) {
    return _db.collection('offers').doc(id).delete();
  }

  Future<void> createBanner({
    required String title,
    required String imageUrl,
    required String category,
  }) {
    return _db.collection('banners').add({
      'title': title.trim(),
      'imageUrl': imageUrl.trim(),
      'category': category.trim(),
      'active': true,
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  Future<void> toggleBanner(String id, bool active) {
    return _db.collection('banners').doc(id).update({'active': active});
  }

  Future<void> deleteBanner(String id) {
    return _db.collection('banners').doc(id).delete();
  }

  /// Writes a notification request to Firestore `notifications` collection.
  /// Cloud Functions (`onNotificationCreated`) dispatches FCM to the target(s).
  Future<void> sendNotification({
    required String targetType, // 'all', 'customer', 'order'
    String? customerEmail,
    String? orderId,
    required String title,
    required String body,
  }) {
    return _db.collection('notifications').add({
      'targetType': targetType,
      if (customerEmail != null && customerEmail.isNotEmpty)
        'customerEmail': customerEmail,
      if (orderId != null && orderId.isNotEmpty) 'orderId': orderId,
      'title': title.trim(),
      'body': body.trim(),
      'status': 'queued',
      'createdAt': FieldValue.serverTimestamp(),
    });
  }
}

