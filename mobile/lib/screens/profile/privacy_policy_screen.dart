import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';

class PrivacyPolicyScreen extends StatelessWidget {
  const PrivacyPolicyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        backgroundColor: AppTheme.background,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.chevron_left, size: 28),
          onPressed: () => Navigator.of(context).pop(),
        ),
        titleSpacing: 0,
        title: const Text(
          'Privacy Policy & Terms',
          style: TextStyle(
            fontFamily: 'Georgia',
            fontSize: 19,
            fontWeight: FontWeight.bold,
            color: AppTheme.textDark,
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          _sectionCard(
            icon: Icons.privacy_tip_outlined,
            title: 'Privacy Policy',
            items: const [
              (
                'Information We Collect',
                'Savitri Saree Mandir collects only the details needed to process and deliver your orders: your name, email address, phone number, and shipping address.',
              ),
              (
                'How We Use Your Information',
                'Your details are used solely for order fulfillment, delivery updates, customer support, and optional festive notifications.',
              ),
              (
                'Data Security & Account Deletion',
                'We never sell your personal information to third parties. You can update your personal details or permanently delete your account anytime from the Profile screen.',
              ),
            ],
          ),
          const SizedBox(height: 16),
          _sectionCard(
            icon: Icons.gavel_outlined,
            title: 'Terms & Conditions',
            items: const [
              (
                'Authentic Handloom Craftsmanship',
                'All sarees are authentic handloom creations. Subtle variations in weave, zari, or shade under lighting are natural hallmarks of handcrafted textiles.',
              ),
              (
                'Orders & Pricing',
                'All prices are listed in INR and include applicable taxes. Orders are confirmed once placed and can be tracked live in the Orders tab.',
              ),
              (
                'Shipping & Returns',
                'We provide complimentary pan-India delivery within 5–6 business days and easy 7-day returns or exchanges on unused sarees with original tags intact.',
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _sectionCard({
    required IconData icon,
    required String title,
    required List<(String, String)> items,
  }) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: AppTheme.primary.withValues(alpha: 0.1),
                child: Icon(icon, color: AppTheme.primary, size: 20),
              ),
              const SizedBox(width: 10),
              Text(
                title,
                style: const TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 17,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textDark,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          for (var i = 0; i < items.length; i++) ...[
            if (i > 0) const Divider(height: 22),
            Text(
              items[i].$1,
              style: const TextStyle(
                fontWeight: FontWeight.w600,
                fontSize: 14,
                color: AppTheme.textDark,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              items[i].$2,
              style: const TextStyle(
                fontSize: 13,
                height: 1.45,
                color: AppTheme.muted,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

