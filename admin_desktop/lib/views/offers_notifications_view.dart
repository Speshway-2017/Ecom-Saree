import 'package:flutter/material.dart';

import '../models/admin_models.dart';
import '../services/admin_firebase_service.dart';
import '../theme/admin_theme.dart';

class OffersNotificationsView extends StatefulWidget {
  final List<AdminOffer> offers;
  final List<AdminBanner> banners;
  final List<AdminCustomer> customers;
  final List<AdminOrder> orders;
  final AdminFirebaseService service;

  const OffersNotificationsView({
    super.key,
    required this.offers,
    required this.banners,
    required this.customers,
    required this.orders,
    required this.service,
  });

  @override
  State<OffersNotificationsView> createState() =>
      _OffersNotificationsViewState();
}

class _OffersNotificationsViewState extends State<OffersNotificationsView> {
  final _offerCodeCtrl = TextEditingController();
  final _offerTitleCtrl = TextEditingController();
  final _offerDiscountCtrl = TextEditingController(text: '10');

  final _bannerTitleCtrl = TextEditingController();
  final _bannerImageCtrl = TextEditingController();
  final _bannerCategoryCtrl = TextEditingController(text: 'Silk Sarees');

  final _notifTitleCtrl = TextEditingController();
  final _notifBodyCtrl = TextEditingController();
  String _targetType = 'all'; // 'all', 'customer', 'order'
  String? _selectedCustomerEmail;
  String? _selectedOrderId;
  bool _sending = false;

