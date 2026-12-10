import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/validators.dart';
import '../../models/order.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';

class PersonalDetailsScreen extends StatefulWidget {
  final AuthProvider authProvider;
  final StoreProvider storeProvider;

  const PersonalDetailsScreen({
    super.key,
    required this.authProvider,
    required this.storeProvider,
  });

  @override
  State<PersonalDetailsScreen> createState() => _PersonalDetailsScreenState();
}

class _PersonalDetailsScreenState extends State<PersonalDetailsScreen> {
  final _formKey = GlobalKey<FormState>();
  final _imagePicker = ImagePicker();
  bool _editing = false;
  bool _saving = false;

  late TextEditingController _nameCtrl;
  late TextEditingController _phoneCtrl;
  late TextEditingController _addressCtrl;
  late TextEditingController _cityCtrl;
  late TextEditingController _stateCtrl;
  late TextEditingController _pincodeCtrl;

  @override
  void initState() {
    super.initState();
    _syncControllers();
  }

  void _syncControllers() {
    final user = widget.authProvider.user;
    final addr = widget.storeProvider.savedAddress;
    _nameCtrl = TextEditingController(text: user?.name ?? '');
    _phoneCtrl = TextEditingController(
      text: (user?.phone?.isNotEmpty ?? false) ? user!.phone! : addr.phone,
    );
    _addressCtrl = TextEditingController(
      text: (user?.address?.isNotEmpty ?? false)
          ? user!.address!
          : addr.address,
    );
    _cityCtrl = TextEditingController(
      text: (user?.city?.isNotEmpty ?? false) ? user!.city! : addr.city,
    );
    _stateCtrl = TextEditingController(
      text: (user?.state?.isNotEmpty ?? false) ? user!.state! : addr.state,
    );
    _pincodeCtrl = TextEditingController(
      text: (user?.pincode?.isNotEmpty ?? false)
          ? user!.pincode!
          : addr.pincode,
    );
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _addressCtrl.dispose();
    _cityCtrl.dispose();
    _stateCtrl.dispose();
    _pincodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickAvatar(ImageSource source) async {
    try {
      final file = await _imagePicker.pickImage(
        source: source,
        maxWidth: 512,
        maxHeight: 512,
        imageQuality: 80,
      );
      if (file == null) return;
      final bytes = await file.readAsBytes();
      await widget.authProvider.updateAvatar(bytes);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile photo updated')),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Unable to update profile photo')),
      );
    }
  }

  void _showChangeProfileSheet() {
    final hasAvatar = widget.authProvider.avatarBytes != null;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 8),
                child: Text(
                  'Change Profile Photo',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textDark,
                  ),
                ),
              ),
              ListTile(
                leading: const Icon(
                  Icons.photo_library_outlined,
                  color: AppTheme.primary,
                ),
                title: const Text('Choose from Gallery'),
                onTap: () {
                  Navigator.of(ctx).pop();
                  _pickAvatar(ImageSource.gallery);
                },
              ),
              ListTile(
                leading: const Icon(
                  Icons.camera_alt_outlined,
                  color: AppTheme.primary,
                ),
                title: const Text('Take Photo'),
                onTap: () {
                  Navigator.of(ctx).pop();
                  _pickAvatar(ImageSource.camera);
                },
              ),
              if (hasAvatar)
                ListTile(
                  leading: const Icon(
                    Icons.delete_outline,
                    color: AppTheme.error,
                  ),
                  title: const Text(
                    'Remove Photo',
                    style: TextStyle(color: AppTheme.error),
                  ),
                  onTap: () async {
                    Navigator.of(ctx).pop();
                    await widget.authProvider.updateAvatar(null);
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Profile photo removed')),
                    );
                  },
                ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    try {
      await widget.authProvider.updateProfile(
        name: _nameCtrl.text,
        phone: _phoneCtrl.text,
        address: _addressCtrl.text,
        city: _cityCtrl.text,
        state: _stateCtrl.text,
        pincode: _pincodeCtrl.text,
      );
      final nameParts = _nameCtrl.text.trim().split(RegExp(r'\s+'));
      await widget.storeProvider.saveAddress(
        ShippingAddress(
          first: nameParts.isNotEmpty ? nameParts.first : '',
          last: nameParts.length > 1 ? nameParts.sublist(1).join(' ') : '',
          email: widget.authProvider.user?.email ?? '',
          phone: _phoneCtrl.text.trim(),
          address: _addressCtrl.text.trim(),
          city: _cityCtrl.text.trim(),
          state: _stateCtrl.text.trim(),
          pincode: _pincodeCtrl.text.trim(),
        ),
      );
      if (!mounted) return;
      setState(() => _editing = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Personal details updated')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString())),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([widget.authProvider, widget.storeProvider]),
      builder: (context, _) {
        final user = widget.authProvider.user;
        final addr = widget.storeProvider.savedAddress;
        final phone =
            (user?.phone?.isNotEmpty ?? false) ? user!.phone! : addr.phone;
        final addressParts = [
          (user?.address?.isNotEmpty ?? false) ? user!.address! : addr.address,
          (user?.city?.isNotEmpty ?? false) ? user!.city! : addr.city,
          (user?.state?.isNotEmpty ?? false) ? user!.state! : addr.state,
          (user?.pincode?.isNotEmpty ?? false) ? user!.pincode! : addr.pincode,
        ].where((s) => s.trim().isNotEmpty).toList();

        return Scaffold(
          backgroundColor: AppTheme.background,
          appBar: AppBar(
            title: const Text('Personal Details'),
            actions: [
              if (!_editing)
                TextButton.icon(
                  onPressed: () {
                    _nameCtrl.text = user?.name ?? '';
                    _phoneCtrl.text = phone;
                    setState(() => _editing = true);
                  },
                  icon: const Icon(Icons.edit_outlined, size: 16),
                  label: const Text('Edit'),
                ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: AppTheme.surface,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppTheme.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        GestureDetector(
                          onTap: _showChangeProfileSheet,
                          child: Stack(
                            clipBehavior: Clip.none,
                            children: [
                              CircleAvatar(
                                radius: 28,
                                backgroundColor:
                                    AppTheme.primary.withValues(alpha: 0.12),
                                backgroundImage:
                                    widget.authProvider.avatarBytes != null
                                        ? MemoryImage(
                                            widget.authProvider.avatarBytes!,
                                          )
                                        : null,
                                child: widget.authProvider.avatarBytes == null
                                    ? Text(
                                        user?.initials ?? 'S',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 18,
                                          color: AppTheme.primary,
                                        ),
                                      )
                                    : null,
                              ),
                              Positioned(
                                right: -2,
                                bottom: -2,
                                child: Container(
                                  width: 22,
                                  height: 22,
                                  decoration: BoxDecoration(
                                    color: AppTheme.primary,
                                    shape: BoxShape.circle,
                                    border: Border.all(
                                      color: AppTheme.surface,
                                      width: 2,
                                    ),
                                  ),
                                  child: const Icon(
                                    Icons.camera_alt_outlined,
                                    size: 12,
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Personal Details',
                                style: TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 18,
                                ),
                              ),
                              Text(
                                user?.email ?? '',
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  color: AppTheme.muted,
                                ),
                              ),
                              const SizedBox(height: 4),
                              GestureDetector(
                                onTap: _showChangeProfileSheet,
                                child: const Text(
                                  'Change Profile Photo',
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                    color: AppTheme.primary,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const Divider(height: 24),
                    if (_editing)
                      Form(
                        key: _formKey,
                        child: Column(
                          children: [
                            TextFormField(
                              controller: _nameCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Full Name',
                              ),
                              validator: (v) =>
                                  (v == null || v.trim().isEmpty)
                                      ? null
                                      : Validators.validateName(v),
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _phoneCtrl,
                              keyboardType: TextInputType.phone,
                              maxLength: 10,
                              decoration: const InputDecoration(
                                labelText: 'Phone Number',
                                counterText: '',
                              ),
                              validator: (v) {
                                final t = (v ?? '').trim();
                                if (t.isEmpty) return null;
                                if (!RegExp(r'^[6789]\d{9}$').hasMatch(t)) {
                                  return '10 digits starting with 9, 8, 7, or 6';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _addressCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Street Address',
                              ),
                            ),
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _cityCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'City',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: TextFormField(
                                    controller: _pincodeCtrl,
                                    keyboardType: TextInputType.number,
                                    maxLength: 6,
                                    decoration: const InputDecoration(
                                      labelText: 'Pincode',
                                      counterText: '',
                                    ),
                                    validator: (v) {
                                      final t = (v ?? '').trim();
                                      if (t.isEmpty) return null;
                                      return RegExp(r'^\d{6}$').hasMatch(t)
                                          ? null
                                          : '6 digits';
                                    },
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _stateCtrl,
                              decoration: const InputDecoration(
                                labelText: 'State',
                              ),
                            ),
                            const SizedBox(height: 16),
                            Row(
                              children: [
                                Expanded(
                                  child: ElevatedButton(
                                    onPressed: _saving ? null : _save,
                                    child: Text(
                                      _saving ? 'Saving...' : 'Save Details',
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: OutlinedButton(
                                    onPressed: _saving
                                        ? null
                                        : () =>
                                            setState(() => _editing = false),
                                    child: const Text('Cancel'),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      )
                    else ...[
                      _detailRow(
                        Icons.person_outline,
                        'Full Name',
                        user?.displayName ?? '- not added -',
                      ),
                      const Divider(height: 20),
                      _detailRow(
                        Icons.mail_outline,
                        'Email ID',
                        user?.email ?? '- not added -',
                      ),
                      const Divider(height: 20),
                      _detailRow(
                        Icons.phone_outlined,
                        'Phone',
                        phone.isNotEmpty ? '+91 $phone' : '- not added -',
                      ),
                      const Divider(height: 20),
                      _detailRow(
                        Icons.location_on_outlined,
                        'Address',
                        addressParts.isNotEmpty
                            ? addressParts.join(', ')
                            : '- not added -',
                      ),
                      const Divider(height: 20),
                      _detailRow(
                        Icons.verified_user_outlined,
                        'Account',
                        'Verified Customer',
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _detailRow(IconData icon, String label, String value) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 18, color: AppTheme.primary),
        const SizedBox(width: 10),
        Text(
          label,
          style: const TextStyle(color: AppTheme.muted, fontSize: 13.5),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: const TextStyle(
              fontWeight: FontWeight.w600,
              fontSize: 13.5,
              color: AppTheme.textDark,
            ),
          ),
        ),
      ],
    );
  }
}

