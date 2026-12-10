import 'package:flutter/material.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/order.dart';
import '../../providers/store_provider.dart';

class TrackOrderScreen extends StatefulWidget {
  final StoreProvider storeProvider;

  const TrackOrderScreen({super.key, required this.storeProvider});

  @override
  State<TrackOrderScreen> createState() => _TrackOrderScreenState();
}

class _TrackOrderScreenState extends State<TrackOrderScreen> {
  final _controller = TextEditingController();
  bool _loading = false;
  String? _error;
  OrderModel? _trackedOrder;

  static const _stages = [
    ('placed', 'Order Placed', 'Confirmed and being packed'),
    ('dispatched', 'Dispatched', 'Handed over to courier partner'),
    ('in_transit', 'In Transit', 'On the way to your city'),
    ('out_for_delivery', 'Out for Delivery', 'Arriving today'),
    ('delivered', 'Delivered', 'Delivered safely'),
  ];

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  int _stageIndex(String status) {
    final s = status.toLowerCase().trim();
    if (s == 'delivered') return 4;
    if (s == 'out_for_delivery') return 3;
    if (s == 'in_transit' || s == 'shipped') return 2;
    if (s == 'dispatched') return 1;
    return 0;
  }

  Future<void> _track(String rawId) async {
    final trackingId = rawId.trim();
    if (trackingId.isEmpty) {
      setState(() => _error = 'Please enter a Tracking ID');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final res = await ApiClient().get(
        '/api/orders/track/${Uri.encodeComponent(trackingId)}',
      );
      if (res is Map<String, dynamic>) {
        setState(() => _trackedOrder = OrderModel.fromJson(res));
      } else {
        setState(() => _error = 'Order not found for "$trackingId"');
      }
    } on ApiException catch (e) {
      setState(() {
        _trackedOrder = null;
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _trackedOrder = null;
        _error = 'Unable to track order right now.';
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final recentOrders = widget.storeProvider.orders
        .where((o) => (o.trackingId ?? '').trim().isNotEmpty)
        .take(5)
        .toList();

    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: const Text('Track Order')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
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
                  'Enter Tracking ID',
                  style: TextStyle(
                    fontFamily: 'Georgia',
                    fontSize: 17,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textDark,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Check live delivery status using your order tracking number.',
                  style: TextStyle(fontSize: 12.5, color: AppTheme.muted),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _controller,
                  textInputAction: TextInputAction.search,
                  onSubmitted: _track,
                  decoration: InputDecoration(
                    hintText: 'e.g. 384559702376',
                    prefixIcon: const Icon(
                      Icons.local_shipping_outlined,
                      color: AppTheme.primary,
                      size: 20,
                    ),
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
                const SizedBox(height: 12),
                ElevatedButton.icon(
                  onPressed: _loading ? null : () => _track(_controller.text),
                  icon: _loading
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Icon(Icons.search, size: 18),
                  label: Text(_loading ? 'Tracking...' : 'Track Order'),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Text(
                    _error!,
                    style: const TextStyle(color: AppTheme.error, fontSize: 13),
                  ),
                ],
              ],
            ),
          ),
          if (_trackedOrder != null) ...[
            const SizedBox(height: 16),
            _buildResultCard(_trackedOrder!),
          ],
          if (recentOrders.isNotEmpty) ...[
            const SizedBox(height: 18),
            const Text(
              'Your Recent Tracking IDs',
              style: TextStyle(
                fontFamily: 'Georgia',
                fontSize: 15,
                fontWeight: FontWeight.bold,
                color: AppTheme.textDark,
              ),
            ),
            const SizedBox(height: 10),
            for (final order in recentOrders)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                color: AppTheme.surface,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                  side: const BorderSide(color: AppTheme.border),
                ),
                child: ListTile(
                  leading: const Icon(
                    Icons.qr_code_2,
                    color: AppTheme.primary,
                  ),
                  title: Text(
                    order.trackingId!,
                    style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 14,
                    ),
                  ),
                  subtitle: Text(
                    '${order.summaryTitle} • ${order.status.toUpperCase()}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: AppTheme.muted),
                  ),
                  trailing: const Icon(Icons.chevron_right, color: AppTheme.muted),
                  onTap: () {
                    _controller.text = order.trackingId!;
                    _track(order.trackingId!);
                  },
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildResultCard(OrderModel order) {
    final isCancelled = order.status.toLowerCase() == 'cancelled';
    final currentIdx = _stageIndex(order.status);

    return Container(
      padding: const EdgeInsets.all(16),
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
              Expanded(
                child: Text(
                  'Order #${order.id}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: 'Georgia',
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: (isCancelled ? AppTheme.error : AppTheme.primary)
                      .withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  order.status.toUpperCase(),
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: isCancelled ? AppTheme.error : AppTheme.primary,
                  ),
                ),
              ),
            ],
          ),
          if ((order.trackingId ?? '').isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              'Tracking ID: ${order.trackingId}',
              style: const TextStyle(fontSize: 12.5, color: AppTheme.muted),
            ),
          ],
          const Divider(height: 22),
          if (isCancelled)
            const Row(
              children: [
                Icon(Icons.cancel_outlined, color: AppTheme.error),
                SizedBox(width: 8),
                Text(
                  'This order has been cancelled.',
                  style: TextStyle(
                    color: AppTheme.error,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            )
          else
            Column(
              children: List.generate(_stages.length, (i) {
                final stage = _stages[i];
                final done = i <= currentIdx;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        done
                            ? Icons.check_circle
                            : Icons.radio_button_unchecked,
                        size: 20,
                        color: done ? AppTheme.primary : AppTheme.muted,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              stage.$2,
                              style: TextStyle(
                                fontWeight: FontWeight.w600,
                                fontSize: 13.5,
                                color: done
                                    ? AppTheme.textDark
                                    : AppTheme.muted,
                              ),
                            ),
                            Text(
                              stage.$3,
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppTheme.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              }),
            ),
        ],
      ),
    );
  }
}

