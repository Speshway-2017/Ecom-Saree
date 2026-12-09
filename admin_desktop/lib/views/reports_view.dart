import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../models/admin_models.dart';
import '../services/report_export_service.dart';
import '../theme/admin_theme.dart';

class ReportsView extends StatefulWidget {
  final List<AdminOrder> orders;
  final List<AdminProduct> products;

  const ReportsView({
    super.key,
    required this.orders,
    required this.products,
  });

  @override
  State<ReportsView> createState() => _ReportsViewState();
}

class _ReportsViewState extends State<ReportsView> {
  String _reportType = 'daily'; // daily, weekly, monthly, product, order

  List<AdminOrder> _filteredOrders() {
    final now = DateTime.now();
    switch (_reportType) {
      case 'daily':
        return widget.orders
            .where((o) =>
                o.createdAt.year == now.year &&
                o.createdAt.month == now.month &&
                o.createdAt.day == now.day)
            .toList();
      case 'weekly':
        final cutoff = now.subtract(const Duration(days: 7));
        return widget.orders.where((o) => o.createdAt.isAfter(cutoff)).toList();
      case 'monthly':
        final cutoff = now.subtract(const Duration(days: 30));
        return widget.orders.where((o) => o.createdAt.isAfter(cutoff)).toList();
      default:
        return widget.orders;
    }
  }

  ({String title, List<String> headers, List<List<String>> rows, Map<String, String> summary})
      _buildReportData() {
    final orders = _filteredOrders();
    final totalRevenue = orders
        .where((o) => o.status != 'cancelled')
        .fold<double>(0, (sum, o) => sum + o.totalAmount);

    if (_reportType == 'product') {
      final salesByProduct = <String, ({int qty, double revenue})>{};
      for (final o in orders.where((o) => o.status != 'cancelled')) {
        for (final item in o.items) {
          final prev = salesByProduct[item.name] ?? (qty: 0, revenue: 0.0);
          salesByProduct[item.name] = (
            qty: prev.qty + item.quantity,
            revenue: prev.revenue + item.price * item.quantity,
          );
        }
      }
      return (
        title: 'Product Sales Report',
        headers: ['Product', 'Units Sold', 'Revenue (INR)'],
        rows: salesByProduct.entries
            .map((e) => [
                  e.key,
                  '${e.value.qty}',
                  e.value.revenue.toStringAsFixed(0),
                ])
            .toList(),
        summary: {
          'Products Sold': '${salesByProduct.length}',
          'Total Revenue': 'INR ${totalRevenue.toStringAsFixed(0)}',
        },
      );
    }

    final title = switch (_reportType) {
      'daily' => 'Daily Sales Report',
      'weekly' => 'Weekly Sales Report',
      'monthly' => 'Monthly Sales Report',
      _ => 'All Orders & Revenue Report',
    };

    return (
      title: title,
      headers: ['Order ID', 'Date', 'Customer', 'Status', 'Total (INR)'],
      rows: orders
          .map((o) => [
                o.id,
                DateFormat('dd MMM yyyy').format(o.createdAt),
                o.customerEmail.isNotEmpty ? o.customerEmail : o.customerName,
                o.status.toUpperCase(),
                o.totalAmount.toStringAsFixed(0),
              ])
          .toList(),
      summary: {
        'Orders Count': '${orders.length}',
        'Total Revenue': 'INR ${totalRevenue.toStringAsFixed(0)}',
        'Delivered': '${orders.where((o) => o.status == 'delivered').length}',
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final report = _buildReportData();

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Text(
                'Sales & Revenue Reports',
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Spacer(),
              DropdownButton<String>(
                value: _reportType,
                items: const [
                  DropdownMenuItem(value: 'daily', child: Text('Daily Sales')),
                  DropdownMenuItem(value: 'weekly', child: Text('Weekly Sales')),
                  DropdownMenuItem(value: 'monthly', child: Text('Monthly Sales')),
                  DropdownMenuItem(value: 'product', child: Text('Product Sales')),
                  DropdownMenuItem(value: 'order', child: Text('All Orders & Revenue')),
                ],
                onChanged: (v) => setState(() => _reportType = v ?? 'daily'),
              ),
              const SizedBox(width: 12),
              OutlinedButton.icon(
                onPressed: () async {
                  final path = await ReportExportService.exportCsvReport(
                    defaultFileName: 'savitri_${_reportType}_report',
                    headers: report.headers,
                    rows: report.rows,
                  );
                  if (path != null && context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Exported Excel CSV: $path')),
                    );
                  }
                },
                icon: const Icon(Icons.table_chart_outlined),
                label: const Text('Export Excel (CSV)'),
              ),
              const SizedBox(width: 10),
              ElevatedButton.icon(
                onPressed: () async {
                  final path = await ReportExportService.exportPdfReport(
                    defaultFileName: 'savitri_${_reportType}_report',
                    reportTitle: report.title,
                    summary: report.summary,
                    headers: report.headers,
                    rows: report.rows,
                  );
                  if (path != null && context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Exported PDF: $path')),
                    );
                  }
                },
                icon: const Icon(Icons.picture_as_pdf_outlined),
                label: const Text('Export PDF'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 12,
            children: report.summary.entries
                .map(
                  (e) => Chip(
                    label: Text('${e.key}: ${e.value}'),
                    backgroundColor: AdminTheme.surface,
                  ),
                )
                .toList(),
          ),
          const SizedBox(height: 14),
          Expanded(
            child: Card(
              child: report.rows.isEmpty
                  ? const Center(
                      child: Text(
                        'No records in this report range.',
                        style: TextStyle(color: AdminTheme.textMuted),
                      ),
                    )
                  : SingleChildScrollView(
                      child: DataTable(
                        columns: report.headers
                            .map((h) => DataColumn(label: Text(h)))
                            .toList(),
                        rows: report.rows
                            .map(
                              (r) => DataRow(
                                cells: r.map((c) => DataCell(Text(c))).toList(),
                              ),
                            )
                            .toList(),
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

