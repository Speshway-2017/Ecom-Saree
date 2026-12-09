import 'package:flutter/material.dart';

import '../models/admin_models.dart';
import '../services/admin_firebase_service.dart';
import '../theme/admin_theme.dart';
import '../views/customers_view.dart';
import '../views/dashboard_view.dart';
import '../views/offers_notifications_view.dart';
import '../views/orders_view.dart';
import '../views/products_view.dart';
import '../views/reports_view.dart';

class AdminShell extends StatefulWidget {
  final AdminFirebaseService service;

  const AdminShell({super.key, required this.service});

  @override
  State<AdminShell> createState() => _AdminShellState();
}

class _AdminShellState extends State<AdminShell> {
  int _selectedIndex = 0;

  @override
  Widget build(BuildContext context) {
    final extended = MediaQuery.of(context).size.width >= 1100;

    return Scaffold(
      body: StreamBuilder<List<AdminProduct>>(
        stream: widget.service.watchProducts(),
        builder: (context, prodSnap) {
          return StreamBuilder<List<AdminOrder>>(
            stream: widget.service.watchOrders(),
            builder: (context, orderSnap) {
              return StreamBuilder<List<AdminCustomer>>(
                stream: widget.service.watchCustomers(),
                builder: (context, custSnap) {
                  return StreamBuilder<List<AdminOffer>>(
                    stream: widget.service.watchOffers(),
                    builder: (context, offerSnap) {
                      return StreamBuilder<List<AdminBanner>>(
                        stream: widget.service.watchBanners(),
                        builder: (context, bannerSnap) {
                          final products = prodSnap.data ?? const [];
                          final orders = orderSnap.data ?? const [];
                          final customers = custSnap.data ?? const [];
                          final offers = offerSnap.data ?? const [];
                          final banners = bannerSnap.data ?? const [];

                          return Row(
                            children: [
                              NavigationRail(
                                extended: extended,
                                backgroundColor: AdminTheme.primaryDark,
                                selectedIconTheme: const IconThemeData(
                                  color: AdminTheme.secondary,
                                ),
                                unselectedIconTheme: const IconThemeData(
                                  color: Colors.white70,
                                ),
                                selectedLabelTextStyle: const TextStyle(
                                  color: AdminTheme.secondary,
                                  fontWeight: FontWeight.bold,
                                ),
                                unselectedLabelTextStyle: const TextStyle(
                                  color: Colors.white70,
                                ),
                                indicatorColor:
                                    AdminTheme.secondary.withValues(alpha: 0.16),
                                leading: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 20,
                                    horizontal: 12,
                                  ),
                                  child: Text(
                                    extended ? 'Savitri Admin' : 'SS',
                                    style: const TextStyle(
                                      fontFamily: 'Georgia',
                                      color: Colors.white,
                                      fontSize: 18,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                                trailing: Expanded(
                                  child: Align(
                                    alignment: Alignment.bottomCenter,
                                    child: Padding(
                                      padding: const EdgeInsets.only(bottom: 16),
                                      child: IconButton(
                                        tooltip: 'Sign Out',
                                        icon: const Icon(
                                          Icons.logout,
                                          color: Colors.white70,
                                        ),
                                        onPressed: widget.service.signOut,
                                      ),
                                    ),
                                  ),
                                ),
                                selectedIndex: _selectedIndex,
                                onDestinationSelected: (i) =>
                                    setState(() => _selectedIndex = i),
                                destinations: const [
                                  NavigationRailDestination(
                                    icon: Icon(Icons.dashboard_outlined),
                                    label: Text('Dashboard'),
                                  ),
                                  NavigationRailDestination(
                                    icon: Icon(Icons.checkroom_outlined),
                                    label: Text('Products'),
                                  ),
                                  NavigationRailDestination(
                                    icon: Icon(Icons.inventory_2_outlined),
                                    label: Text('Orders'),
                                  ),
                                  NavigationRailDestination(
                                    icon: Icon(Icons.people_outline),
                                    label: Text('Customers'),
                                  ),
                                  NavigationRailDestination(
                                    icon: Icon(Icons.campaign_outlined),
                                    label: Text('Offers & Push'),
                                  ),
                                  NavigationRailDestination(
                                    icon: Icon(Icons.bar_chart_outlined),
                                    label: Text('Reports'),
                                  ),
                                ],
                              ),
                              Expanded(
                                child: IndexedStack(
                                  index: _selectedIndex,
                                  children: [
                                    DashboardView(
                                      products: products,
                                      orders: orders,
                                      customers: customers,
                                    ),
                                    ProductsView(
                                      products: products,
                                      service: widget.service,
                                    ),
                                    OrdersView(
                                      orders: orders,
                                      service: widget.service,
                                    ),
                                    CustomersView(
                                      customers: customers,
                                      orders: orders,
                                    ),
                                    OffersNotificationsView(
                                      offers: offers,
                                      banners: banners,
                                      customers: customers,
                                      orders: orders,
                                      service: widget.service,
                                    ),
                                    ReportsView(
                                      orders: orders,
                                      products: products,
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          );
                        },
                      );
                    },
                  );
                },
              );
            },
          );
        },
      ),
    );
  }
}

