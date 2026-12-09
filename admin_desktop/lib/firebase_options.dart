import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;

/// Shared Firebase project (`savitri-sarees`) configuration for the
/// Windows Admin Desktop application.
class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return windows;
    switch (defaultTargetPlatform) {
      case TargetPlatform.windows:
        return windows;
      default:
        return windows;
    }
  }

  static const FirebaseOptions windows = FirebaseOptions(
    apiKey: 'AIzaSyCpxcfOsyXCGZJpzj8Gzp3QZTN89mNsd0U',
    appId: '1:863184101673:android:ce0f9d725ef840659c9738',
    messagingSenderId: '863184101673',
    projectId: 'savitri-sarees',
    storageBucket: 'savitri-sarees.firebasestorage.app',
  );
}

