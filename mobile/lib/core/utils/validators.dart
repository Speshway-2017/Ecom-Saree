/// Input validators matched to `backend/routes/auth.js`.
class Validators {
  Validators._();

  static final RegExp _emailFormatRegex = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');
  static final RegExp _emailAllowedRegex = RegExp(r'^[a-zA-Z0-9@.]+$');
  static final RegExp _nameAllowedRegex = RegExp(
    r'^[a-zA-Z0-9]+(\s[a-zA-Z0-9]+)?$',
  );

  static String normalizeEmail(String email) => email.trim().toLowerCase();

  static String? validateEmail(String? value) {
    final normalized = normalizeEmail(value ?? '');
    if (normalized.isEmpty) {
      return 'Email is required';
    }
    if (!_emailAllowedRegex.hasMatch(normalized) ||
        !_emailFormatRegex.hasMatch(normalized)) {
      return 'Enter a valid email (letters, numbers, @ and . only)';
    }
    return null;
  }

  static String? validatePassword(String? value) {
    final password = value ?? '';
    if (password.isEmpty) {
      return 'Password is required';
    }
    if (password.contains(' ')) {
      return 'Password cannot contain spaces';
    }
    if (password.length < 8 || password.length > 18) {
      return 'Password must be 8–18 characters';
    }
    return null;
  }

  static String? validateConfirmPassword(String? value, String password) {
    if (value == null || value.isEmpty) {
      return 'Please confirm your password';
    }
    if (value != password) {
      return 'Passwords do not match';
    }
    return null;
  }

  static String? validateName(String? value) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) {
      return 'Full name is required';
    }
    if (trimmed.length < 3) {
      return 'Name must be at least 3 characters';
    }
    if (trimmed.length > 30) {
      return 'Name must be at most 30 characters';
    }
    if (!_nameAllowedRegex.hasMatch(trimmed)) {
      return 'Use letters and numbers only (one space allowed)';
    }
    final digitCount = RegExp(r'\d').allMatches(trimmed).length;
    if (digitCount > 5) {
      return 'Name can have at most 5 numbers';
    }
    return null;
  }
}