  @override
  void dispose() {
    _offerCodeCtrl.dispose();
    _offerTitleCtrl.dispose();
    _offerDiscountCtrl.dispose();
    _bannerTitleCtrl.dispose();
    _bannerImageCtrl.dispose();
    _bannerCategoryCtrl.dispose();
    _notifTitleCtrl.dispose();
    _notifBodyCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendPush() async {
    if (_notifTitleCtrl.text.trim().isEmpty ||
        _notifBodyCtrl.text.trim().isEmpty) {
      return;
    }
    setState(() => _sending = true);
    try {
      await widget.service.sendNotification(
        targetType: _targetType,
        customerEmail:
            _targetType == 'customer' ? _selectedCustomerEmail : null,
        orderId: _targetType == 'order' ? _selectedOrderId : null,
        title: _notifTitleCtrl.text,
        body: _notifBodyCtrl.text,
      );
      _notifTitleCtrl.clear();
      _notifBodyCtrl.clear();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Firebase notification queued for delivery.'),
        ),
      );
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Offers, Banners & Firebase Notifications',
            style: TextStyle(
              fontFamily: 'Georgia',
              fontSize: 24,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 16),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Send Firebase Notifications
              Expanded(
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'Send Firebase Notification',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<String>(
                          initialValue: _targetType,
                          decoration: const InputDecoration(labelText: 'Audience'),
                          items: const [
                            DropdownMenuItem(
                              value: 'all',
                              child: Text('All Customers'),
                            ),
                            DropdownMenuItem(
                              value: 'customer',
                              child: Text('Selected Customer'),
                            ),
                            DropdownMenuItem(
                              value: 'order',
                              child: Text('Order-Specific Update'),
                            ),
                          ],
                          onChanged: (v) =>
                              setState(() => _targetType = v ?? 'all'),
                        ),
                        if (_targetType == 'customer') ...[
                          const SizedBox(height: 10),
                          DropdownButtonFormField<String>(
                            initialValue: _selectedCustomerEmail,
                            decoration: const InputDecoration(
                              labelText: 'Select Customer',
                            ),
                            items: widget.customers
                                .map(
                                  (c) => DropdownMenuItem(
                                    value: c.email,
                                    child: Text('${c.name} (${c.email})'),
                                  ),
                                )
                                .toList(),
                            onChanged: (v) =>
                                setState(() => _selectedCustomerEmail = v),
                          ),
                        ],
                        if (_targetType == 'order') ...[
                          const SizedBox(height: 10),
                          DropdownButtonFormField<String>(
                            initialValue: _selectedOrderId,
                            decoration: const InputDecoration(
                              labelText: 'Select Order',
                            ),
                            items: widget.orders
                                .map(
                                  (o) => DropdownMenuItem(
                                    value: o.id,
                                    child: Text(
                                      '#${o.id} — ${o.customerEmail}',
                                    ),
                                  ),
                                )
                                .toList(),
                            onChanged: (v) =>
                                setState(() => _selectedOrderId = v),
                          ),
                        ],
                        const SizedBox(height: 10),
                        TextField(
                          controller: _notifTitleCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Notification Title',
                          ),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _notifBodyCtrl,
                          maxLines: 3,
                          decoration: const InputDecoration(
                            labelText: 'Notification Message',
                          ),
                        ),
                        const SizedBox(height: 14),
                        ElevatedButton.icon(
                          onPressed: _sending ? null : _sendPush,
                          icon: const Icon(Icons.notifications_active_outlined),
                          label: Text(
                            _sending ? 'Sending...' : 'Send Notification',
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 16),
              // Promotional Offers
              Expanded(
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'Promotional Offers & Coupons',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _offerCodeCtrl,
                                decoration: const InputDecoration(
                                  labelText: 'Code (e.g. SAVITRI10)',
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            SizedBox(
                              width: 110,
                              child: TextField(
                                controller: _offerDiscountCtrl,
                                keyboardType: TextInputType.number,
                                decoration: const InputDecoration(
                                  labelText: 'Disc %',
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        TextField(
                          controller: _offerTitleCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Offer Description',
                          ),
                        ),
                        const SizedBox(height: 10),
                        ElevatedButton(
                          onPressed: () async {
                            if (_offerCodeCtrl.text.trim().isEmpty) return;
                            await widget.service.createOffer(
                              code: _offerCodeCtrl.text,
                              title: _offerTitleCtrl.text,
                              discountPercent:
                                  double.tryParse(_offerDiscountCtrl.text) ??
                                      10,
                            );
                            _offerCodeCtrl.clear();
                            _offerTitleCtrl.clear();
                          },
                          child: const Text('Create Offer'),
                        ),
                        const Divider(height: 24),
                        ...widget.offers.map(
                          (o) => ListTile(
                            dense: true,
                            contentPadding: EdgeInsets.zero,
                            title: Text('${o.code} (${o.discountPercent.toInt()}% OFF)'),
                            subtitle: Text(o.title),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Switch(
                                  value: o.active,
                                  onChanged: (v) =>
                                      widget.service.toggleOffer(o.id, v),
                                ),
                                IconButton(
                                  icon: const Icon(
                                    Icons.delete_outline,
                                    color: AdminTheme.error,
                                  ),
                                  onPressed: () =>
                                      widget.service.deleteOffer(o.id),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          // Banners Management
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Promotional Banners',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _bannerTitleCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Banner Title',
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _bannerImageCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Image URL',
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _bannerCategoryCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Target Category',
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      ElevatedButton(
                        onPressed: () async {
                          if (_bannerTitleCtrl.text.trim().isEmpty) return;
                          await widget.service.createBanner(
                            title: _bannerTitleCtrl.text,
                            imageUrl: _bannerImageCtrl.text,
                            category: _bannerCategoryCtrl.text,
                          );
                          _bannerTitleCtrl.clear();
                          _bannerImageCtrl.clear();
                        },
                        child: const Text('Add Banner'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  ...widget.banners.map(
                    (b) => ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(b.title),
                      subtitle: Text('${b.category} • ${b.imageUrl}'),
                      trailing: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Switch(
                            value: b.active,
                            onChanged: (v) =>
                                widget.service.toggleBanner(b.id, v),
                          ),
                          IconButton(
                            icon: const Icon(
                              Icons.delete_outline,
                              color: AdminTheme.error,
                            ),
                            onPressed: () => widget.service.deleteBanner(b.id),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

