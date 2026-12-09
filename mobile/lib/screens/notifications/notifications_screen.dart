import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/store_provider.dart';
import '../../services/notification_service.dart';

class NotificationsScreen extends StatefulWidget {
  final StoreProvider storeProvider;
  final VoidCallback onOpenOrders;

  const NotificationsScreen({
    super.key,
    required this.storeProvider,
    required this.onOpenOrders,
  });

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      NotificationService.instance.markAllRead();
    });
  }

  IconData _iconForType(String type) {
    switch (type) {
      case 'auth':
        return Icons.verified_user_outlined;
      case 'order':
        return Icons.local_shipping_outlined;
      default:
        return Icons.notifications_active_outlined;
    }
  }

  String _formatTime(DateTime dt) {
    final diff = DateTime.now().difference(dt);
    if (diff.inMinutes < 1) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    return '${dt.day}/${dt.month}/${dt.year}';
  }

  @override
  Widget build(BuildContext context) {
    final orders = widget.storeProvider.orders;

    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        backgroundColor: AppTheme.background,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.chevron_left, size: 26),
          onPressed: () => Navigator.of(context).pop(),
        ),
        titleSpacing: 0,
        title: const Text(
          'Notifications',
          style: TextStyle(
            fontFamily: 'Georgia',
            fontSize: 19,
            fontWeight: FontWeight.bold,
            color: AppTheme.textDark,
          ),
        ),
        actions: [
          ListenableBuilder(
            listenable: NotificationService.instance,
            builder: (context, _) {
              if (NotificationService.instance.notifications.isEmpty) {
                return const SizedBox.shrink();
              }
              return TextButton(
                onPressed: NotificationService.instance.clearAll,
                child: const Text(
                  'Clear',
                  style: TextStyle(color: AppTheme.primary),
                ),
              );
            },
          ),
        ],
      ),
      body: ListenableBuilder(
        listenable: NotificationService.instance,
        builder: (context, _) {
          final items = NotificationService.instance.notifications;

          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
            children: [
              if (items.isNotEmpty) ...[
                for (final item in items) ...[
                  _notificationCard(
                    icon: _iconForType(item.type),
                    iconBg: AppTheme.primary.withValues(alpha: 0.1),
                    title: item.title,
                    subtitle: '${item.body}\n${_formatTime(item.createdAt)}',
                    onTap: item.type == 'order'
                        ? () {
                            Navigator.of(context).pop();
                            widget.onOpenOrders();
                          }
                        : null,
                  ),
                  const SizedBox(height: 10),
                ],
              ],
              if (orders.isNotEmpty) ...[
                _notificationCard(
                  icon: Icons.local_shipping_outlined,
                  iconBg: AppTheme.primary.withValues(alpha: 0.1),
                  title: 'Order #${orders.first.id}',
                  subtitle:
                      'Status: ${orders.first.status.toUpperCase()} • Tap to view order history',
                  onTap: () {
                    Navigator.of(context).pop();
                    widget.onOpenOrders();
                  },
                ),
                const SizedBox(height: 10),
              ],
              _notificationCard(
                icon: Icons.local_offer_outlined,
                iconBg: AppTheme.secondary.withValues(alpha: 0.22),
                title: 'Festive Offer: 10% OFF',
                subtitle: 'Use code SAVITRI10 in your cart for 10% savings.',
              ),
              const SizedBox(height: 10),
              _notificationCard(
                icon: Icons.verified_outlined,
                iconBg: const Color(0xFFDCFCE7),
                iconColor: const Color(0xFF15803D),
                title: 'Free Pan-India Shipping',
                subtitle:
                    'Enjoy complimentary doorstep delivery within 5–6 business days on every saree.',
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _notificationCard({
    required IconData icon,
    required Color iconBg,
    Color iconColor = AppTheme.primary,
    required String title,
    required String subtitle,
    VoidCallback? onTap,
  }) {
    return Material(
      color: AppTheme.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: AppTheme.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: ListTile(
        onTap: onTap,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 14,
          vertical: 6,
        ),
        leading: CircleAvatar(
          backgroundColor: iconBg,
          child: Icon(icon, color: iconColor, size: 20),
        ),
        title: Text(
          title,
          style: const TextStyle(
            fontWeight: FontWeight.w600,
            fontSize: 14.5,
            color: AppTheme.textDark,
          ),
        ),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 3),
          child: Text(
            subtitle,
            style: const TextStyle(fontSize: 12.5, color: AppTheme.muted),
          ),
        ),
        trailing: onTap != null
            ? const Icon(Icons.chevron_right, color: AppTheme.muted)
            : null,
      ),
    );
  }
}
