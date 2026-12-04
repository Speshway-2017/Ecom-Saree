class User {
  final String email;
  final String? name;
  final String role;

  const User({
    required this.email,
    this.name,
    required this.role,
  });

  bool get isAdmin => role.toLowerCase() == 'admin';

  String get displayName {
    final trimmed = name?.trim() ?? '';
    if (trimmed.isNotEmpty) return trimmed;
    return email.split('@').first;
  }

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      email: (json['email'] ?? '').toString(),
      name: json['name']?.toString(),
      role: (json['role'] ?? 'user').toString(),
    );
  }
}

