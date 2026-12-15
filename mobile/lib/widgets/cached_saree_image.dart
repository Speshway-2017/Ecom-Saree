import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

import '../core/theme/app_theme.dart';

/// Fast, disk-and-memory cached network image widget with bounded decode size.
class CachedSareeImage extends StatelessWidget {
  final String url;
  final double? width;
  final double? height;
  final BoxFit fit;
  final int memCacheWidth;
  final Widget? placeholder;
  final Widget? errorWidget;

  const CachedSareeImage({
    super.key,
    required this.url,
    this.width,
    this.height,
    this.fit = BoxFit.cover,
    this.memCacheWidth = 520,
    this.placeholder,
    this.errorWidget,
  });

  static bool _isSafeHttpUrl(String raw) {
    final uri = Uri.tryParse(raw.trim());
    if (uri == null) return false;
    return (uri.scheme == 'http' || uri.scheme == 'https') &&
        uri.host.isNotEmpty;
  }

  @override
  Widget build(BuildContext context) {
    final fallback = errorWidget ??
        Container(
          width: width,
          height: height,
          color: AppTheme.primary.withValues(alpha: 0.06),
          alignment: Alignment.center,
          child: Icon(
            Icons.checkroom_outlined,
            color: AppTheme.primary.withValues(alpha: 0.45),
            size: 32,
          ),
        );

    final trimmed = url.trim();
    if (!_isSafeHttpUrl(trimmed)) return fallback;

    return CachedNetworkImage(
      imageUrl: trimmed,
      width: width,
      height: height,
      fit: fit,
      memCacheWidth: memCacheWidth,
      maxWidthDiskCache: 960,
      fadeInDuration: const Duration(milliseconds: 120),
      placeholder: (_, _) =>
          placeholder ??
          Container(
            width: width,
            height: height,
            color: AppTheme.primary.withValues(alpha: 0.04),
          ),
      errorWidget: (_, _, _) => fallback,
    );
  }
}

