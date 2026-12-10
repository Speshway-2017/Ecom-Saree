class ShippingAddress {
  final String first;
  final String last;
  final String email;
  final String phone;
  final String address;
  final String city;
  final String state;
  final String pincode;

  const ShippingAddress({
    this.first = '',
    this.last = '',
    this.email = '',
    this.phone = '',
    this.address = '',
    this.city = '',
    this.state = '',
    this.pincode = '',
  });

  String get fullName =>
      [first, last].where((s) => s.trim().isNotEmpty).join(' ').trim();

  bool get isComplete =>
      first.trim().isNotEmpty &&
      phone.trim().isNotEmpty &&
      address.trim().isNotEmpty &&
      city.trim().isNotEmpty &&
      state.trim().isNotEmpty &&
      pincode.trim().isNotEmpty;

  factory ShippingAddress.fromJson(Map<String, dynamic> json) {
    final rawAddr = json['address'];
    final addrLine = rawAddr is Map
        ? (rawAddr['line1'] ?? '').toString()
        : (rawAddr ?? '').toString();
    return ShippingAddress(
      first: (json['first'] ?? json['firstName'] ?? '').toString(),
      last: (json['last'] ?? json['lastName'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      phone: (json['phone'] ?? '').toString(),
      address: addrLine,
      city: (json['city'] ?? '').toString(),
      state: (json['state'] ?? '').toString(),
      pincode: (json['pincode'] ?? json['postalCode'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'first': first.trim(),
        'last': last.trim(),
        'email': email.trim(),
        'phone': phone.trim(),
        'address': address.trim(),
        'city': city.trim(),
        'state': state.trim(),
        'pincode': pincode.trim(),
      };
}

class OrderItem {
  final String productId;
  final String name;
  final int price;
  final int quantity;
  final String image;

  const OrderItem({
    required this.productId,
    required this.name,
    required this.price,
    required this.quantity,
    required this.image,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    final images = json['images'];
    String img = (json['image'] ?? '').toString();
    if (img.isEmpty && images is List && images.isNotEmpty) {
      img = images.first.toString();
    }
    return OrderItem(
      productId: (json['productId'] ?? json['id'] ?? '').toString(),
      name: (json['name'] ?? 'Saree').toString(),
      price: (json['price'] is num) ? (json['price'] as num).toInt() : 0,
      quantity: (json['quantity'] is num) ? (json['quantity'] as num).toInt() : 1,
      image: img,
    );
  }
}

class OrderModel {
  final String id;
  final String? trackingId;
  final String status;
  final String paymentMethod;
  final String paymentStatus;
  final String? razorpayPaymentId;
  final int total;
  final int? createdAt;
  final List<OrderItem> items;
  final ShippingAddress? shippingAddress;

  const OrderModel({
    required this.id,
    this.trackingId,
    required this.status,
    required this.paymentMethod,
    this.paymentStatus = '',
    this.razorpayPaymentId,
    required this.total,
    this.createdAt,
    required this.items,
    this.shippingAddress,
  });

  bool get isPaid {
    final pStatus = paymentStatus.toLowerCase();
    final method = paymentMethod.toLowerCase();
    return pStatus == 'paid' ||
        pStatus == 'success' ||
        pStatus == 'completed' ||
        (razorpayPaymentId != null && razorpayPaymentId!.isNotEmpty) ||
        method == 'razorpay' ||
        method == 'online' ||
        method == 'prepaid';
  }

  bool get isCashOnDelivery {
    if (isPaid) return false;
    final method = paymentMethod.toLowerCase();
    return method == 'cod' || method == 'cash_on_delivery';
  }

  String get firstImage =>
      items.isNotEmpty ? items.first.image : '';

  String get summaryTitle => items.isNotEmpty
      ? items.map((i) => i.name).join(', ')
      : 'Saree Order';

  factory OrderModel.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'] is List ? json['items'] as List : const [];
    final items = rawItems
        .whereType<Map<String, dynamic>>()
        .map(OrderItem.fromJson)
        .toList();

    final shipJson =
        json['shipping'] ?? json['shippingAddress'] ?? json['address'];
    final shipping = shipJson is Map<String, dynamic>
        ? ShippingAddress.fromJson(shipJson)
        : null;

    final rawTotal = (json['total'] is num)
        ? (json['total'] as num).toInt()
        : (json['amount'] is num
            ? (json['amount'] as num).toInt()
            : (json['totalAmount'] is num
                ? (json['totalAmount'] as num).toInt()
                : 0));
    final computedTotal = rawTotal > 0
        ? rawTotal
        : items.fold<int>(0, (sum, i) => sum + (i.price * i.quantity));

    final rawPayment =
        json['paymentMethod'] ??
        (shipJson is Map
            ? (shipJson['paymentMethod'] ?? shipJson['payment'])
            : null) ??
        'cod';

    final rawPaymentStatus =
        json['paymentStatus'] ??
        (shipJson is Map ? shipJson['paymentStatus'] : null) ??
        '';

    final rawRazorpayPaymentId =
        json['razorpayPaymentId'] ?? json['razorpay_payment_id'];

    return OrderModel(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      trackingId: json['trackingId']?.toString(),
      status: (json['status'] ?? 'confirmed').toString(),
      paymentMethod: rawPayment.toString(),
      paymentStatus: rawPaymentStatus.toString(),
      razorpayPaymentId: rawRazorpayPaymentId?.toString(),
      total: computedTotal,
      createdAt: json['createdAt'] is num
          ? (json['createdAt'] as num).toInt()
          : int.tryParse((json['createdAt'] ?? '').toString()),
      items: items,
      shippingAddress: shipping,
    );
  }
}

