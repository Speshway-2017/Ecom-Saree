import 'dart:async';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../core/theme/app_theme.dart';

/// Shows a dialog allowing the user to configure, test, or reset the backend
/// server URL at runtime so the app works on any network or server.
Future<bool> showServerSettingsDialog(BuildContext context) async {
  final saved = await showDialog<bool>(
    context: context,
    builder: (context) => const _ServerSettingsDialog(),
  );
  return saved ?? false;
}

class _ServerSettingsDialog extends StatefulWidget {
  const _ServerSettingsDialog();

  @override
  State<_ServerSettingsDialog> createState() => _ServerSettingsDialogState();
}

class _ServerSettingsDialogState extends State<_ServerSettingsDialog> {
  late final TextEditingController _controller = TextEditingController(
    text: ApiConfig.baseUrl,
  );
  bool _testing = false;
  bool? _testSuccess;
  String? _statusMessage;

  Future<void> _testConnection() async {
    final normalized = ApiConfig.normalizeUrl(_controller.text);
    final uri = Uri.tryParse(normalized);
    if (normalized.isEmpty || uri == null || !uri.hasAuthority) {
      setState(() {
        _testSuccess = false;
        _statusMessage = 'Enter a valid server URL (e.g. http://192.168.1.5:3001)';
      });
      return;
    }

    setState(() {
      _testing = true;
      _testSuccess = null;
      _statusMessage = null;
    });

    try {
      final response = await http
          .get(
            Uri.parse('$normalized/api/health'),
            headers: const {
              'Accept': 'application/json',
              'ngrok-skip-browser-warning': 'true',
            },
          )
          .timeout(const Duration(seconds: 6));

      if (!mounted) return;
      if (response.statusCode < 500) {
        setState(() {
          _testing = false;
          _testSuccess = true;
          _statusMessage = 'Connected (${response.statusCode}) to $normalized';
        });
      } else {
        setState(() {
          _testing = false;
          _testSuccess = false;
          _statusMessage = 'Server error (${response.statusCode})';
        });
      }
    } on TimeoutException {
      if (!mounted) return;
      setState(() {
        _testing = false;
        _testSuccess = false;
        _statusMessage = 'Connection timed out. Check IP, port, or firewall.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _testing = false;
        _testSuccess = false;
        _statusMessage = 'Cannot reach $normalized';
      });
    }
  }

  Future<void> _save() async {
    final normalized = ApiConfig.normalizeUrl(_controller.text);
    final uri = Uri.tryParse(normalized);
    if (normalized.isEmpty || uri == null || !uri.hasAuthority) {
      setState(() {
        _testSuccess = false;
        _statusMessage = 'Enter a valid server URL before saving.';
      });
      return;
    }
    await ApiConfig.setBaseUrl(normalized);
    if (!mounted) return;
    Navigator.of(context).pop(true);
  }

  Future<void> _reset() async {
    await ApiConfig.resetBaseUrl();
    if (!mounted) return;
    _controller.text = ApiConfig.baseUrl;
    setState(() {
      _testSuccess = true;
      _statusMessage = 'Reset to default: ${ApiConfig.baseUrl}';
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppTheme.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      title: const Row(
        children: [
          Icon(Icons.dns_outlined, color: AppTheme.primary, size: 22),
          SizedBox(width: 10),
          Text(
            'Server Connection',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppTheme.textPrimary,
            ),
          ),
        ],
      ),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Connect to any LAN IP, emulator, or public HTTPS/ngrok server URL.',
              style: TextStyle(fontSize: 13, color: AppTheme.textMuted),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: _controller,
              keyboardType: TextInputType.url,
              autocorrect: false,
              decoration: InputDecoration(
                labelText: 'Server URL',
                hintText: 'https://your-server.com or http://192.168.1.5:3001',
                prefixIcon: const Icon(
                  Icons.link,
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
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                ActionChip(
                  label: const Text(
                    'Production (Live)',
                    style: TextStyle(fontSize: 12),
                  ),
                  onPressed: () {
                    _controller.text = ApiConfig.defaultBaseUrl;
                    setState(() {
                      _testSuccess = null;
                      _statusMessage = null;
                    });
                  },
                ),
                ActionChip(
                  label: const Text(
                    'Local Wi-Fi (192.168.1.6)',
                    style: TextStyle(fontSize: 12),
                  ),
                  onPressed: () {
                    _controller.text = 'http://192.168.1.6:3001';
                    setState(() {
                      _testSuccess = null;
                      _statusMessage = null;
                    });
                  },
                ),
                ActionChip(
                  label: const Text(
                    'localhost:3001',
                    style: TextStyle(fontSize: 12),
                  ),
                  onPressed: () {
                    _controller.text = 'http://localhost:3001';
                    setState(() {
                      _testSuccess = null;
                      _statusMessage = null;
                    });
                  },
                ),
                ActionChip(
                  label: const Text(
                    'Emulator (10.0.2.2)',
                    style: TextStyle(fontSize: 12),
                  ),
                  onPressed: () {
                    _controller.text = 'http://10.0.2.2:3001';
                    setState(() {
                      _testSuccess = null;
                      _statusMessage = null;
                    });
                  },
                ),
              ],
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _testing ? null : _testConnection,
              icon: _testing
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.wifi_tethering, size: 18),
              label: Text(_testing ? 'Testing...' : 'Test Connection'),
            ),
            if (_statusMessage != null) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: (_testSuccess == true
                          ? AppTheme.success
                          : AppTheme.error)
                      .withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: (_testSuccess == true
                            ? AppTheme.success
                            : AppTheme.error)
                        .withValues(alpha: 0.35),
                  ),
                ),
                child: Text(
                  _statusMessage!,
                  style: TextStyle(
                    fontSize: 12.5,
                    color: _testSuccess == true
                        ? AppTheme.success
                        : AppTheme.error,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _reset,
          child: const Text('Reset'),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          onPressed: _save,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppTheme.primary,
            foregroundColor: Colors.white,
          ),
          child: const Text('Save'),
        ),
      ],
    );
  }
}

