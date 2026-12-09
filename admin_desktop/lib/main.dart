import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'firebase_options.dart';
import 'screens/admin_login_screen.dart';
import 'screens/admin_shell.dart';
import 'services/admin_firebase_service.dart';
import 'theme/admin_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(
    options: DefaultFirebaseOptions.currentPlatform,
  );
  runApp(const SavitriAdminApp());
}

class SavitriAdminApp extends StatefulWidget {
  const SavitriAdminApp({super.key});

  @override
  State<SavitriAdminApp> createState() => _SavitriAdminAppState();
}

class _SavitriAdminAppState extends State<SavitriAdminApp> {
  final AdminFirebaseService _service = AdminFirebaseService();

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Savitri Saree — Admin Dashboard',
      debugShowCheckedModeBanner: false,
      theme: AdminTheme.lightTheme,
      home: StreamBuilder<User?>(
        stream: _service.authStateChanges,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            );
          }
          if (snapshot.data != null) {
            return AdminShell(service: _service);
          }
          return AdminLoginScreen(service: _service);
        },
      ),
    );
  }
}
