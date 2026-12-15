import 'package:flutter/material.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../home/home_screen.dart';
import '../../models/cart_item.dart';
import '../../models/order.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';
import '../../services/connectivity_service.dart';
import '../offline/offline_screens.dart';

class CheckoutScreen extends StatefulWidget {
  final StoreProvider storeProvider;
  final AuthProvider authProvider;
  final CartItem? buyNowItem;

  const CheckoutScreen({
    super.key,
    required this.storeProvider,
    required this.authProvider,
    this.buyNowItem,
  });

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _firstCtrl;
  late final TextEditingController _lastCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _addressCtrl;
  late final TextEditingController _cityCtrl;
  late final TextEditingController _stateCtrl;
  late final TextEditingController _pincodeCtrl;

  bool _editingAddress = false;
  String _paymentMethod = 'online';
  bool _placingOrder = false;

  @override
  void initState() {
    super.initState();
    final saved = widget.storeProvider.savedAddress;
    final user = widget.authProvider.user;
    final nameParts = (user?.name ?? '').trim().split(RegExp(r'\s+'));
    _firstCtrl = TextEditingController(
      text: saved.first.isNotEmpty
          ? saved.first
          : (nameParts.isNotEmpty ? nameParts.first : ''),
    );
    _lastCtrl = TextEditingController(
      text: saved.last.isNotEmpty
          ? saved.last
          : (nameParts.length > 1 ? nameParts.sublist(1).join(' ') : ''),
    );
    _emailCtrl = TextEditingController(
      text: saved.email.isNotEmpty ? saved.email : (user?.email ?? ''),
    );
    _phoneCtrl = TextEditingController(
      text: saved.phone.isNotEmpty ? saved.phone : (user?.phone ?? ''),
    );
    _addressCtrl = TextEditingController(
      text: saved.address.isNotEmpty ? saved.address : (user?.address ?? ''),
    );
    _cityCtrl = TextEditingController(
      text: saved.city.isNotEmpty ? saved.city : (user?.city ?? ''),
    );
    _stateCtrl = TextEditingController(
      text: saved.state.isNotEmpty ? saved.state : (user?.state ?? ''),
    );
    _pincodeCtrl = TextEditingController(
      text: saved.pincode.isNotEmpty ? saved.pincode : (user?.pincode ?? ''),
    );
    _editingAddress = !_currentAddress.isComplete;
    _razorpay = Razorpay();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _handlePaymentSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _handlePaymentError);
    _razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, _handleExternalWallet);
    if (_editingAddress) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _loadSavedAddressFromOrders();
      });
    }
  }

  Future<void> _loadSavedAddressFromOrders() async {
    await widget.storeProvider.refreshOrders();
    if (!mounted) return;
    final loaded = widget.storeProvider.savedAddress;
    if (loaded.isComplete) {
      setState(() {
        if (_firstCtrl.text.trim().isEmpty) _firstCtrl.text = loaded.first;
        if (_lastCtrl.text.trim().isEmpty) _lastCtrl.text = loaded.last;
        if (_emailCtrl.text.trim().isEmpty) _emailCtrl.text = loaded.email;
        if (_phoneCtrl.text.trim().isEmpty) _phoneCtrl.text = loaded.phone;
        if (_addressCtrl.text.trim().isEmpty) _addressCtrl.text = loaded.address;
        if (_cityCtrl.text.trim().isEmpty) _cityCtrl.text = loaded.city;
        if (_stateCtrl.text.trim().isEmpty) _stateCtrl.text = loaded.state;
        if (_pincodeCtrl.text.trim().isEmpty) _pincodeCtrl.text = loaded.pincode;
        _editingAddress = !_currentAddress.isComplete;
      });
    }
  }

  ShippingAddress get _currentAddress => ShippingAddress(
        first: _firstCtrl.text,
        last: _lastCtrl.text,
        email: _emailCtrl.text,
        phone: _phoneCtrl.text,
        address: _addressCtrl.text,
        city: _cityCtrl.text,
        state: _stateCtrl.text,
        pincode: _pincodeCtrl.text,
      );

  late final Razorpay _razorpay;

  @override
  void dispose() {
    _razorpay.clear();
    _firstCtrl.dispose();
    _lastCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _addressCtrl.dispose();
    _cityCtrl.dispose();
    _stateCtrl.dispose();
    _pincodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _saveAddress() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final updated = _currentAddress;
    await widget.storeProvider.saveAddress(updated);
    if (widget.authProvider.isAuthenticated) {
      try {
        await widget.authProvider.updateProfile(
          name: updated.fullName.isNotEmpty ? updated.fullName : null,
          phone: updated.phone,
          address: updated.address,
          city: updated.city,
          state: updated.state,
          pincode: updated.pincode,
        );
      } catch (_) {
        // Local saved address is already updated even if profile sync fails
      }
    }
    if (!mounted) return;
    setState(() => _editingAddress = false);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Delivery address updated')),
    );
  }

  Future<void> _placeOrder() async {
    if (_editingAddress || !_currentAddress.isComplete) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please save a complete delivery address')),
      );
      setState(() => _editingAddress = true);
      return;
    }

    if (_paymentMethod == 'online' || _paymentMethod == 'razorpay') {
      await _startRazorpayCheckout();
      return;
    }

    await _finalizeOrder();
  }

  Future<void> _startRazorpayCheckout() async {
    final token = widget.authProvider.token;
    if (token == null || token.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please login to pay with Razorpay')),
      );
      return;
    }
    final items = widget.buyNowItem != null
        ? [widget.buyNowItem!]
        : widget.storeProvider.cartItems;
    final total = items.fold<int>(0, (sum, i) => sum + i.lineTotal);
    if (total <= 0) return;

    setState(() => _placingOrder = true);
    try {
      final isOnline = await ConnectivityService.instance.checkNow();
      if (!isOnline) {
        if (!mounted) return;
        setState(() => _placingOrder = false);
        await Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => OfflinePaymentUnavailableScreen(
              onRetry: ConnectivityService.instance.checkNow,
            ),
          ),
        );
        return;
      }

      final api = ApiClient();
      String keyId = 'rzp_test_TZpuTmnp4m79jk';
      try {
        final keyRes = await api.get('/api/payments/get-key', token: token);
        if (keyRes is Map<String, dynamic> &&
            keyRes['key_id'] != null &&
            keyRes['key_id'].toString().trim().isNotEmpty) {
          keyId = keyRes['key_id'].toString().trim();
        }
      } catch (_) {
        // Use configured test key fallback
      }

      final orderRes = await api.post(
        '/api/payments/create-order',
        token: token,
        body: {'amount': total, 'currency': 'INR'},
      );
      final razorpayOrderId =
          orderRes is Map<String, dynamic> ? orderRes['id']?.toString() : null;
      if (razorpayOrderId == null || razorpayOrderId.isEmpty) {
        throw const ApiException('Failed to create Razorpay order.');
      }

      final contact = _currentAddress.phone.trim().isNotEmpty
          ? _currentAddress.phone.trim()
          : (widget.authProvider.user?.phone ?? '');
      final email = _currentAddress.email.trim().isNotEmpty
          ? _currentAddress.email.trim()
          : (widget.authProvider.user?.email ?? '');

      _razorpay.open({
        'key': keyId,
        'amount': total * 100,
        'currency': 'INR',
        'name': 'Savitri Saree Mandir',
        'order_id': razorpayOrderId,
        'description': 'Handloom Saree Order',
        'retry': {'enabled': true, 'max_count': 1},
        'theme': {'color': '#5C1724'},
        'prefill': {
          'contact': contact,
          'email': email,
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
      setState(() => _placingOrder = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString())),
      );
    }
  }

  Future<void> _handlePaymentSuccess(PaymentSuccessResponse response) async {
    try {
      final token = widget.authProvider.token;
      if (token != null && token.isNotEmpty) {
        await ApiClient().post(
          '/api/payments/verify-payment',
          token: token,
          body: {
            'razorpay_order_id': response.orderId,
            'razorpay_payment_id': response.paymentId,
            'razorpay_signature': response.signature,
          },
        );
      }
      await _finalizeOrder();
    } catch (e) {
      if (!mounted) return;
      setState(() => _placingOrder = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Payment verification failed: $e')),
      );
    }
  }

  void _handlePaymentError(PaymentFailureResponse response) {
    if (!mounted) return;
    setState(() => _placingOrder = false);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(response.message ?? 'Payment cancelled or failed'),
      ),
    );
  }

  void _handleExternalWallet(ExternalWalletResponse response) {
    if (!mounted) return;
    setState(() => _placingOrder = false);
  }

  Future<void> _finalizeOrder() async {
    setState(() => _placingOrder = true);
    try {
      await widget.storeProvider.placeOrder(
        shippingAddress: _currentAddress,
        paymentMethod: _paymentMethod == 'online' ? 'razorpay' : _paymentMethod,
        overrideItems: widget.buyNowItem != null ? [widget.buyNowItem!] : null,
      );
      if (!mounted) return;
      HomeScreen.pendingTabNotifier.value = 3;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Order placed successfully!')),
      );
      Navigator.of(context).popUntil((route) => route.isFirst);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString())),
      );
    } finally {
      if (mounted) setState(() => _placingOrder = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = widget.buyNowItem != null
        ? [widget.buyNowItem!]
        : widget.storeProvider.cartItems;
    final total = items.fold<int>(0, (sum, i) => sum + i.lineTotal);
    final addr = _currentAddress;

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
        title: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: AppTheme.primary.withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.verified_user_outlined,
                size: 16,
                color: AppTheme.primary,
              ),
            ),
            const SizedBox(width: 10),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'CHECKOUT & DELIVERY',
                    style: TextStyle(
                      fontFamily: 'Georgia',
                      fontSize: 15.5,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 0.4,
                      color: AppTheme.textDark,
                    ),
                  ),
                  Text(
                    'Fast Doorstep Shipping & Secure Checkout',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      color: AppTheme.muted,
                      fontWeight: FontWeight.normal,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 28),
        children: [
          // 1. Delivery Address
          Row(
            children: [
              const Expanded(
                child: Text(
                  '1. DELIVERY ADDRESS',
                  style: TextStyle(
                    fontFamily: 'Georgia',
                    fontWeight: FontWeight.bold,
                    fontSize: 13.5,
                    letterSpacing: 0.4,
                    color: AppTheme.textDark,
                  ),
                ),
              ),
              if (!_editingAddress)
                Material(
                  color: const Color(0xFFF5ECD5),
                  borderRadius: BorderRadius.circular(10),
                  child: InkWell(
                    onTap: () => setState(() => _editingAddress = true),
                    borderRadius: BorderRadius.circular(10),
                    child: const Padding(
                      padding: EdgeInsets.symmetric(
                        horizontal: 11,
                        vertical: 6,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.edit_outlined,
                            size: 13,
                            color: AppTheme.textDark,
                          ),
                          SizedBox(width: 4),
                          Text(
                            'Edit',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: AppTheme.textDark,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppTheme.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE5C97B)),
            ),
            child: _editingAddress
                ? Form(
                    key: _formKey,
                    child: Column(
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: TextFormField(
                                controller: _firstCtrl,
                                decoration: const InputDecoration(
                                  labelText: 'First Name *',
                                ),
                                validator: (v) =>
                                    (v == null || v.trim().isEmpty)
                                        ? 'Required'
                                        : null,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: TextFormField(
                                controller: _lastCtrl,
                                decoration: const InputDecoration(
                                  labelText: 'Last Name *',
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        TextFormField(
                          controller: _phoneCtrl,
                          keyboardType: TextInputType.phone,
                          maxLength: 10,
                          decoration: const InputDecoration(
                            labelText: 'Phone *',
                            counterText: '',
                          ),
                          validator: (v) {
                            final t = (v ?? '').trim();
                            if (!RegExp(r'^[6789]\d{9}$').hasMatch(t)) {
                              return 'Enter valid 10-digit mobile';
                            }
                            return null;
                          },
                        ),
                        const SizedBox(height: 10),
                        TextFormField(
                          controller: _addressCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Street Address *',
                          ),
                          validator: (v) => (v == null || v.trim().isEmpty)
                              ? 'Required'
                              : null,
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: TextFormField(
                                controller: _cityCtrl,
                                decoration: const InputDecoration(
                                  labelText: 'City *',
                                ),
                                validator: (v) =>
                                    (v == null || v.trim().isEmpty)
                                        ? 'Required'
                                        : null,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: TextFormField(
                                controller: _pincodeCtrl,
                                keyboardType: TextInputType.number,
                                maxLength: 6,
                                decoration: const InputDecoration(
                                  labelText: 'Pincode *',
                                  counterText: '',
                                ),
                                validator: (v) =>
                                    !RegExp(r'^\d{6}$').hasMatch((v ?? '').trim())
                                        ? '6-digit PIN'
                                        : null,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        TextFormField(
                          controller: _stateCtrl,
                          decoration: const InputDecoration(
                            labelText: 'State *',
                          ),
                          validator: (v) => (v == null || v.trim().isEmpty)
                              ? 'Required'
                              : null,
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Expanded(
                              child: ElevatedButton(
                                onPressed: _saveAddress,
                                style: ElevatedButton.styleFrom(
                                  minimumSize: const Size(0, 44),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                  ),
                                  textStyle: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                child: const Text('SAVE & DELIVER HERE'),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: OutlinedButton(
                                onPressed: () =>
                                    setState(() => _editingAddress = false),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 44),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                  ),
                                  textStyle: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                child: const Text('CANCEL'),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 32,
                            height: 32,
                            decoration: const BoxDecoration(
                              color: Color(0xFFF5ECD5),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.home_outlined,
                              size: 17,
                              color: AppTheme.primary,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              addr.fullName.isNotEmpty
                                  ? addr.fullName
                                  : 'Customer',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 15,
                                color: AppTheme.textDark,
                              ),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFDCFCE7),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: const Text(
                              '✓ DELIVER HERE',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                                color: Color(0xFF15803D),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        '${addr.address}, ${addr.city}, ${addr.state}',
                        style: const TextStyle(
                          fontSize: 13,
                          color: AppTheme.muted,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          const Icon(
                            Icons.phone_outlined,
                            size: 14,
                            color: AppTheme.primary,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            '+91 ${addr.phone}',
                            style: const TextStyle(fontSize: 12.5),
                          ),
                          const SizedBox(width: 14),
                          const Icon(
                            Icons.pin_drop_outlined,
                            size: 14,
                            color: AppTheme.primary,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            'PIN: ${addr.pincode}',
                            style: const TextStyle(fontSize: 12.5),
                          ),
                        ],
                      ),
                    ],
                  ),
          ),
          const SizedBox(height: 18),
          // 2. Payment Method
          const Text(
            '2. SELECT PAYMENT METHOD',
            style: TextStyle(
              fontWeight: FontWeight.bold,
              fontSize: 13.5,
              letterSpacing: 0.4,
              color: AppTheme.textDark,
            ),
          ),
          const SizedBox(height: 8),
          _paymentTile(
            value: 'online',
            title: 'Razorpay Online Payment',
            badge: 'OFFICIAL',
            subtitle: 'UPI, Cards, NetBanking & Wallets',
            icon: Icons.bolt,
          ),
          const SizedBox(height: 8),
          _paymentTile(
            value: 'cod',
            title: 'Cash on Delivery (COD)',
            subtitle: 'Pay in cash upon doorstep delivery',
            icon: Icons.payments_outlined,
          ),
          const SizedBox(height: 18),
          // 3. Order Bill Details + Place Order CTA inside card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppTheme.surface,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppTheme.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Order Bill Details',
                  style: TextStyle(
                    fontFamily: 'Georgia',
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                    color: AppTheme.textDark,
                  ),
                ),
                const SizedBox(height: 10),
                _billRow('Items Subtotal (${items.length})', '₹$total'),
                const SizedBox(height: 6),
                _billRow(
                  'Delivery & Handling',
                  'FREE',
                  valueColor: const Color(0xFF15803D),
                ),
                const SizedBox(height: 6),
                _billRow('Taxes & Duties', 'Included'),
                const Divider(height: 22),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Total Payable Amount:',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 14,
                        color: AppTheme.textDark,
                      ),
                    ),
                    Text(
                      '₹$total',
                      style: const TextStyle(
                        fontFamily: 'Georgia',
                        fontSize: 19,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.primary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: ElevatedButton(
                    onPressed: _placingOrder ? null : _placeOrder,
                    style: ElevatedButton.styleFrom(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    child: _placingOrder
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                _paymentMethod == 'online'
                                    ? 'PAY WITH RAZORPAY'
                                    : 'PLACE COD ORDER',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  letterSpacing: 0.5,
                                ),
                              ),
                              const SizedBox(width: 6),
                              const Icon(Icons.chevron_right, size: 20),
                            ],
                          ),
                  ),
                ),
                const SizedBox(height: 10),
                const Center(
                  child: Text(
                    'By placing your order, you agree to our Terms & Conditions',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 11, color: AppTheme.muted),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _paymentTile({
    required String value,
    required String title,
    String? badge,
    required String subtitle,
    required IconData icon,
  }) {
    final selected = _paymentMethod == value;
    return InkWell(
      onTap: () => setState(() => _paymentMethod = value),
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppTheme.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected ? AppTheme.primary : AppTheme.border,
            width: selected ? 1.6 : 1,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: selected
                    ? AppTheme.primary
                    : AppTheme.primary.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(
                icon,
                color: selected ? Colors.white : AppTheme.primary,
                size: 19,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          title,
                          style: const TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 13.5,
                            color: AppTheme.textDark,
                          ),
                        ),
                      ),
                      if (badge != null) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFFDCFCE7),
                            borderRadius: BorderRadius.circular(5),
                          ),
                          child: Text(
                            badge,
                            style: const TextStyle(
                              fontSize: 9.5,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF15803D),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: const TextStyle(fontSize: 11.5, color: AppTheme.muted),
                  ),
                ],
              ),
            ),
            Icon(
              selected
                  ? Icons.radio_button_checked
                  : Icons.radio_button_unchecked,
              color: selected ? AppTheme.primary : AppTheme.muted,
              size: 20,
            ),
          ],
        ),
      ),
    );
  }

  Widget _billRow(String label, String value, {Color? valueColor}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(color: AppTheme.muted, fontSize: 13)),
        Text(
          value,
          style: TextStyle(
            fontWeight: FontWeight.w600,
            fontSize: 13,
            color: valueColor ?? AppTheme.textDark,
          ),
        ),
      ],
    );
  }
}

