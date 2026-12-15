import 'package:flutter/material.dart';

import '../core/theme/app_theme.dart';

/// Network image widget with lazy fade-in, memory-capped decoding, and
/// automatic Cloudinary delivery optimization (`f_auto,q_auto,w_<width>`).
class LazyNetworkImage extends StatelessWidget {
  final String url;
  final BoxFit fit;
  final Alignment alignment;
  final int? cacheWidth;
  final int? cloudinaryWidth;
  final Widget? errorWidget;
  final Color placeholderColor;

  const LazyNetworkImage({
    super.key,
    required this.url,
    this.fit = BoxFit.cover,
    this.alignment = Alignment.center,
    this.cacheWidth,
    this.cloudinaryWidth,
    this.errorWidget,
    this.placeholderColor = const Color(0xFFF3ECE4),
  });

  static String optimizeUrl(String rawUrl, {int? width}) {
    if (width == null || width <= 0) return rawUrl;
    const marker = '/image/upload/';
    if (rawUrl.contains('res.cloudinary.com') &&
        rawUrl.contains(marker) &&
        !rawUrl.contains('/image/upload/f_')) {
      return rawUrl.replaceFirst(
        marker,
        '/image/upload/f_auto,q_auto,w_$width,c_limit/',
      );
    }
    return rawUrl;
  }

  @override
  Widget build(BuildContext context) {
    final effectiveUrl = optimizeUrl(url, width: cloudinaryWidth ?? cacheWidth);
    return Image.network(
      effectiveUrl,
      fit: fit,
      alignment: alignment,
      cacheWidth: cacheWidth,
      gaplessPlayback: true,
      frameBuilder: (context, child, frame, wasSynchronouslyLoaded) {
        if (wasSynchronouslyLoaded) return child;
        return AnimatedOpacity(
          opacity: frame == null ? 0.0 : 1.0,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
          child: frame == null
              ? Container(color: placeholderColor)
              : child,
        );
      },
      errorBuilder: (_, _, _) =>
          errorWidget ??
          Container(
            color: placeholderColor,
            child: const Icon(
              Icons.broken_image_outlined,
              color: AppTheme.muted,
            ),
          ),
    );
  }
}
