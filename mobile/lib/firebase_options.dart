import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;

/// Firebase configuration generated from `google-services.json` (Android)
/// and `GoogleService-Info.plist` (iOS) for project `savitri-sarees`.
class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) {
      throw UnsupportedError(
        'DefaultFirebaseOptions have not been configured for web.',
      );
    }
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      case TargetPlatform.iOS:
        return ios;
      default:
        throw UnsupportedError(
          'DefaultFirebaseOptions are not supported for this platform.',
        );
    }
  }

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyCpxcfOsyXCGZJpzj8Gzp3QZTN89mNsd0U',
    appId: '1:863184101673:android:ce0f9d725ef840659c9738',
    messagingSenderId: '863184101673',
    projectId: 'savitri-sarees',
    storageBucket: 'savitri-sarees.firebasestorage.app',
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'AIzaSyAZqou04UwljwmjQf3XeXMItC240LrivqE',
    appId: '1:863184101673:ios:bf6cecc49c6f8c8f9c9738',
    messagingSenderId: '863184101673',
    projectId: 'savitri-sarees',
    storageBucket: 'savitri-sarees.firebasestorage.app',
    iosBundleId: 'com.speshway.saree',
  );
}

