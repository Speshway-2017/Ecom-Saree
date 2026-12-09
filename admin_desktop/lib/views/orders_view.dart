import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../models/admin_models.dart';
import '../services/admin_firebase_service.dart';
import '../theme/admin_theme.dart';

class OrdersView extends StatefulWidget {
  final List<AdminOrder> orders;
  final AdminFirebaseService service;

  const OrdersView({
    super.key,
    required this.orders,
    required this.service,
  });

  @override
  State<OrdersView> createState() => _OrdersViewState();
}

class _OrdersViewState extends State<OrdersView> {
  String _search = '';
  String _statusFilter = 'all';

  void _showOrderDetails(AdminOrder order) {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Order #${order.id}'),
        content: SizedBox(
          width: 480,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Customer: ${order.customerName} (${order.customerEmail})'),
              if (order.customerPhone.isNotEmpty)
                Text('Phone: ${order.customerPhone}'),
              if (order.shippingAddress.isNotEmpty)
                Text('Address: ${order.shippingAddress}'),
              const Divider(height: 20),
              const Text(
                'Ordered Products:',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              ...order.items.map(
                (i) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(child: Text('${i.name} × ${i.quantity}')),
                      Text('₹${(i.price * i.quantity).toInt()}'),
                    ],
                  ),
                ),
              ),
              const Divider(height: 20),
              Text(
                'Total: ₹${order.totalAmount.toInt()}',
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final filtered = widget.orders.where((o) {
      final matchesStatus = _statusFilter == 'all' || o.status == _statusFilter;
      final q = _search.toLowerCase();
      final matchesSearch = q.isEmpty ||
          o.id.toLowerCase().contains(q) ||
          o.customerName.toLowerCase().contains(q) ||
          o.customerEmail.toLowerCase().contains(q);
      return matchesStatus && matchesSearch;
    }).toList();

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Text(
                'Order Management',
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Spacer(),
              SizedBox(
                width: 240,
                child: TextField(
                  onChanged: (v) => setState(() => _search = v),
                  decoration: const InputDecoration(
                    hintText: 'Search orders...',
                    prefixIcon: Icon(Icons.search),
                    isDense: true,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              DropdownButton<String>(
                value: _statusFilter,
                items: const [
                  DropdownMenuItem(value: 'all', child: Text('All Statuses')),
                  DropdownMenuItem(value: 'pending', child: Text('Pending')),
                  DropdownMenuItem(value: 'confirmed', child: Text('Confirmed')),
                  DropdownMenuItem(value: 'shipped', child: Text('Shipped')),
                  DropdownMenuItem(value: 'delivered', child: Text('Delivered')),
                  DropdownMenuItem(value: 'cancelled', child: Text('Cancelled')),
                ],
                onChanged: (v) => setState(() => _statusFilter = v ?? 'all'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Expanded(
            child: Card(
              child: filtered.isEmpty
                  ? const Center(
                      child: Text(
                        'No orders match your filter.',
                        style: TextStyle(color: AdminTheme.textMuted),
                      ),
                    )
                  : SingleChildScrollView(
                      child: DataTable(
                        columns: const [
                          DataColumn(label: Text('Order ID')),
                          DataColumn(label: Text('Customer')),
                          DataColumn(label: Text('Date')),
                          DataColumn(label: Text('Total')),
                          DataColumn(label: Text('Status')),
                          DataColumn(label: Text('Actions')),
                        ],
                        rows: filtered.map((o) {
                          return DataRow(
                            cells: [
                              DataCell(
                                InkWell(
                                  onTap: () => _showOrderDetails(o),
                                  child: Text(
                                    '#${o.id.substring(0, o.id.length.clamp(0, 10))}',
                                    style: const TextStyle(
                                      color: AdminTheme.primary,
                                      decoration: TextDecoration.underline,
                                    ),
                                  ),
                                ),
                              ),
                              DataCell(Text(o.customerEmail.isNotEmpty ? o.customerEmail : o.customerName)),
                              DataCell(Text(DateFormat('dd MMM yyyy').format(o.createdAt))),
                              DataCell(Text('₹${o.totalAmount.toInt()}')),
                              DataCell(Text(o.status.toUpperCase())),
                              DataCell(
                                Wrap(
                                  spacing: 6,
                                  children: [
                                    _actionBtn(o, 'confirmed', 'Confirm'),
                                    _actionBtn(o, 'shipped', 'Ship'),
                                    _actionBtn(o, 'delivered', 'Deliver'),
                                    _actionBtn(o, 'cancelled', 'Cancel', destructive: true),
                                  ],
                                ),
                              ),
                            ],
                          );
                        }).toList(),
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _actionBtn(
    AdminOrder order,
    String nextStatus,
    String label, {
    bool destructive = false,
  }) {
    return OutlinedButton(
      onPressed: order.status == nextStatus
          ? null
          : () => widget.service.updateOrderStatus(
                orderId: order.id,
                status: nextStatus,
                customerEmail: order.customerEmail,
              ),
      style: OutlinedButton.styleFrom(
        foregroundColor: destructive ? AdminTheme.error : AdminTheme.primary,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        minimumSize: Size.zero,
      ),
      child: Text(label, style: const TextStyle(fontSize: 12)),
    );
  }
}

