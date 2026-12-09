import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../models/admin_models.dart';
import '../theme/admin_theme.dart';

class DashboardView extends StatelessWidget {
  final List<AdminProduct> products;
  final List<AdminOrder> orders;
  final List<AdminCustomer> customers;

  const DashboardView({
    super.key,
    required this.products,
    required this.orders,
    required this.customers,
  });

  @override
  Widget build(BuildContext context) {
    final currency = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);
    final totalRevenue = orders
        .where((o) => o.status != 'cancelled')
        .fold<double>(0, (sum, o) => sum + o.totalAmount);
    final pendingOrders = orders
        .where((o) => o.status == 'pending' || o.status == 'placed' || o.status == 'confirmed')
        .length;
    final deliveredOrders =
        orders.where((o) => o.status == 'delivered').length;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Executive Overview',
            style: TextStyle(
              fontFamily: 'Georgia',
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: AdminTheme.textDark,
            ),
          ),
          const SizedBox(height: 16),
          LayoutBuilder(
            builder: (context, constraints) {
              final cols = constraints.maxWidth > 1050 ? 3 : 2;
              final cardWidth = (constraints.maxWidth - (cols - 1) * 16) / cols;
              return Wrap(
                spacing: 16,
                runSpacing: 16,
                children: [
                  _kpiCard(
                    width: cardWidth,
                    title: 'Total Revenue',
                    value: currency.format(totalRevenue),
                    icon: Icons.currency_rupee,
                    color: AdminTheme.primary,
                  ),
                  _kpiCard(
                    width: cardWidth,
                    title: 'Total Orders',
                    value: '${orders.length}',
                    icon: Icons.shopping_bag_outlined,
                    color: const Color(0xFF1D4ED8),
                  ),
                  _kpiCard(
                    width: cardWidth,
                    title: 'Total Customers',
                    value: '${customers.length}',
                    icon: Icons.people_outline,
                    color: const Color(0xFF0F766E),
                  ),
                  _kpiCard(
                    width: cardWidth,
                    title: 'Total Products',
                    value: '${products.length}',
                    icon: Icons.checkroom_outlined,
                    color: AdminTheme.warning,
                  ),
                  _kpiCard(
                    width: cardWidth,
                    title: 'Pending Orders',
                    value: '$pendingOrders',
                    icon: Icons.hourglass_top_outlined,
                    color: AdminTheme.warning,
                  ),
                  _kpiCard(
                    width: cardWidth,
                    title: 'Delivered Orders',
                    value: '$deliveredOrders',
                    icon: Icons.check_circle_outline,
                    color: AdminTheme.success,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 24),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                flex: 3,
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Sales Analytics (Last 7 Days)',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 16),
                        _SalesBarChart(orders: orders),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                flex: 4,
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Recent Orders',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 12),
                        if (orders.isEmpty)
                          const Padding(
                            padding: EdgeInsets.symmetric(vertical: 24),
                            child: Center(
                              child: Text(
                                'No orders yet.',
                                style: TextStyle(color: AdminTheme.textMuted),
                              ),
                            ),
                          )
                        else
                          SingleChildScrollView(
                            scrollDirection: Axis.horizontal,
                            child: DataTable(
                              columns: const [
                                DataColumn(label: Text('Order')),
                                DataColumn(label: Text('Customer')),
                                DataColumn(label: Text('Status')),
                                DataColumn(label: Text('Amount')),
                              ],
                              rows: orders.take(6).map((o) {
                                return DataRow(
                                  cells: [
                                    DataCell(Text('#${o.id.substring(0, o.id.length.clamp(0, 8))}')),
                                    DataCell(Text(o.customerEmail.isNotEmpty ? o.customerEmail : o.customerName)),
                                    DataCell(_statusChip(o.status)),
                                    DataCell(Text(currency.format(o.totalAmount))),
                                  ],
                                );
                              }).toList(),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _kpiCard({
    required double width,
    required String title,
    required String value,
    required IconData icon,
    required Color color,
  }) {
    return SizedBox(
      width: width,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Row(
            children: [
              CircleAvatar(
                radius: 22,
                backgroundColor: color.withValues(alpha: 0.12),
                child: Icon(icon, color: color),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: AdminTheme.textMuted,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      value,
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.bold,
                        color: AdminTheme.textDark,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statusChip(String status) {
    final color = switch (status) {
      'delivered' => AdminTheme.success,
      'cancelled' => AdminTheme.error,
      'shipped' => const Color(0xFF1D4ED8),
      _ => AdminTheme.warning,
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        status.toUpperCase(),
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.bold,
          color: color,
        ),
      ),
    );
  }
}

class _SalesBarChart extends StatelessWidget {
  final List<AdminOrder> orders;

  const _SalesBarChart({required this.orders});

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final days = List.generate(7, (i) {
      final d = now.subtract(Duration(days: 6 - i));
      return DateTime(d.year, d.month, d.day);
    });

    final totals = days.map((day) {
      return orders
          .where((o) =>
              o.status != 'cancelled' &&
              o.createdAt.year == day.year &&
              o.createdAt.month == day.month &&
              o.createdAt.day == day.day)
          .fold<double>(0, (sum, o) => sum + o.totalAmount);
    }).toList();

    final maxVal = totals.fold<double>(1, (a, b) => a > b ? a : b);

    return SizedBox(
      height: 190,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: List.generate(7, (i) {
          final fraction = (totals[i] / maxVal).clamp(0.05, 1.0);
          return Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Text(
                    totals[i] > 0 ? '₹${totals[i].toInt()}' : '0',
                    style: const TextStyle(
                      fontSize: 10,
                      color: AdminTheme.textMuted,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Expanded(
                    child: Align(
                      alignment: Alignment.bottomCenter,
                      child: FractionallySizedBox(
                        heightFactor: totals[i] == 0 ? 0.04 : fraction,
                        child: Container(
                          width: 24,
                          decoration: BoxDecoration(
                            color: AdminTheme.primary,
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    DateFormat('E').format(days[i]),
                    style: const TextStyle(fontSize: 11),
                  ),
                ],
              ),
            ),
          );
        }),
      ),
    );
  }
}

