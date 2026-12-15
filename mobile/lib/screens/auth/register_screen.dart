import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/validators.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';

class RegisterScreen extends StatefulWidget {
  final AuthProvider authProvider;
  final StoreProvider? storeProvider;

  const RegisterScreen({
    super.key,
    required this.authProvider,
    this.storeProvider,
  });

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmController = TextEditingController();

  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  String? _errorMessage;

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() => _errorMessage = null);
    try {
      await widget.authProvider.register(
        name: _nameController.text,
        email: _emailController.text,
        phone: _phoneController.text,
        password: _passwordController.text,
      );
      if (widget.storeProvider != null) {
        unawaited(widget.storeProvider!.syncWithServer().catchError((_) {}));
      }
      if (!mounted) return;
      Navigator.of(context).pushNamedAndRemoveUntil('/home', (_) => false);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _errorMessage = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(
        () => _errorMessage = 'Registration failed. Please try again.',
      );
    }
  }

  InputDecoration _buildInputDecoration({
    required String hintText,
    required IconData prefixIcon,
    Widget? suffixIcon,
  }) {
    final baseBorder = OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: AppTheme.border),
    );
    return InputDecoration(
      hintText: hintText,
      prefixIcon: Icon(prefixIcon, color: AppTheme.primary, size: 20),
      suffixIcon: suffixIcon,
      filled: true,
      fillColor: AppTheme.background,
      border: baseBorder,
      enabledBorder: baseBorder,
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: AppTheme.primary, width: 1.5),
      ),
    );
  }

  Widget _buildFieldLabel(String text) {
    return Text(
      text,
      style: const TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.9,
        color: AppTheme.textMuted,
      ),
    );
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _passwordController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final topInset = MediaQuery.of(context).padding.top;
    final bottomInset = MediaQuery.of(context).padding.bottom;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: AppTheme.background,
        body: LayoutBuilder(
          builder: (context, constraints) {
            return SingleChildScrollView(
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: constraints.maxHeight),
                child: IntrinsicHeight(
                  child: Stack(
                    children: [
                      // Full-bleed Maroon & Gold Hero Backdrop
                      Positioned(
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 320 + topInset,
                        child: Container(
                          decoration: const BoxDecoration(
                            color: Color(0xFF2B0D13),
                            borderRadius: BorderRadius.vertical(
                              bottom: Radius.circular(32),
                            ),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: Stack(
                            fit: StackFit.expand,
                            children: [
                              Opacity(
                                opacity: 0.22,
                                child: Image.asset(
                                  'assets/images/onboarding-2.jpg',
                                  fit: BoxFit.cover,
                                  alignment: Alignment.center,
                                  errorBuilder: (_, _, _) =>
                                      const SizedBox.shrink(),
                                ),
                              ),
                              const DecoratedBox(
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    begin: Alignment.topCenter,
                                    end: Alignment.bottomCenter,
                                    colors: [
                                      Color(0xCC1A0A0D),
                                      Color(0xE6381118),
                                      Color(0xFF260B10),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),

                      // Foreground Content
                      Padding(
                        padding: EdgeInsets.fromLTRB(
                          20,
                          topInset + 10,
                          20,
                          bottomInset + 24,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Align(
                              alignment: Alignment.centerLeft,
                              child: Container(
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(20),
                                  border: Border.all(color: Colors.white24),
                                ),
                                child: TextButton.icon(
                                  onPressed: () => Navigator.of(context).pop(),
                                  icon: const Icon(Icons.arrow_back, size: 17),
                                  label: const Text(
                                    'Back',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                      fontSize: 13,
                                    ),
                                  ),
                                  style: TextButton.styleFrom(
                                    foregroundColor: Colors.white,
                                    minimumSize: Size.zero,
                                    tapTargetSize:
                                        MaterialTapTargetSize.shrinkWrap,
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 12,
                                      vertical: 7,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            Expanded(
                              child: Center(
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    const SizedBox(height: 12),
                                    Center(
                                      child: Container(
                                        width: 48,
                                        height: 48,
                                        decoration: BoxDecoration(
                                          color: AppTheme.background,
                                          borderRadius: BorderRadius.circular(
                                            14,
                                          ),
                                          border: Border.all(
                                            color: AppTheme.secondary
                                                .withValues(alpha: 0.75),
                                            width: 1.5,
                                          ),
                                        ),
                                        clipBehavior: Clip.antiAlias,
                                        child: Transform.scale(
                                          scale: 1.08,
                                          child: Image.asset(
                                            'assets/images/savitri-logo.jpg',
                                            fit: BoxFit.cover,
                                          ),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 14),
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.center,
                                      children: [
                                        Container(
                                          width: 22,
                                          height: 2,
                                          color: AppTheme.secondary,
                                        ),
                                        const SizedBox(width: 8),
                                        const Text(
                                          'SAVITRI SAREE MANDIR',
                                          style: TextStyle(
                                            color: AppTheme.secondary,
                                            fontSize: 11,
                                            fontWeight: FontWeight.w700,
                                            letterSpacing: 2.2,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 8),
                                    const Text(
                                      'Create Account',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        fontFamily: 'Georgia',
                                        fontSize: 28,
                                        fontWeight: FontWeight.bold,
                                        color: Colors.white,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    const Text(
                                      'Join us to explore authentic handloom sarees',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        color: Colors.white70,
                                        fontSize: 13.5,
                                      ),
                                    ),
                                    const SizedBox(height: 22),
                                    Container(
                                      padding: const EdgeInsets.fromLTRB(
                                        20,
                                        22,
                                        20,
                                        22,
                                      ),
                                      decoration: BoxDecoration(
                                        color: AppTheme.surface,
                                        borderRadius: BorderRadius.circular(24),
                                        border: Border.all(
                                          color: AppTheme.border,
                                        ),
                                        boxShadow: [
                                          BoxShadow(
                                            color: const Color(
                                              0xFF3E141B,
                                            ).withValues(alpha: 0.08),
                                            blurRadius: 24,
                                            offset: const Offset(0, 10),
                                          ),
                                        ],
                                      ),
                                      child: Form(
                                        key: _formKey,
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.stretch,
                                          children: [
                                            if (_errorMessage != null) ...[
                                              Container(
                                                padding: const EdgeInsets.all(
                                                  12,
                                                ),
                                                decoration: BoxDecoration(
                                                  color: AppTheme.error
                                                      .withValues(alpha: 0.08),
                                                  borderRadius:
                                                      BorderRadius.circular(12),
                                                  border: Border.all(
                                                    color: AppTheme.error
                                                        .withValues(
                                                          alpha: 0.35,
                                                        ),
                                                  ),
                                                ),
                                                child: Row(
                                                  children: [
                                                    const Icon(
                                                      Icons.error_outline,
                                                      color: AppTheme.error,
                                                      size: 18,
                                                    ),
                                                    const SizedBox(width: 8),
                                                    Expanded(
                                                      child: Text(
                                                        _errorMessage!,
                                                        style: const TextStyle(
                                                          color: AppTheme.error,
                                                          fontSize: 13,
                                                        ),
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                              const SizedBox(height: 16),
                                            ],
                                            _buildFieldLabel('FULL NAME'),
                                            const SizedBox(height: 6),
                                            TextFormField(
                                              controller: _nameController,
                                              textInputAction:
                                                  TextInputAction.next,
                                              validator:
                                                  Validators.validateName,
                                              decoration:
                                                  _buildInputDecoration(
                                                    hintText:
                                                        'Enter your full name',
                                                    prefixIcon:
                                                        Icons.person_outline,
                                                  ),
                                            ),
                                            const SizedBox(height: 14),
                                            _buildFieldLabel('EMAIL ADDRESS'),
                                            const SizedBox(height: 6),
                                            TextFormField(
                                              controller: _emailController,
                                              keyboardType:
                                                  TextInputType.emailAddress,
                                              textInputAction:
                                                  TextInputAction.next,
                                              validator:
                                                  Validators.validateEmail,
                                              decoration:
                                                  _buildInputDecoration(
                                                    hintText: 'you@example.com',
                                                    prefixIcon:
                                                        Icons.email_outlined,
                                                  ),
                                            ),
                                            const SizedBox(height: 14),
                                            _buildFieldLabel('MOBILE NUMBER'),
                                            const SizedBox(height: 6),
                                            TextFormField(
                                              controller: _phoneController,
                                              keyboardType: TextInputType.phone,
                                              textInputAction:
                                                  TextInputAction.next,
                                              inputFormatters: [
                                                FilteringTextInputFormatter
                                                    .digitsOnly,
                                                LengthLimitingTextInputFormatter(
                                                  10,
                                                ),
                                              ],
                                              validator: (value) {
                                                final t = (value ?? '').trim();
                                                if (t.isEmpty) {
                                                  return 'Mobile number is required';
                                                }
                                                if (!RegExp(r'^[6789]\d{9}$')
                                                    .hasMatch(t)) {
                                                  return 'Enter a valid 10-digit mobile number';
                                                }
                                                return null;
                                              },
                                              decoration:
                                                  _buildInputDecoration(
                                                    hintText:
                                                        '10-digit mobile number',
                                                    prefixIcon:
                                                        Icons.phone_outlined,
                                                  ),
                                            ),
                                            const SizedBox(height: 14),
                                            _buildFieldLabel('PASSWORD'),
                                            const SizedBox(height: 6),
                                            TextFormField(
                                              controller: _passwordController,
                                              obscureText: _obscurePassword,
                                              textInputAction:
                                                  TextInputAction.next,
                                              validator:
                                                  Validators.validatePassword,
                                              decoration: _buildInputDecoration(
                                                hintText:
                                                    '8–18 chars, no spaces',
                                                prefixIcon: Icons.lock_outline,
                                                suffixIcon: IconButton(
                                                  icon: Icon(
                                                    _obscurePassword
                                                        ? Icons
                                                              .visibility_outlined
                                                        : Icons
                                                              .visibility_off_outlined,
                                                    color: AppTheme.textMuted,
                                                  ),
                                                  onPressed: () => setState(
                                                    () => _obscurePassword =
                                                        !_obscurePassword,
                                                  ),
                                                ),
                                              ),
                                            ),
                                            const SizedBox(height: 14),
                                            _buildFieldLabel(
                                              'CONFIRM PASSWORD',
                                            ),
                                            const SizedBox(height: 6),
                                            TextFormField(
                                              controller: _confirmController,
                                              obscureText: _obscureConfirm,
                                              textInputAction:
                                                  TextInputAction.done,
                                              validator: (v) =>
                                                  Validators.validateConfirmPassword(
                                                    v,
                                                    _passwordController.text,
                                                  ),
                                              onFieldSubmitted: (_) =>
                                                  _submit(),
                                              decoration: _buildInputDecoration(
                                                hintText:
                                                    'Re-enter your password',
                                                prefixIcon:
                                                    Icons.lock_reset_outlined,
                                                suffixIcon: IconButton(
                                                  icon: Icon(
                                                    _obscureConfirm
                                                        ? Icons
                                                              .visibility_outlined
                                                        : Icons
                                                              .visibility_off_outlined,
                                                    color: AppTheme.textMuted,
                                                  ),
                                                  onPressed: () => setState(
                                                    () => _obscureConfirm =
                                                        !_obscureConfirm,
                                                  ),
                                                ),
                                              ),
                                            ),
                                            const SizedBox(height: 22),
                                            ListenableBuilder(
                                              listenable: widget.authProvider,
                                              builder: (context, _) {
                                                final loading = widget
                                                    .authProvider
                                                    .isLoading;
                                                return SizedBox(
                                                  height: 52,
                                                  child: ElevatedButton(
                                                    onPressed: loading
                                                        ? null
                                                        : _submit,
                                                    style: ElevatedButton.styleFrom(
                                                      backgroundColor:
                                                          AppTheme.primary,
                                                      foregroundColor:
                                                          Colors.white,
                                                      elevation: 0,
                                                      shape: RoundedRectangleBorder(
                                                        borderRadius:
                                                            BorderRadius.circular(
                                                              16,
                                                            ),
                                                      ),
                                                    ),
                                                    child: loading
                                                        ? const SizedBox(
                                                            width: 22,
                                                            height: 22,
                                                            child: CircularProgressIndicator(
                                                              strokeWidth: 2.2,
                                                              color:
                                                                  Colors.white,
                                                            ),
                                                          )
                                                        : const Text(
                                                            'Create Account',
                                                            style: TextStyle(
                                                              fontSize: 15.5,
                                                              fontWeight:
                                                                  FontWeight
                                                                      .bold,
                                                              letterSpacing:
                                                                  0.4,
                                                            ),
                                                          ),
                                                  ),
                                                );
                                              },
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 18),
                                    Row(
                                      children: [
                                        const Expanded(
                                          child: Divider(
                                            color: AppTheme.border,
                                          ),
                                        ),
                                        Padding(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 12,
                                          ),
                                          child: Text(
                                            'ALREADY HAVE AN ACCOUNT?',
                                            style: TextStyle(
                                              fontSize: 10.5,
                                              fontWeight: FontWeight.w700,
                                              letterSpacing: 1.4,
                                              color: AppTheme.textMuted
                                                  .withValues(alpha: 0.8),
                                            ),
                                          ),
                                        ),
                                        const Expanded(
                                          child: Divider(
                                            color: AppTheme.border,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 10),
                                    Center(
                                      child: TextButton(
                                        onPressed: () =>
                                            Navigator.of(context).pop(),
                                        child: const Text(
                                          'Sign In',
                                          style: TextStyle(
                                            fontWeight: FontWeight.bold,
                                            fontSize: 14.5,
                                            color: AppTheme.primary,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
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
          },
        ),
      ),
    );
  }
}
