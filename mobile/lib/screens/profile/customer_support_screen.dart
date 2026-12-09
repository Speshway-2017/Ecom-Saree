import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_theme.dart';

class CustomerSupportScreen extends StatefulWidget {
  const CustomerSupportScreen({super.key});

  @override
  State<CustomerSupportScreen> createState() => _CustomerSupportScreenState();
}

class _CustomerSupportScreenState extends State<CustomerSupportScreen> {
  final _subjectCtrl = TextEditingController();
  final _messageCtrl = TextEditingController();

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _messageCtrl.dispose();
    super.dispose();
  }

  void _copy(String value, String label) {
    Clipboard.setData(ClipboardData(text: value));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('$label copied: $value')),
    );
  }

  void _submitInquiry() {
    if (_subjectCtrl.text.trim().isEmpty || _messageCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please enter both a subject and a message.'),
        ),
      );
      return;
    }
    _subjectCtrl.clear();
    _messageCtrl.clear();
    FocusScope.of(context).unfocus();
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Your support request has been noted. Our team will reply within 24 hours.',
        ),
      ),
    );
  }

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
          'Customer Support',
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
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF3E141B), Color(0xFF5C1724)],
              ),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 26,
                  backgroundColor: AppTheme.secondary.withValues(alpha: 0.2),
                  child: const Icon(
                    Icons.support_agent_outlined,
                    color: AppTheme.secondary,
                    size: 28,
                  ),
                ),
                const SizedBox(width: 14),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Savitri Care Desk',
                        style: TextStyle(
                          fontFamily: 'Georgia',
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                          color: Colors.white,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Mon – Sat • 9:30 AM to 7:00 PM IST',
                        style: TextStyle(color: Colors.white70, fontSize: 12.5),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Material(
            color: AppTheme.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(18),
              side: const BorderSide(color: AppTheme.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(
                    Icons.email_outlined,
                    color: AppTheme.primary,
                  ),
                  title: const Text(
                    'Email Support',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                  subtitle: const Text('contact@savitrisarees.com'),
                  trailing: IconButton(
                    tooltip: 'Copy email',
                    icon: const Icon(Icons.copy_outlined, size: 18),
                    onPressed: () =>
                        _copy('contact@savitrisarees.com', 'Support email'),
                  ),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(
                    Icons.phone_outlined,
                    color: AppTheme.primary,
                  ),
                  title: const Text(
                    'Phone & WhatsApp',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                  subtitle: const Text('+91 98765 43210'),
                  trailing: IconButton(
                    tooltip: 'Copy phone',
                    icon: const Icon(Icons.copy_outlined, size: 18),
                    onPressed: () => _copy('+91 98765 43210', 'Support phone'),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppTheme.surface,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppTheme.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Send an Inquiry',
                  style: TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 15.5,
                    color: AppTheme.textDark,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _subjectCtrl,
                  decoration: InputDecoration(
                    hintText: 'Subject (e.g. Order delivery query)',
                    filled: true,
                    fillColor: AppTheme.background,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(color: AppTheme.border),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(color: AppTheme.border),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _messageCtrl,
                  maxLines: 4,
                  decoration: InputDecoration(
                    hintText: 'Describe how we can help you...',
                    filled: true,
                    fillColor: AppTheme.background,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(color: AppTheme.border),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(color: AppTheme.border),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  height: 48,
                  child: ElevatedButton(
                    onPressed: _submitInquiry,
                    child: const Text('Submit Inquiry'),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Material(
            color: AppTheme.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(18),
              side: const BorderSide(color: AppTheme.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: const Column(
              children: [
                ExpansionTile(
                  title: Text(
                    'How long does delivery take?',
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  childrenPadding: EdgeInsets.fromLTRB(16, 0, 16, 14),
                  children: [
                    Text(
                      'All orders ship with complimentary pan-India delivery and typically arrive within 5–6 business days.',
                      style: TextStyle(color: AppTheme.muted, fontSize: 13),
                    ),
                  ],
                ),
                Divider(height: 1),
                ExpansionTile(
                  title: Text(
                    'What is your return & exchange policy?',
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  childrenPadding: EdgeInsets.fromLTRB(16, 0, 16, 14),
                  children: [
                    Text(
                      'We offer easy 7-day returns and exchanges for unused sarees in their original packaging with tags intact.',
                      style: TextStyle(color: AppTheme.muted, fontSize: 13),
                    ),
                  ],
                ),
                Divider(height: 1),
                ExpansionTile(
                  title: Text(
                    'How do I track my order?',
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  childrenPadding: EdgeInsets.fromLTRB(16, 0, 16, 14),
                  children: [
                    Text(
                      'Open the Orders tab and tap any order to view its live status, tracking ID, and delivery progress.',
                      style: TextStyle(color: AppTheme.muted, fontSize: 13),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

