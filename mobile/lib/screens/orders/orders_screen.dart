import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';

import '../../core/config/api_config.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/order.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';
import '../../widgets/cached_saree_image.dart';
import '../profile/customer_support_screen.dart';
import 'invoice_preview_screen.dart';

class OrdersScreen extends StatefulWidget {
  final StoreProvider storeProvider;
  final AuthProvider authProvider;
  final VoidCallback onBackToHome;

  const OrdersScreen({
    super.key,
    required this.storeProvider,
    required this.authProvider,
    required this.onBackToHome,
  });

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  late final Razorpay _razorpay;
  String _query = '';
  String _statusFilter = 'all';
  OrderModel? _payingOrder;

  @override
  void initState() {
    super.initState();
    _razorpay = Razorpay();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _handlePaymentSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _handlePaymentError);
  }

  @override
  void dispose() {
    _razorpay.clear();
    _searchCtrl.dispose();
    super.dispose();
  }

  bool _canPayNow(OrderModel order) {
    final status = order.status.toLowerCase();
    return order.isCashOnDelivery &&
        !order.isPaid &&
        status != 'cancelled' &&
        status != 'delivered' &&
        order.total > 0;
  }

  Future<void> _startPayNow(OrderModel order) async {
    final token = widget.authProvider.token;
    if (token == null || token.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please login to pay online')),
      );
      return;
    }
    setState(() => _payingOrder = order);
    try {
      final api = ApiClient();
      String keyId = 'rzp_test_TZpuTmnp4m79jk';
      try {
        final keyRes = await api.get('/api/payments/get-key', token: token);
        if (keyRes is Map<String, dynamic> &&
            keyRes['key_id'] != null &&
            keyRes['key_id'].toString().trim().isNotEmpty) {
          keyId = keyRes['key_id'].toString().trim();
        }
      } catch (_) {}

      final orderRes = await api.post(
        '/api/payments/create-order',
        token: token,
        body: {'amount': order.total, 'currency': 'INR'},
      );
      final razorpayOrderId =
          orderRes is Map<String, dynamic> ? orderRes['id']?.toString() : null;
      if (razorpayOrderId == null || razorpayOrderId.isEmpty) {
        throw const ApiException('Failed to create Razorpay order.');
      }

      _razorpay.open({
        'key': keyId,
        'amount': order.total * 100,
        'currency': 'INR',
        'name': 'Savitri Saree Mandir',
        'order_id': razorpayOrderId,
        'description': 'Payment for Order #${order.id}',
        'retry': {'enabled': true, 'max_count': 1},
        'theme': {'color': '#5C1724'},
        'prefill': {
          'contact': order.shippingAddress?.phone ??
              widget.authProvider.user?.phone ??
              '',
          'email': order.shippingAddress?.email ??
              widget.authProvider.user?.email ??
              '',
        },
        'config': {
          'display': {
            'hide': [
              {'method': 'upi', 'flows': ['intent']},
            ],
          },
        },
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _payingOrder = null);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString())),
      );
    }
  }

  Future<void> _handlePaymentSuccess(PaymentSuccessResponse response) async {
    final target = _payingOrder;
    if (target == null) return;
    try {
      final token = widget.authProvider.token;
      if (token != null && token.isNotEmpty) {
        final api = ApiClient();
        await api.post(
          '/api/payments/verify-payment',
          token: token,
          body: {
            'razorpay_order_id': response.orderId,
            'razorpay_payment_id': response.paymentId,
            'razorpay_signature': response.signature,
          },
        );
        await api.put(
          '/api/orders/${target.id}/pay',
          token: token,
          body: {
            'razorpay_order_id': response.orderId,
            'razorpay_payment_id': response.paymentId,
            'razorpay_signature': response.signature,
          },
        );
      }
      await widget.storeProvider.refreshOrders();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Payment successful! Order updated to online paid.'),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Payment update failed: $e')),
      );
    } finally {
      if (mounted) setState(() => _payingOrder = null);
    }
  }

  void _handlePaymentError(PaymentFailureResponse response) {
    if (!mounted) return;
    setState(() => _payingOrder = null);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(response.message ?? 'Payment cancelled or failed'),
      ),
    );
  }

  String _expectedDeliveryLabel(OrderModel order) {
    final ts = order.createdAt ?? DateTime.now().millisecondsSinceEpoch;
    final date = DateTime.fromMillisecondsSinceEpoch(ts).add(
      const Duration(days: 5),
    );
    const months = [
      'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
      'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
    ];
    final day = date.day.toString().padLeft(2, '0');
    return '${months[date.month - 1]} $day';
  }

  String _statusSubtitle(OrderModel order) {
    switch (order.status.toLowerCase()) {
      case 'delivered':
        return 'Delivered • Thank you for shopping';
      case 'shipped':
        return 'Shipped • Out for delivery soon';
      case 'cancelled':
        return 'Cancelled';
      default:
        return 'Order Confirmed • Packing Saree';
    }
  }

  void _showOrderDetails(BuildContext context, OrderModel order) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => _OrderDetailScreen(
          order: order,
          storeProvider: widget.storeProvider,
          onPayNow: _canPayNow(order) ? () => _startPayNow(order) : null,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.authProvider.isAuthenticated) {
      return Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: AppTheme.border),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.04),
                  blurRadius: 14,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 72,
                  height: 72,
                  decoration: BoxDecoration(
                    color: AppTheme.primary.withValues(alpha: 0.08),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: AppTheme.secondary.withValues(alpha: 0.5),
                    ),
                  ),
                  child: const Icon(
                    Icons.inventory_2_outlined,
                    size: 34,
                    color: AppTheme.primary,
                  ),
                ),
                const SizedBox(height: 18),
                const Text(
                  'Sign In to View Your Orders',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontFamily: 'Georgia',
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textDark,
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Track live shipment updates, view past saree purchases, and manage your orders seamlessly.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 13.5,
                    height: 1.5,
                    color: AppTheme.muted,
                  ),
                ),
                const SizedBox(height: 24),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: ElevatedButton(
                    onPressed: () => Navigator.of(context).pushNamed('/login'),
                    style: ElevatedButton.styleFrom(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: const Text(
                      'Sign In',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  height: 46,
                  child: OutlinedButton(
                    onPressed: widget.onBackToHome,
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: AppTheme.border),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: const Text(
                      'Browse Sarees',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: AppTheme.textDark,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return ListenableBuilder(
      listenable: widget.storeProvider,
      builder: (context, _) {
        final orders = widget.storeProvider.orders;
        final filtered = orders.where((o) {
          if (_statusFilter != 'all' &&
              o.status.toLowerCase() != _statusFilter) {
            return false;
          }
          final q = _query.trim().toLowerCase();
          if (q.isEmpty) return true;
          return o.id.toLowerCase().contains(q) ||
              o.summaryTitle.toLowerCase().contains(q);
        }).toList();

        return RefreshIndicator(
          color: AppTheme.primary,
          onRefresh: widget.storeProvider.refreshOrders,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
            children: [
              Row(
                children: [
                  IconButton(
                    icon: const Icon(Icons.arrow_back),
                    onPressed: widget.onBackToHome,
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'ORDER HISTORY',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 0.4,
                        ),
                      ),
                      Text(
                        '${orders.length} ${orders.length == 1 ? 'order' : 'orders'} placed',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppTheme.muted,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _searchCtrl,
                      onChanged: (v) => setState(() => _query = v),
                      decoration: const InputDecoration(
                        hintText: 'Search your order here',
                        prefixIcon: Icon(Icons.search, size: 19),
                        contentPadding: EdgeInsets.symmetric(vertical: 10),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  PopupMenuButton<String>(
                    initialValue: _statusFilter,
                    onSelected: (v) => setState(() => _statusFilter = v),
                    child: Container(
                      height: 44,
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(
                        color: AppTheme.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppTheme.border),
                      ),
                      child: const Row(
                        children: [
                          Icon(Icons.filter_list, size: 16),
                          SizedBox(width: 4),
                          Text(
                            'Filters',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                    itemBuilder: (_) => const [
                      PopupMenuItem(value: 'all', child: Text('All Orders')),
                      PopupMenuItem(
                        value: 'confirmed',
                        child: Text('Confirmed'),
                      ),
                      PopupMenuItem(value: 'shipped', child: Text('Shipped')),
                      PopupMenuItem(
                        value: 'delivered',
                        child: Text('Delivered'),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (widget.storeProvider.loadingOrders && orders.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(32),
                  child: Center(
                    child: CircularProgressIndicator(color: AppTheme.primary),
                  ),
                )
              else if (filtered.isEmpty)
                Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    color: AppTheme.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppTheme.border),
                  ),
                  child: const Center(
                    child: Text(
                      'No orders found.',
                      style: TextStyle(color: AppTheme.muted),
                    ),
                  ),
                )
              else
                ...filtered.map((order) {
                  final imgUrl = ApiConfig.resolveMediaUrl(order.firstImage);
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: InkWell(
                      onTap: () => _showOrderDetails(context, order),
                      borderRadius: BorderRadius.circular(14),
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppTheme.surface,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: AppTheme.border),
                        ),
                        child: Row(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(10),
                              child: Container(
                                width: 52,
                                height: 52,
                                color: const Color(0xFFF3ECE4),
                                child: imgUrl.isEmpty
                                    ? const Icon(
                                        Icons.inventory_2_outlined,
                                        color: AppTheme.muted,
                                      )
                                    : CachedSareeImage(
                                        url: imgUrl,
                                        fit: BoxFit.cover,
                                        memCacheWidth: 240,
                                        errorWidget: const Icon(
                                          Icons.inventory_2_outlined,
                                          color: AppTheme.muted,
                                        ),
                                      ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    order.status.toLowerCase() == 'delivered'
                                        ? 'DELIVERED'
                                        : 'DELIVERY EXPECTED BY ${_expectedDeliveryLabel(order)}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold,
                                      color: AppTheme.textDark,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    _statusSubtitle(order),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      color: AppTheme.muted,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    order.summaryTitle,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            if (_canPayNow(order)) ...[
                              const SizedBox(width: 8),
                              ElevatedButton(
                                onPressed: _payingOrder?.id == order.id
                                    ? null
                                    : () => _startPayNow(order),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppTheme.primary,
                                  foregroundColor: Colors.white,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 6,
                                  ),
                                  minimumSize: Size.zero,
                                  tapTargetSize:
                                      MaterialTapTargetSize.shrinkWrap,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(20),
                                  ),
                                ),
                                child: Text(
                                  _payingOrder?.id == order.id
                                      ? '...'
                                      : 'Pay Now',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ],
                            const Icon(
                              Icons.chevron_right,
                              color: AppTheme.muted,
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }),
            ],
          ),
        );
      },
    );
  }
}


class _OrderDetailScreen extends StatelessWidget {
  final OrderModel order;
  final StoreProvider storeProvider;
  final VoidCallback? onPayNow;

  const _OrderDetailScreen({
    required this.order,
    required this.storeProvider,
    this.onPayNow,
  });

  int _statusStep(String status) {
    switch (status.toLowerCase()) {
      case 'dispatched':
      case 'shipped':
        return 1;
      case 'in_transit':
      case 'out_for_delivery':
        return 2;
      case 'delivered':
        return 3;
      default:
        return 0;
    }
  }

  String _formatDate(int? timestampMs) {
    if (timestampMs == null || timestampMs <= 0) return 'Recent Order';
    final dt = DateTime.fromMillisecondsSinceEpoch(timestampMs);
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return '${dt.day} ${months[dt.month - 1]} ${dt.year}';
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: storeProvider,
      builder: (context, _) {
        final currentOrder = storeProvider.orders.firstWhere(
          (o) => o.id == order.id,
          orElse: () => order,
        );
        return _buildDetail(context, currentOrder);
      },
    );
  }

  Widget _buildDetail(BuildContext context, OrderModel order) {
    final shortId =
        order.id.length > 8 ? order.id.substring(0, 8).toUpperCase() : order.id;
    final currentStep = _statusStep(order.status);
    final isCancelled = order.status.toLowerCase() == 'cancelled';
    const steps = [
      ('Order Placed', 'Confirmed and being carefully packed', Icons.receipt_long_outlined),
      ('Dispatched', 'Handed over to our courier partner', Icons.local_shipping_outlined),
      ('In Transit', 'On the way to your delivery city', Icons.route_outlined),
      ('Delivered', 'Handloom saree delivered safely', Icons.verified_outlined),
    ];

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
          'Order Details',
          style: TextStyle(
            fontFamily: 'Georgia',
            fontSize: 20,
            fontWeight: FontWeight.bold,
            color: AppTheme.textDark,
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          // Editorial Maroon & Gold Hero Order Summary
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF2B0D13), Color(0xFF5C1724)],
              ),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(
                color: AppTheme.secondary.withValues(alpha: 0.45),
              ),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF3E141B).withValues(alpha: 0.16),
                  blurRadius: 18,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'ORDER ID',
                          style: TextStyle(
                            color: AppTheme.secondary,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1.6,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '#$shortId',
                          style: const TextStyle(
                            fontFamily: 'Georgia',
                            fontSize: 22,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: (isCancelled
                                ? AppTheme.error
                                : AppTheme.secondary)
                            .withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: isCancelled
                              ? AppTheme.error
                              : AppTheme.secondary,
                        ),
                      ),
                      child: Text(
                        order.status.toUpperCase(),
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 0.8,
                          color: isCancelled ? Colors.white : AppTheme.secondary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    const Icon(
                      Icons.calendar_today_outlined,
                      size: 14,
                      color: Colors.white70,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      'Placed on ${_formatDate(order.createdAt)}',
                      style: const TextStyle(
                        color: Colors.white70,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                ),
                if (order.trackingId != null && order.trackingId!.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  InkWell(
                    onTap: () {
                      Clipboard.setData(ClipboardData(text: order.trackingId!));
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            'Tracking ID copied: ${order.trackingId}',
                          ),
                        ),
                      );
                    },
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: Colors.white12),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.qr_code_2_outlined,
                            size: 16,
                            color: AppTheme.secondary,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Tracking ID: ${order.trackingId}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ),
                          const Icon(
                            Icons.copy_outlined,
                            size: 15,
                            color: Colors.white70,
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
                const Divider(color: Colors.white12, height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Total Amount',
                      style: TextStyle(color: Colors.white70, fontSize: 13),
                    ),
                    Text(
                      '₹${order.total}',
                      style: const TextStyle(
                        fontFamily: 'Georgia',
                        fontSize: 21,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.secondary,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          if (!isCancelled) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: AppTheme.surface,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppTheme.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Delivery Timeline',
                    style: TextStyle(
                      fontFamily: 'Georgia',
                      fontWeight: FontWeight.bold,
                      fontSize: 16,
                      color: AppTheme.textDark,
                    ),
                  ),
                  const SizedBox(height: 14),
                  for (var i = 0; i < steps.length; i++)
                    IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Column(
                            children: [
                              CircleAvatar(
                                radius: 15,
                                backgroundColor: i <= currentStep
                                    ? AppTheme.primary
                                    : AppTheme.background,
                                child: Icon(
                                  steps[i].$3,
                                  size: 16,
                                  color: i <= currentStep
                                      ? Colors.white
                                      : AppTheme.muted,
                                ),
                              ),
                              if (i < steps.length - 1)
                                Expanded(
                                  child: Container(
                                    width: 2,
                                    margin: const EdgeInsets.symmetric(
                                      vertical: 4,
                                    ),
                                    color: i < currentStep
                                        ? AppTheme.primary
                                        : AppTheme.border,
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Padding(
                              padding: EdgeInsets.only(
                                bottom: i < steps.length - 1 ? 16 : 0,
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    steps[i].$1,
                                    style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                      fontSize: 14,
                                      color: i <= currentStep
                                          ? AppTheme.textDark
                                          : AppTheme.muted,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    steps[i].$2,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: AppTheme.muted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ],

          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: AppTheme.surface,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: AppTheme.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Items Ordered (${order.items.length})',
                  style: const TextStyle(
                    fontFamily: 'Georgia',
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                    color: AppTheme.textDark,
                  ),
                ),
                const SizedBox(height: 12),
                ...order.items.map((item) {
                  final imgUrl = ApiConfig.resolveMediaUrl(item.image);
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Row(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            width: 64,
                            height: 78,
                            color: const Color(0xFFF3ECE4),
                            child: imgUrl.isEmpty
                                ? const Icon(
                                    Icons.image_outlined,
                                    color: AppTheme.muted,
                                  )
                                : CachedSareeImage(
                                    url: imgUrl,
                                    fit: BoxFit.cover,
                                    memCacheWidth: 240,
                                    errorWidget: const Icon(
                                      Icons.image_outlined,
                                      color: AppTheme.muted,
                                    ),
                                  ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                item.name,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 14.5,
                                  color: AppTheme.textDark,
                                ),
                              ),
                              const SizedBox(height: 5),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: AppTheme.background,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: AppTheme.border),
                                ),
                                child: Text(
                                  'Qty ${item.quantity} × ₹${item.price}',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: AppTheme.muted,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        Text(
                          '₹${item.price * item.quantity}',
                          style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 15,
                            color: AppTheme.primary,
                          ),
                        ),
                      ],
                    ),
                  );
                }),
                const Divider(height: 24),
                const Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Pan-India Shipping',
                      style: TextStyle(color: AppTheme.muted, fontSize: 13),
                    ),
                    Text(
                      'FREE',
                      style: TextStyle(
                        color: AppTheme.success,
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Grand Total',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 15.5,
                      ),
                    ),
                    Text(
                      '₹${order.total}',
                      style: const TextStyle(
                        fontFamily: 'Georgia',
                        fontWeight: FontWeight.bold,
                        fontSize: 18,
                        color: AppTheme.primary,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          if (order.shippingAddress != null &&
              order.shippingAddress!.address.trim().isNotEmpty) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: AppTheme.surface,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppTheme.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(
                        Icons.location_on_outlined,
                        color: AppTheme.primary,
                        size: 19,
                      ),
                      SizedBox(width: 6),
                      Text(
                        'Delivery Address',
                        style: TextStyle(
                          fontFamily: 'Georgia',
                          fontWeight: FontWeight.bold,
                          fontSize: 16,
                          color: AppTheme.textDark,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (order.shippingAddress!.fullName.isNotEmpty)
                    Text(
                      order.shippingAddress!.fullName,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                      ),
                    ),
                  const SizedBox(height: 2),
                  Text(
                    order.shippingAddress!.address,
                    style: const TextStyle(color: AppTheme.muted, fontSize: 13),
                  ),
                  Text(
                    [
                      order.shippingAddress!.city,
                      order.shippingAddress!.state,
                      order.shippingAddress!.pincode,
                    ].where((s) => s.trim().isNotEmpty).join(', '),
                    style: const TextStyle(color: AppTheme.muted, fontSize: 13),
                  ),
                  if (order.shippingAddress!.phone.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(
                        'Phone: ${order.shippingAddress!.phone}',
                        style: const TextStyle(
                          color: AppTheme.textDark,
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],

          const SizedBox(height: 18),
          if (order.isCashOnDelivery &&
              !order.isPaid &&
              !isCancelled &&
              order.status.toLowerCase() != 'delivered' &&
              onPayNow != null) ...[
            SizedBox(
              height: 48,
              child: ElevatedButton.icon(
                onPressed: onPayNow,
                icon: const Icon(Icons.bolt, size: 19),
                label: Text('Pay Now (₹${order.total})'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.secondary,
                  foregroundColor: AppTheme.textDark,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 10),
          ],
          SizedBox(
            height: 48,
            child: ElevatedButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => InvoicePreviewScreen(order: order),
                ),
              ),
              icon: const Icon(Icons.receipt_long_outlined, size: 19),
              label: const Text('View / Download Invoice'),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.primary,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const CustomerSupportScreen(),
              ),
            ),
            icon: const Icon(Icons.support_agent_outlined, size: 18),
            label: const Text('Need Help with This Order?'),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppTheme.primary,
              side: const BorderSide(color: AppTheme.border),
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
