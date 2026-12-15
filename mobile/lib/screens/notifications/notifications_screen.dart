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
  final Set<String> _dismissedStaticKeys = {};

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
        centerTitle: false,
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
              final hasItems =
                  NotificationService.instance.notifications.isNotEmpty;
              final hasUnread = NotificationService.instance.unreadCount > 0;
              if (!hasItems) {
                return const SizedBox.shrink();
              }
              return Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextButton(
                    onPressed: hasUnread
                        ? NotificationService.instance.markAllRead
                        : null,
                    child: Text(
                      'Read all',
                      style: TextStyle(
                        color: hasUnread
                            ? AppTheme.primary
                            : AppTheme.textMuted,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: NotificationService.instance.clearAll,
                    child: const Text(
                      'Clear',
                      style: TextStyle(color: AppTheme.muted),
                    ),
                  ),
                ],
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
                  _swipeableNotification(
                    dismissKey: ValueKey('notif_${item.id}'),
                    onDismissed: () =>
                        NotificationService.instance.removeNotification(item.id),
                    child: _notificationCard(
                      icon: _iconForType(item.type),
                      iconBg: AppTheme.primary.withValues(alpha: 0.1),
                      title: item.title,
                      subtitle: '${item.body}\n${_formatTime(item.createdAt)}',
                      unread: !item.read,
                      onTap: item.type == 'order'
                          ? () {
                              Navigator.of(context).pop();
                              widget.onOpenOrders();
                            }
                          : null,
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
              ],
              if (orders.isNotEmpty &&
                  !_dismissedStaticKeys.contains('latest_order')) ...[
                _swipeableNotification(
                  dismissKey: const ValueKey('static_latest_order'),
                  onDismissed: () => setState(
                    () => _dismissedStaticKeys.add('latest_order'),
                  ),
                  child: _notificationCard(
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
                ),
                const SizedBox(height: 10),
              ],
              if (!_dismissedStaticKeys.contains('festive_offer')) ...[
                _swipeableNotification(
                  dismissKey: const ValueKey('static_festive_offer'),
                  onDismissed: () => setState(
                    () => _dismissedStaticKeys.add('festive_offer'),
                  ),
                  child: _notificationCard(
                    icon: Icons.local_offer_outlined,
                    iconBg: AppTheme.secondary.withValues(alpha: 0.22),
                    title: 'Festive Offer: 10% OFF',
                    subtitle: 'Use code SAVITRI10 in your cart for 10% savings.',
                  ),
                ),
                const SizedBox(height: 10),
              ],
              if (!_dismissedStaticKeys.contains('free_shipping'))
                _swipeableNotification(
                  dismissKey: const ValueKey('static_free_shipping'),
                  onDismissed: () => setState(
                    () => _dismissedStaticKeys.add('free_shipping'),
                  ),
                  child: _notificationCard(
                    icon: Icons.verified_outlined,
                    iconBg: const Color(0xFFDCFCE7),
                    iconColor: const Color(0xFF15803D),
                    title: 'Free Pan-India Shipping',
                    subtitle:
                        'Enjoy complimentary doorstep delivery within 5–6 business days on every saree.',
                  ),
                ),
            ],
          );
        },
      ),
    );
  }

  Widget _swipeableNotification({
    required Key dismissKey,
    required VoidCallback onDismissed,
    required Widget child,
  }) {
    return Dismissible(
      key: dismissKey,
      direction: DismissDirection.endToStart,
      onDismissed: (_) => onDismissed(),
      background: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        decoration: BoxDecoration(
          color: AppTheme.error.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppTheme.error.withValues(alpha: 0.35)),
        ),
        child: const Row(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            Text(
              'Remove',
              style: TextStyle(
                color: AppTheme.error,
                fontWeight: FontWeight.w600,
              ),
            ),
            SizedBox(width: 8),
            Icon(Icons.delete_outline, color: AppTheme.error, size: 20),
          ],
        ),
      ),
      child: child,
    );
  }

  Widget _notificationCard({
    required IconData icon,
    required Color iconBg,
    Color iconColor = AppTheme.primary,
    required String title,
    required String subtitle,
    bool unread = false,
    VoidCallback? onTap,
  }) {
    return Material(
      color: unread
          ? AppTheme.primary.withValues(alpha: 0.04)
          : AppTheme.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: unread
              ? AppTheme.primary.withValues(alpha: 0.35)
              : AppTheme.border,
        ),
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
        title: Row(
          children: [
            Expanded(
              child: Text(
                title,
                style: const TextStyle(
                  fontWeight: FontWeight.w600,
                  fontSize: 14.5,
                  color: AppTheme.textDark,
                ),
              ),
            ),
            if (unread)
              Container(
                width: 8,
                height: 8,
                margin: const EdgeInsets.only(left: 6),
                decoration: const BoxDecoration(
                  color: AppTheme.primary,
                  shape: BoxShape.circle,
                ),
              ),
          ],
        ),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 3),
          child: Text(
            subtitle,
            style: const TextStyle(fontSize: 12.5, color: AppTheme.muted),
          ),
        ),
      ),
    );
  }
}
