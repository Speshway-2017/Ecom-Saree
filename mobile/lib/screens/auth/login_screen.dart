import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/validators.dart';
import '../../providers/auth_provider.dart';
import '../../providers/store_provider.dart';
import '../../widgets/server_settings_dialog.dart';

class LoginScreen extends StatefulWidget {
  final AuthProvider authProvider;
  final StoreProvider? storeProvider;

  const LoginScreen({
    super.key,
    required this.authProvider,
    this.storeProvider,
  });

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  bool _obscurePassword = true;
  bool _acceptedTerms = false;
  String? _errorMessage;

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (!_acceptedTerms) {
      setState(
        () => _errorMessage = 'Please accept the Terms & Conditions to continue',
      );
      return;
    }

    setState(() => _errorMessage = null);
    try {
      await widget.authProvider.login(
        email: _emailController.text,
        password: _passwordController.text,
      );
      if (!mounted) return;
      Navigator.of(context).pushNamedAndRemoveUntil('/home', (_) => false);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _errorMessage = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => _errorMessage = 'Unable to sign in. Please try again.');
    }
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _showTermsDialog() {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text(
          'Terms & Conditions',
          style: TextStyle(fontFamily: 'Georgia', fontWeight: FontWeight.bold),
        ),
        content: const SingleChildScrollView(
          child: Text(
            'Welcome to Savitri Saree Mandir.\n\n'
            '1. All handcrafted silk and handloom sarees are inspected for quality before dispatch.\n'
            '2. Slight variations in weave or shade under lighting are natural characteristics of authentic handloom craftsmanship.\n'
            '3. Orders may be exchanged or returned within 7 days of delivery with original tags and folding intact.\n'
            '4. Your contact details are used solely to process orders, shipping updates, and customer support.',
            style: TextStyle(fontSize: 13.5, height: 1.5),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Close'),
          ),
          ElevatedButton(
            onPressed: () {
              setState(() {
                _acceptedTerms = true;
                if (_errorMessage ==
                    'Please accept the Terms & Conditions to continue') {
                  _errorMessage = null;
                }
              });
              Navigator.of(ctx).pop();
            },
            child: const Text('Accept'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final topInset = MediaQuery.of(context).padding.top;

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
                      // Editorial Maroon & Gold Hero Backdrop
                      Positioned(
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 340 + topInset,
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
                                opacity: 0.18,
                                child: Image.asset(
                                  'assets/images/onboarding-1.jpg',
                                  fit: BoxFit.cover,
                                  alignment: const Alignment(0.36, -1.0),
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

                      // Foreground Content with Centered Card
                      Padding(
                        padding: EdgeInsets.fromLTRB(
                          20,
                          topInset + 10,
                          20,
                          24,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Container(
                                  decoration: BoxDecoration(
                                    color: Colors.white.withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(20),
                                    border: Border.all(color: Colors.white24),
                                  ),
                                  child: IconButton(
                                    tooltip: 'Server Settings',
                                    onPressed: () =>
                                        showServerSettingsDialog(context),
                                    icon: const Icon(
                                      Icons.dns_outlined,
                                      size: 18,
                                      color: Colors.white,
                                    ),
                                    constraints: const BoxConstraints(
                                      minWidth: 34,
                                      minHeight: 34,
                                    ),
                                    padding: const EdgeInsets.all(6),
                                  ),
                                ),
                                Container(
                                  decoration: BoxDecoration(
                                    color: Colors.white.withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(20),
                                    border: Border.all(color: Colors.white24),
                                  ),
                                  child: TextButton.icon(
                                    onPressed: () => Navigator.of(
                                      context,
                                    ).pushReplacementNamed('/home'),
                                    icon: const Text(
                                      'Guest',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w600,
                                        fontSize: 13,
                                      ),
                                    ),
                                    label: const Icon(
                                      Icons.chevron_right,
                                      size: 18,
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
                              ],
                            ),
                            Expanded(
                              child: Center(
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    Center(
                                      child: Container(
                                        width: 84,
                                        height: 84,
                                        decoration: BoxDecoration(
                                          color: AppTheme.background,
                                          borderRadius: BorderRadius.circular(
                                            20,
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
                                    const SizedBox(height: 16),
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
                                      'Welcome Back',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        fontFamily: 'Georgia',
                                        fontSize: 30,
                                        fontWeight: FontWeight.bold,
                                        color: Colors.white,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    const Text(
                                      'Sign in to continue your handloom shopping',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        color: Colors.white70,
                                        fontSize: 13.5,
                                      ),
                                    ),
                                    const SizedBox(height: 24),
                                    Container(
                                      padding: const EdgeInsets.fromLTRB(
                                        20,
                                        24,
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
                                            const Text(
                                              'EMAIL OR MOBILE NUMBER',
                                              style: TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w700,
                                                letterSpacing: 0.9,
                                                color: AppTheme.textMuted,
                                              ),
                                            ),
                                            const SizedBox(height: 6),
                                            TextFormField(
                                              controller: _emailController,
                                              keyboardType: TextInputType.text,
                                              textInputAction:
                                                  TextInputAction.next,
                                              validator: (value) {
                                                final raw =
                                                    (value ?? '').trim();
                                                if (raw.isEmpty) {
                                                  return 'Enter your email or mobile number';
                                                }
                                                if (raw.contains('@')) {
                                                  return Validators
                                                      .validateEmail(raw);
                                                }
                                                final digits = raw.replaceAll(
                                                  RegExp(r'\D'),
                                                  '',
                                                );
                                                final normalizedPhone =
                                                    digits.length > 10
                                                        ? digits.substring(
                                                            digits.length - 10,
                                                          )
                                                        : digits;
                                                if (!RegExp(r'^[6789]\d{9}$')
                                                    .hasMatch(
                                                  normalizedPhone,
                                                )) {
                                                  return 'Enter a valid email or 10-digit mobile number';
                                                }
                                                return null;
                                              },
                                              decoration: InputDecoration(
                                                hintText:
                                                    'Email or 10-digit mobile number',
                                                prefixIcon: const Icon(
                                                  Icons.person_outline,
                                                  color: AppTheme.primary,
                                                  size: 20,
                                                ),
                                                filled: true,
                                                fillColor: AppTheme.background,
                                                border: OutlineInputBorder(
                                                  borderRadius:
                                                      BorderRadius.circular(14),
                                                  borderSide: const BorderSide(
                                                    color: AppTheme.border,
                                                  ),
                                                ),
                                                enabledBorder:
                                                    OutlineInputBorder(
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            14,
                                                          ),
                                                      borderSide:
                                                          const BorderSide(
                                                            color:
                                                                AppTheme.border,
                                                          ),
                                                    ),
                                                focusedBorder:
                                                    OutlineInputBorder(
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            14,
                                                          ),
                                                      borderSide:
                                                          const BorderSide(
                                                            color: AppTheme
                                                                .primary,
                                                            width: 1.5,
                                                          ),
                                                    ),
                                              ),
                                            ),
                                            const SizedBox(height: 16),
                                            const Text(
                                              'PASSWORD',
                                              style: TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w700,
                                                letterSpacing: 0.9,
                                                color: AppTheme.textMuted,
                                              ),
                                            ),
                                            const SizedBox(height: 6),
                                            TextFormField(
                                              controller: _passwordController,
                                              obscureText: _obscurePassword,
                                              textInputAction:
                                                  TextInputAction.done,
                                              validator:
                                                  Validators.validatePassword,
                                              onFieldSubmitted: (_) =>
                                                  _submit(),
                                              decoration: InputDecoration(
                                                hintText: 'Enter your password',
                                                prefixIcon: const Icon(
                                                  Icons.lock_outline,
                                                  color: AppTheme.primary,
                                                  size: 20,
                                                ),
                                                filled: true,
                                                fillColor: AppTheme.background,
                                                border: OutlineInputBorder(
                                                  borderRadius:
                                                      BorderRadius.circular(14),
                                                  borderSide: const BorderSide(
                                                    color: AppTheme.border,
                                                  ),
                                                ),
                                                enabledBorder:
                                                    OutlineInputBorder(
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            14,
                                                          ),
                                                      borderSide:
                                                          const BorderSide(
                                                            color:
                                                                AppTheme.border,
                                                          ),
                                                    ),
                                                focusedBorder:
                                                    OutlineInputBorder(
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            14,
                                                          ),
                                                      borderSide:
                                                          const BorderSide(
                                                            color: AppTheme
                                                                .primary,
                                                            width: 1.5,
                                                          ),
                                                    ),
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
                                            Align(
                                              alignment: Alignment.centerRight,
                                              child: TextButton(
                                                onPressed: () =>
                                                    Navigator.of(
                                                      context,
                                                    ).pushNamed(
                                                      '/forgot-password',
                                                    ),
                                                style: TextButton.styleFrom(
                                                  padding:
                                                      const EdgeInsets.symmetric(
                                                        horizontal: 4,
                                                        vertical: 6,
                                                      ),
                                                ),
                                                child: const Text(
                                                  'Forgot Password?',
                                                  style: TextStyle(
                                                    fontSize: 12.5,
                                                    fontWeight: FontWeight.w600,
                                                  ),
                                                ),
                                              ),
                                            ),
                                            const SizedBox(height: 4),
                                            Container(
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                    horizontal: 12,
                                                    vertical: 10,
                                                  ),
                                              decoration: BoxDecoration(
                                                color: AppTheme.background,
                                                borderRadius:
                                                    BorderRadius.circular(12),
                                                border: Border.all(
                                                  color: _acceptedTerms
                                                      ? AppTheme.primary
                                                            .withValues(
                                                              alpha: 0.4,
                                                            )
                                                      : AppTheme.border,
                                                ),
                                              ),
                                              child: Row(
                                                crossAxisAlignment:
                                                    CrossAxisAlignment.center,
                                                children: [
                                                  SizedBox(
                                                    width: 22,
                                                    height: 22,
                                                    child: Checkbox(
                                                      value: _acceptedTerms,
                                                      activeColor:
                                                          AppTheme.primary,
                                                      shape:
                                                          RoundedRectangleBorder(
                                                            borderRadius:
                                                                BorderRadius.circular(
                                                                  5,
                                                                ),
                                                          ),
                                                      onChanged: (val) {
                                                        setState(() {
                                                          _acceptedTerms =
                                                              val ?? false;
                                                          if (_acceptedTerms &&
                                                              _errorMessage ==
                                                                  'Please accept the Terms & Conditions to continue') {
                                                            _errorMessage =
                                                                null;
                                                          }
                                                        });
                                                      },
                                                    ),
                                                  ),
                                                  const SizedBox(width: 10),
                                                  Expanded(
                                                    child: Wrap(
                                                      crossAxisAlignment:
                                                          WrapCrossAlignment
                                                              .center,
                                                      children: [
                                                        GestureDetector(
                                                          onTap: () => setState(
                                                            () {
                                                              _acceptedTerms =
                                                                  !_acceptedTerms;
                                                            },
                                                          ),
                                                          child: const Text(
                                                            'I accept the ',
                                                            style: TextStyle(
                                                              fontSize: 12.5,
                                                              color: AppTheme
                                                                  .textMuted,
                                                            ),
                                                          ),
                                                        ),
                                                        GestureDetector(
                                                          onTap:
                                                              _showTermsDialog,
                                                          child: const Text(
                                                            'Terms & Conditions',
                                                            style: TextStyle(
                                                              fontSize: 12.5,
                                                              fontWeight:
                                                                  FontWeight
                                                                      .w600,
                                                              color: AppTheme
                                                                  .primary,
                                                              decoration:
                                                                  TextDecoration
                                                                      .underline,
                                                            ),
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            const SizedBox(height: 18),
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
                                                            'Sign In',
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
                                            'NEW TO SAVITRI?',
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
                                    const SizedBox(height: 14),
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.center,
                                      children: [
                                        const Text(
                                          "Don't have an account? ",
                                          style: TextStyle(
                                            color: AppTheme.textMuted,
                                            fontSize: 13.5,
                                          ),
                                        ),
                                        TextButton(
                                          onPressed: () => Navigator.of(
                                            context,
                                          ).pushNamed('/register'),
                                          style: TextButton.styleFrom(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 6,
                                            ),
                                          ),
                                          child: const Text(
                                            'Register',
                                            style: TextStyle(
                                              fontWeight: FontWeight.bold,
                                              fontSize: 13.5,
                                            ),
                                          ),
                                        ),
                                      ],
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
