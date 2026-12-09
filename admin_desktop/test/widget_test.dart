import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:savitri_saree_admin/theme/admin_theme.dart';

void main() {
  testWidgets('AdminTheme renders MaterialApp', (WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AdminTheme.lightTheme,
        home: const Scaffold(body: Text('Savitri Saree Admin')),
      ),
    );
    expect(find.text('Savitri Saree Admin'), findsOneWidget);
  });
}
