import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:intl/intl.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

class ReportExportService {
  static Future<String?> exportPdfReport({
    required String defaultFileName,
    required String reportTitle,
    required Map<String, String> summary,
    required List<String> headers,
    required List<List<String>> rows,
  }) async {
    final savePath = await FilePicker.platform.saveFile(
      dialogTitle: 'Save PDF Report',
      fileName: '$defaultFileName.pdf',
      type: FileType.custom,
      allowedExtensions: const ['pdf'],
    );
    if (savePath == null) return null;

    final doc = pw.Document();
    final generatedAt = DateFormat('dd MMM yyyy, hh:mm a').format(DateTime.now());

    doc.addPage(
      pw.MultiPage(
        pageFormat: PdfPageFormat.a4,
        build: (context) => [
          pw.Header(
            level: 0,
            child: pw.Row(
              mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
              children: [
                pw.Text(
                  'Savitri Saree — $reportTitle',
                  style: pw.TextStyle(
                    fontSize: 18,
                    fontWeight: pw.FontWeight.bold,
                  ),
                ),
                pw.Text(
                  generatedAt,
                  style: const pw.TextStyle(fontSize: 10),
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 10),
          pw.Wrap(
            spacing: 16,
            runSpacing: 8,
            children: summary.entries
                .map(
                  (e) => pw.Container(
                    padding: const pw.EdgeInsets.all(8),
                    decoration: pw.BoxDecoration(
                      border: pw.Border.all(color: PdfColors.grey400),
                      borderRadius: pw.BorderRadius.circular(4),
                    ),
                    child: pw.Column(
                      crossAxisAlignment: pw.CrossAxisAlignment.start,
                      children: [
                        pw.Text(
                          e.key,
                          style: const pw.TextStyle(
                            fontSize: 9,
                            color: PdfColors.grey700,
                          ),
                        ),
                        pw.Text(
                          e.value,
                          style: pw.TextStyle(
                            fontSize: 13,
                            fontWeight: pw.FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  ),
                )
                .toList(),
          ),
          pw.SizedBox(height: 16),
          pw.TableHelper.fromTextArray(
            headers: headers,
            data: rows,
            headerStyle: pw.TextStyle(
              fontWeight: pw.FontWeight.bold,
              color: PdfColors.white,
            ),
            headerDecoration: const pw.BoxDecoration(
              color: PdfColor.fromInt(0xFF5C1724),
            ),
            cellPadding: const pw.EdgeInsets.all(6),
            cellStyle: const pw.TextStyle(fontSize: 9),
          ),
        ],
      ),
    );

    final file = File(savePath);
    await file.writeAsBytes(await doc.save());
    return savePath;
  }

  static Future<String?> exportCsvReport({
    required String defaultFileName,
    required List<String> headers,
    required List<List<String>> rows,
  }) async {
    final savePath = await FilePicker.platform.saveFile(
      dialogTitle: 'Save Excel (CSV) Report',
      fileName: '$defaultFileName.csv',
      type: FileType.custom,
      allowedExtensions: const ['csv'],
    );
    if (savePath == null) return null;

    String escape(String cell) {
      final escaped = cell.replaceAll('"', '""');
      return '"$escaped"';
    }

    final buffer = StringBuffer();
    buffer.writeln(headers.map(escape).join(','));
    for (final row in rows) {
      buffer.writeln(row.map(escape).join(','));
    }
    await File(savePath).writeAsString(buffer.toString());
    return savePath;
  }
}

