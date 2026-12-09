import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import '../models/order.dart';

class InvoiceService {
  static String _formatDate(int? timestampMs) {
    if (timestampMs == null || timestampMs <= 0) {
      final now = DateTime.now();
      return '${now.day}/${now.month}/${now.year}';
    }
    final dt = DateTime.fromMillisecondsSinceEpoch(timestampMs);
    return '${dt.day}/${dt.month}/${dt.year}';
  }

  static Future<void> downloadInvoice(OrderModel order) async {
    final shortId =
        order.id.length > 8 ? order.id.substring(0, 8).toUpperCase() : order.id;
    final doc = pw.Document();

    doc.addPage(
      pw.MultiPage(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(32),
        build: (context) => [
          pw.Container(
            padding: const pw.EdgeInsets.all(22),
            decoration: pw.BoxDecoration(
              color: const PdfColor.fromInt(0xFF3E141B),
              borderRadius: pw.BorderRadius.circular(10),
              border: pw.Border.all(
                color: const PdfColor.fromInt(0xFFD4AF37),
                width: 1.2,
              ),
            ),
            child: pw.Row(
              mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
              children: [
                pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                  children: [
                    pw.Text(
                      'SAVITRI SAREE MANDIR',
                      style: pw.TextStyle(
                        color: const PdfColor.fromInt(0xFFD4AF37),
                        fontSize: 17,
                        fontWeight: pw.FontWeight.bold,
                      ),
                    ),
                    pw.SizedBox(height: 4),
                    pw.Text(
                      'Authentic Handloom & Silk Sarees',
                      style: const pw.TextStyle(
                        color: PdfColors.white,
                        fontSize: 10,
                      ),
                    ),
                  ],
                ),
                pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.end,
                  children: [
                    pw.Text(
                      'TAX INVOICE',
                      style: pw.TextStyle(
                        color: PdfColors.white,
                        fontSize: 14,
                        fontWeight: pw.FontWeight.bold,
                      ),
                    ),
                    pw.SizedBox(height: 4),
                    pw.Text(
                      'Order #$shortId',
                      style: const pw.TextStyle(
                        color: PdfColor.fromInt(0xFFD4AF37),
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 18),
          pw.Container(
            padding: const pw.EdgeInsets.all(14),
            decoration: pw.BoxDecoration(
              color: const PdfColor.fromInt(0xFFFAF6F0),
              borderRadius: pw.BorderRadius.circular(8),
              border: pw.Border.all(color: const PdfColor.fromInt(0xFFE7DDD0)),
            ),
            child: pw.Row(
              mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Expanded(
                  child: pw.Column(
                    crossAxisAlignment: pw.CrossAxisAlignment.start,
                    children: [
                      pw.Text(
                        'BILLED TO',
                        style: pw.TextStyle(
                          fontSize: 9,
                          fontWeight: pw.FontWeight.bold,
                          color: const PdfColor.fromInt(0xFF5C1724),
                        ),
                      ),
                      pw.SizedBox(height: 5),
                      if (order.shippingAddress != null &&
                          order.shippingAddress!.fullName.isNotEmpty)
                        pw.Text(
                          order.shippingAddress!.fullName,
                          style: pw.TextStyle(
                            fontWeight: pw.FontWeight.bold,
                            fontSize: 11,
                          ),
                        ),
                      if (order.shippingAddress != null &&
                          order.shippingAddress!.address.isNotEmpty)
                        pw.Text(
                          order.shippingAddress!.address,
                          style: const pw.TextStyle(fontSize: 10),
                        ),
                      if (order.shippingAddress != null)
                        pw.Text(
                          [
                            order.shippingAddress!.city,
                            order.shippingAddress!.state,
                            order.shippingAddress!.pincode,
                          ].where((s) => s.trim().isNotEmpty).join(', '),
                          style: const pw.TextStyle(fontSize: 10),
                        ),
                      if (order.shippingAddress != null &&
                          order.shippingAddress!.phone.isNotEmpty)
                        pw.Text(
                          'Phone: ${order.shippingAddress!.phone}',
                          style: const pw.TextStyle(fontSize: 10),
                        ),
                    ],
                  ),
                ),
                pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.end,
                  children: [
                    pw.Text(
                      'ORDER DETAILS',
                      style: pw.TextStyle(
                        fontSize: 9,
                        fontWeight: pw.FontWeight.bold,
                        color: const PdfColor.fromInt(0xFF5C1724),
                      ),
                    ),
                    pw.SizedBox(height: 5),
                    pw.Text(
                      'Date: ${_formatDate(order.createdAt)}',
                      style: const pw.TextStyle(fontSize: 10),
                    ),
                    pw.Text(
                      'Status: ${order.status.toUpperCase()}',
                      style: const pw.TextStyle(fontSize: 10),
                    ),
                    pw.Text(
                      'Payment: ${order.paymentMethod.toUpperCase()}',
                      style: const pw.TextStyle(fontSize: 10),
                    ),
                    if (order.trackingId != null && order.trackingId!.isNotEmpty)
                      pw.Text(
                        'Tracking: ${order.trackingId}',
                        style: const pw.TextStyle(fontSize: 10),
                      ),
                  ],
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 20),
          pw.TableHelper.fromTextArray(
            headers: ['Saree Item', 'Qty', 'Unit Price', 'Amount'],
            data: order.items
                .map(
                  (item) => [
                    item.name,
                    '${item.quantity}',
                    'INR ${item.price}',
                    'INR ${item.price * item.quantity}',
                  ],
                )
                .toList(),
            headerStyle: pw.TextStyle(
              fontWeight: pw.FontWeight.bold,
              color: PdfColors.white,
              fontSize: 10,
            ),
            headerDecoration: const pw.BoxDecoration(
              color: PdfColor.fromInt(0xFF5C1724),
            ),
            cellStyle: const pw.TextStyle(fontSize: 10),
            oddRowDecoration: const pw.BoxDecoration(
              color: PdfColor.fromInt(0xFFFAF6F0),
            ),
            border: pw.TableBorder.all(
              color: const PdfColor.fromInt(0xFFE7DDD0),
              width: 0.6,
            ),
            cellPadding: const pw.EdgeInsets.symmetric(
              horizontal: 10,
              vertical: 8,
            ),
          ),
          pw.SizedBox(height: 18),
          pw.Align(
            alignment: pw.Alignment.centerRight,
            child: pw.Container(
              width: 210,
              padding: const pw.EdgeInsets.all(12),
              decoration: pw.BoxDecoration(
                color: const PdfColor.fromInt(0xFFFAF6F0),
                borderRadius: pw.BorderRadius.circular(8),
                border: pw.Border.all(
                  color: const PdfColor.fromInt(0xFFE7DDD0),
                ),
              ),
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.stretch,
                children: [
                  pw.Row(
                    mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                    children: [
                      pw.Text(
                        'Shipping',
                        style: const pw.TextStyle(fontSize: 10),
                      ),
                      pw.Text(
                        'FREE',
                        style: pw.TextStyle(
                          fontSize: 10,
                          fontWeight: pw.FontWeight.bold,
                          color: const PdfColor.fromInt(0xFF15803D),
                        ),
                      ),
                    ],
                  ),
                  pw.Divider(color: const PdfColor.fromInt(0xFFE7DDD0)),
                  pw.Row(
                    mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                    children: [
                      pw.Text(
                        'Grand Total',
                        style: pw.TextStyle(
                          fontSize: 12,
                          fontWeight: pw.FontWeight.bold,
                        ),
                      ),
                      pw.Text(
                        'INR ${order.total}',
                        style: pw.TextStyle(
                          fontSize: 13,
                          fontWeight: pw.FontWeight.bold,
                          color: const PdfColor.fromInt(0xFF5C1724),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          pw.SizedBox(height: 28),
          pw.Divider(color: PdfColors.grey300),
          pw.Text(
            'Thank you for shopping with Savitri Saree Mandir | contact@savitrisarees.com',
            style: const pw.TextStyle(fontSize: 9, color: PdfColors.grey600),
          ),
        ],
      ),
    );

    final bytes = await doc.save();
    final savedPath = await _savePdfToDevice(
      bytes: bytes,
      fileName: 'Savitri-Invoice-$shortId.pdf',
    );
    if (savedPath == null) {
      await Printing.sharePdf(
        bytes: bytes,
        filename: 'Savitri-Invoice-$shortId.pdf',
      );
    }
  }

  static Future<String?> saveInvoiceFile(OrderModel order) async {
    final shortId =
        order.id.length > 8 ? order.id.substring(0, 8).toUpperCase() : order.id;
    final bytes = await buildInvoiceBytes(order);
    return _savePdfToDevice(
      bytes: bytes,
      fileName: 'Savitri-Invoice-$shortId.pdf',
    );
  }

  static Future<Uint8List> buildInvoiceBytes(OrderModel order) async {
    final shortId =
        order.id.length > 8 ? order.id.substring(0, 8).toUpperCase() : order.id;
    final doc = pw.Document();
    doc.addPage(
      pw.MultiPage(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(32),
        build: (context) => [
          pw.Container(
            padding: const pw.EdgeInsets.all(22),
            decoration: pw.BoxDecoration(
              color: const PdfColor.fromInt(0xFF3E141B),
              borderRadius: pw.BorderRadius.circular(10),
              border: pw.Border.all(
                color: const PdfColor.fromInt(0xFFD4AF37),
                width: 1.2,
              ),
            ),
            child: pw.Row(
              mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
              children: [
                pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                  children: [
                    pw.Text(
                      'SAVITRI SAREE MANDIR',
                      style: pw.TextStyle(
                        color: const PdfColor.fromInt(0xFFD4AF37),
                        fontSize: 17,
                        fontWeight: pw.FontWeight.bold,
                      ),
                    ),
                    pw.SizedBox(height: 4),
                    pw.Text(
                      'Authentic Handloom & Silk Sarees',
                      style: const pw.TextStyle(
                        color: PdfColors.white,
                        fontSize: 10,
                      ),
                    ),
                  ],
                ),
                pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.end,
                  children: [
                    pw.Text(
                      'TAX INVOICE',
                      style: pw.TextStyle(
                        color: PdfColors.white,
                        fontSize: 14,
                        fontWeight: pw.FontWeight.bold,
                      ),
                    ),
                    pw.SizedBox(height: 4),
                    pw.Text(
                      'Order #$shortId',
                      style: const pw.TextStyle(
                        color: PdfColor.fromInt(0xFFD4AF37),
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 18),
          pw.Container(
            padding: const pw.EdgeInsets.all(14),
            decoration: pw.BoxDecoration(
              color: const PdfColor.fromInt(0xFFFAF6F0),
              borderRadius: pw.BorderRadius.circular(8),
              border: pw.Border.all(color: const PdfColor.fromInt(0xFFE7DDD0)),
            ),
            child: pw.Row(
              mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Expanded(
                  child: pw.Column(
                    crossAxisAlignment: pw.CrossAxisAlignment.start,
                    children: [
                      pw.Text(
                        'BILLED TO',
                        style: pw.TextStyle(
                          fontSize: 9,
                          fontWeight: pw.FontWeight.bold,
                          color: const PdfColor.fromInt(0xFF5C1724),
                        ),
                      ),
                      pw.SizedBox(height: 5),
                      if (order.shippingAddress != null &&
                          order.shippingAddress!.fullName.isNotEmpty)
                        pw.Text(
                          order.shippingAddress!.fullName,
                          style: pw.TextStyle(
                            fontWeight: pw.FontWeight.bold,
                            fontSize: 11,
                          ),
                        ),
                      if (order.shippingAddress != null &&
                          order.shippingAddress!.address.isNotEmpty)
                        pw.Text(
                          order.shippingAddress!.address,
                          style: const pw.TextStyle(fontSize: 10),
                        ),
                      if (order.shippingAddress != null)
                        pw.Text(
                          [
                            order.shippingAddress!.city,
                            order.shippingAddress!.state,
                            order.shippingAddress!.pincode,
                          ].where((s) => s.trim().isNotEmpty).join(', '),
                          style: const pw.TextStyle(fontSize: 10),
                        ),
                      if (order.shippingAddress != null &&
                          order.shippingAddress!.phone.isNotEmpty)
                        pw.Text(
                          'Phone: ${order.shippingAddress!.phone}',
                          style: const pw.TextStyle(fontSize: 10),
                        ),
                    ],
                  ),
                ),
                pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.end,
                  children: [
                    pw.Text(
                      'ORDER DETAILS',
                      style: pw.TextStyle(
                        fontSize: 9,
                        fontWeight: pw.FontWeight.bold,
                        color: const PdfColor.fromInt(0xFF5C1724),
                      ),
                    ),
                    pw.SizedBox(height: 5),
                    pw.Text(
                      'Date: ${_formatDate(order.createdAt)}',
                      style: const pw.TextStyle(fontSize: 10),
                    ),
                    pw.Text(
                      'Status: ${order.status.toUpperCase()}',
                      style: const pw.TextStyle(fontSize: 10),
                    ),
                    pw.Text(
                      'Payment: ${order.paymentMethod.toUpperCase()}',
                      style: const pw.TextStyle(fontSize: 10),
                    ),
                    if (order.trackingId != null && order.trackingId!.isNotEmpty)
                      pw.Text(
                        'Tracking: ${order.trackingId}',
                        style: const pw.TextStyle(fontSize: 10),
                      ),
                  ],
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 20),
          pw.TableHelper.fromTextArray(
            headers: ['Saree Item', 'Qty', 'Unit Price', 'Amount'],
            data: order.items
                .map(
                  (item) => [
                    item.name,
                    '${item.quantity}',
                    'INR ${item.price}',
                    'INR ${item.price * item.quantity}',
                  ],
                )
                .toList(),
            headerStyle: pw.TextStyle(
              fontWeight: pw.FontWeight.bold,
              color: PdfColors.white,
              fontSize: 10,
            ),
            headerDecoration: const pw.BoxDecoration(
              color: PdfColor.fromInt(0xFF5C1724),
            ),
            cellStyle: const pw.TextStyle(fontSize: 10),
            oddRowDecoration: const pw.BoxDecoration(
              color: PdfColor.fromInt(0xFFFAF6F0),
            ),
            border: pw.TableBorder.all(
              color: const PdfColor.fromInt(0xFFE7DDD0),
              width: 0.6,
            ),
            cellPadding: const pw.EdgeInsets.symmetric(
              horizontal: 10,
              vertical: 8,
            ),
          ),
          pw.SizedBox(height: 18),
          pw.Align(
            alignment: pw.Alignment.centerRight,
            child: pw.Container(
              width: 210,
              padding: const pw.EdgeInsets.all(12),
              decoration: pw.BoxDecoration(
                color: const PdfColor.fromInt(0xFFFAF6F0),
                borderRadius: pw.BorderRadius.circular(8),
                border: pw.Border.all(
                  color: const PdfColor.fromInt(0xFFE7DDD0),
                ),
              ),
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.stretch,
                children: [
                  pw.Row(
                    mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                    children: [
                      pw.Text(
                        'Shipping',
                        style: const pw.TextStyle(fontSize: 10),
                      ),
                      pw.Text(
                        'FREE',
                        style: pw.TextStyle(
                          fontSize: 10,
                          fontWeight: pw.FontWeight.bold,
                          color: const PdfColor.fromInt(0xFF15803D),
                        ),
                      ),
                    ],
                  ),
                  pw.Divider(color: const PdfColor.fromInt(0xFFE7DDD0)),
                  pw.Row(
                    mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                    children: [
                      pw.Text(
                        'Grand Total',
                        style: pw.TextStyle(
                          fontSize: 12,
                          fontWeight: pw.FontWeight.bold,
                        ),
                      ),
                      pw.Text(
                        'INR ${order.total}',
                        style: pw.TextStyle(
                          fontSize: 13,
                          fontWeight: pw.FontWeight.bold,
                          color: const PdfColor.fromInt(0xFF5C1724),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          pw.SizedBox(height: 28),
          pw.Divider(color: PdfColors.grey300),
          pw.Text(
            'Thank you for shopping with Savitri Saree Mandir | contact@savitrisarees.com',
            style: const pw.TextStyle(fontSize: 9, color: PdfColors.grey600),
          ),
        ],
      ),
    );
    return doc.save();
  }

  static Future<void> shareInvoiceBytes(
    Uint8List bytes,
    String fileName,
  ) async {
    await Printing.sharePdf(bytes: bytes, filename: fileName);
  }

  static Future<String?> _savePdfToDevice({
    required Uint8List bytes,
    required String fileName,
  }) async {
    if (kIsWeb) return null;
    if (Platform.isAndroid) {
      try {
        final publicDownloads = Directory('/storage/emulated/0/Download');
        if (await publicDownloads.exists()) {
          final file = File('${publicDownloads.path}/$fileName');
          await file.writeAsBytes(bytes, flush: true);
          return file.path;
        }
      } catch (_) {
        // Scoped storage fallback below
      }
    }
    try {
      final dir =
          (await getDownloadsDirectory()) ??
          await getApplicationDocumentsDirectory();
      final file = File('${dir.path}/$fileName');
      await file.writeAsBytes(bytes, flush: true);
      return file.path;
    } catch (_) {
      return null;
    }
  }
}

