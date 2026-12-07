class User {
  final String email;
  final String? name;
  final String role;
  final String? phone;
  final String? address;
  final String? city;
  final String? state;
  final String? pincode;
  final String? createdAt;

  const User({
    required this.email,
    this.name,
    required this.role,
    this.phone,
    this.address,
    this.city,
    this.state,
    this.pincode,
    this.createdAt,
  });

  bool get isAdmin => role.toLowerCase() == 'admin';

  String get displayName {
    final trimmed = name?.trim() ?? '';
    if (trimmed.isNotEmpty) return trimmed;
    return email.split('@').first;
  }

  String get initials {
    final parts = displayName.split(RegExp(r'\s+')).where((e) => e.isNotEmpty).take(2).toList();
    return parts.map((p) => p[0].toUpperCase()).join();
  }

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      email: (json['email'] ?? '').toString(),
      name: json['name']?.toString(),
      role: (json['role'] ?? 'user').toString(),
      phone: json['phone']?.toString(),
      address: json['address']?.toString(),
      city: json['city']?.toString(),
      state: json['state']?.toString(),
      pincode: json['pincode']?.toString(),
      createdAt: json['createdAt']?.toString(),
    );
  }
}

