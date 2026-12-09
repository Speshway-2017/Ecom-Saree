import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';

class _OnboardingPageData {
  final String imagePath;
  final Alignment imageAlignment;
  final IconData icon;
  final String eyebrow;
  final String title;
  final String description;

  const _OnboardingPageData({
    required this.imagePath,
    this.imageAlignment = Alignment.topCenter,
    required this.icon,
    required this.eyebrow,
    required this.title,
    required this.description,
  });
}

class OnboardingScreen extends StatefulWidget {
  final AuthProvider authProvider;

  const OnboardingScreen({super.key, required this.authProvider});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _pageController = PageController();
  int _currentPage = 0;

  static const List<_OnboardingPageData> _pages = [
    _OnboardingPageData(
      imagePath: 'assets/images/onboarding-1.jpg',
      imageAlignment: Alignment(0.36, -1.0),
      icon: Icons.checkroom_outlined,
      eyebrow: 'HANDLOOM HERITAGE',
      title: 'Authentic Handloom Sarees',
      description:
          'Explore curated Kanchipuram, Banarasi, and festive silk sarees crafted by master weavers.',
    ),
    _OnboardingPageData(
      imagePath: 'assets/images/onboarding-2.jpg',
      icon: Icons.diamond_outlined,
      eyebrow: 'FESTIVE & BRIDAL',
      title: 'Curated For Every Occasion',
      description:
          'From bridal trousseaus to everyday elegance, discover bestsellers and featured collections.',
    ),
    _OnboardingPageData(
      imagePath: 'assets/images/onboarding-3.jpg',
      icon: Icons.local_shipping_outlined,
      eyebrow: 'CRAFTED FOR YOU',
      title: 'Seamless Shopping Experience',
      description:
          'Save your favorites, browse live collections, and enjoy reliable doorstep delivery.',
    ),
  ];

  Future<void> _finish() async {
    await widget.authProvider.completeOnboarding();
    if (!mounted) return;
    if (widget.authProvider.isAuthenticated) {
      Navigator.of(context).pushReplacementNamed('/home');
    } else {
      Navigator.of(context).pushReplacementNamed('/login');
    }
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isLast = _currentPage == _pages.length - 1;
    final page = _pages[_currentPage];

    return Scaffold(
      backgroundColor: const Color(0xFF1A0A0D),
      body: Stack(
        children: [
          Positioned.fill(
            child: PageView.builder(
              controller: _pageController,
              itemCount: _pages.length,
              onPageChanged: (index) => setState(() => _currentPage = index),
              itemBuilder: (context, index) {
                final slide = _pages[index];
                return Stack(
                  fit: StackFit.expand,
                  children: [
                    Image.asset(
                      slide.imagePath,
                      fit: BoxFit.cover,
                      alignment: slide.imageAlignment,
                      errorBuilder: (_, _, _) => Container(
                        decoration: const BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [Color(0xFF3E141B), Color(0xFF1A0A0D)],
                          ),
                        ),
                        child: Center(
                          child: Icon(
                            slide.icon,
                            size: 72,
                            color: AppTheme.secondary.withValues(alpha: 0.7),
                          ),
                        ),
                      ),
                    ),
                    const DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          stops: [0.0, 0.28, 0.58, 1.0],
                          colors: [
                            Color(0x881A0A0D),
                            Colors.transparent,
                            Color(0xCC1F0D10),
                            Color(0xFF1A0A0D),
                          ],
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 7,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0x661A0A0D),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: Colors.white24),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 6,
                            height: 6,
                            decoration: const BoxDecoration(
                              color: AppTheme.secondary,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '0${_currentPage + 1} / 0${_pages.length}',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 1.0,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      decoration: BoxDecoration(
                        color: const Color(0x661A0A0D),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: Colors.white24),
                      ),
                      child: TextButton(
                        onPressed: _finish,
                        style: TextButton.styleFrom(
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 7,
                          ),
                        ),
                        child: const Text(
                          'Skip',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 24,
                          height: 2,
                          color: AppTheme.secondary,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          page.eyebrow,
                          style: const TextStyle(
                            color: AppTheme.secondary,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 2.2,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      page.title,
                      style: const TextStyle(
                        fontFamily: 'Georgia',
                        fontSize: 28,
                        height: 1.15,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      page.description,
                      style: const TextStyle(
                        fontSize: 14.5,
                        height: 1.5,
                        color: Colors.white70,
                      ),
                    ),
                    const SizedBox(height: 24),
                    Row(
                      children: List.generate(_pages.length, (index) {
                        final active = index == _currentPage;
                        return AnimatedContainer(
                          duration: const Duration(milliseconds: 220),
                          margin: const EdgeInsets.only(right: 6),
                          width: active ? 28 : 8,
                          height: 6,
                          decoration: BoxDecoration(
                            color: active ? AppTheme.secondary : Colors.white24,
                            borderRadius: BorderRadius.circular(3),
                          ),
                        );
                      }),
                    ),
                    const SizedBox(height: 20),
                    SizedBox(
                      width: double.infinity,
                      height: 52,
                      child: ElevatedButton(
                        onPressed: () {
                          if (isLast) {
                            _finish();
                          } else {
                            _pageController.nextPage(
                              duration: const Duration(milliseconds: 300),
                              curve: Curves.easeOut,
                            );
                          }
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.secondary,
                          foregroundColor: const Color(0xFF1A0A0D),
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              isLast ? 'Get Started' : 'Next',
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.4,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Icon(
                              isLast
                                  ? Icons.arrow_forward_rounded
                                  : Icons.chevron_right_rounded,
                              size: 20,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

