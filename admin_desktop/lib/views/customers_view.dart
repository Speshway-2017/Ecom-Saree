import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../models/admin_models.dart';
import '../theme/admin_theme.dart';

class CustomersView extends StatefulWidget {
  final List<AdminCustomer> customers;
  final List<AdminOrder> orders;

  const CustomersView({
    super.key,
    required this.customers,
    required this.orders,
  });

  @override
  State<CustomersView> createState() => _CustomersViewState();
}

class _CustomersViewState extends State<CustomersView> {
  String _search = '';

  void _showCustomerHistory(AdminCustomer customer) {
    final customerOrders = widget.orders
        .where((o) => o.customerEmail.toLowerCase() == customer.email.toLowerCase())
        .toList();

    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(customer.name),
        content: SizedBox(
          width: 480,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Email: ${customer.email}'),
              if (customer.phone.isNotEmpty) Text('Phone: ${customer.phone}'),
              Text(
                'Joined: ${DateFormat('dd MMM yyyy').format(customer.createdAt)}',
              ),
              const Divider(height: 20),
              Text(
                'Order History (${customerOrders.length})',
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              if (customerOrders.isEmpty)
                const Text('No orders placed yet.')
              else
                ...customerOrders.take(8).map(
                      (o) => ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        title: Text('Order #${o.id}'),
                        subtitle: Text(
                          '${DateFormat('dd MMM yyyy').format(o.createdAt)} • ${o.status.toUpperCase()}',
                        ),
                        trailing: Text('₹${o.totalAmount.toInt()}'),
                      ),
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
    final filtered = widget.customers.where((c) {
      final q = _search.toLowerCase();
      return q.isEmpty ||
          c.name.toLowerCase().contains(q) ||
          c.email.toLowerCase().contains(q) ||
          c.phone.toLowerCase().contains(q);
    }).toList();

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Text(
                'Customer Management',
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Spacer(),
              SizedBox(
                width: 260,
                child: TextField(
                  onChanged: (v) => setState(() => _search = v),
                  decoration: const InputDecoration(
                    hintText: 'Search customers...',
                    prefixIcon: Icon(Icons.search),
                    isDense: true,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Expanded(
            child: Card(
              child: filtered.isEmpty
                  ? const Center(
                      child: Text(
                        'No customers found.',
                        style: TextStyle(color: AdminTheme.textMuted),
                      ),
                    )
                  : SingleChildScrollView(
                      child: DataTable(
                        columns: const [
                          DataColumn(label: Text('Name')),
                          DataColumn(label: Text('Email')),
                          DataColumn(label: Text('Phone')),
                          DataColumn(label: Text('Orders')),
                          DataColumn(label: Text('Details')),
                        ],
                        rows: filtered.map((c) {
                          final count = widget.orders
                              .where((o) =>
                                  o.customerEmail.toLowerCase() ==
                                  c.email.toLowerCase())
                              .length;
                          return DataRow(
                            cells: [
                              DataCell(Text(c.name)),
                              DataCell(Text(c.email)),
                              DataCell(Text(c.phone.isEmpty ? '—' : c.phone)),
                              DataCell(Text('$count')),
                              DataCell(
                                TextButton(
                                  onPressed: () => _showCustomerHistory(c),
                                  child: const Text('View History'),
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
}

