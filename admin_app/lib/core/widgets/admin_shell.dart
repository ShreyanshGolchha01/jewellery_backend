import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../features/auth/presentation/auth_provider.dart';

class AdminShell extends StatelessWidget {
  const AdminShell({super.key, required this.child});

  final Widget child;

  static const _destinations = <_ShellDestination>[
    _ShellDestination(path: '/dashboard', label: 'Dashboard', icon: Icons.dashboard_outlined),
    _ShellDestination(path: '/products', label: 'Products', icon: Icons.inventory_2_outlined),
    _ShellDestination(path: '/offers', label: 'Offers', icon: Icons.local_offer_outlined),
    _ShellDestination(path: '/rates', label: 'Rates', icon: Icons.currency_rupee),
    _ShellDestination(path: '/shop', label: 'Shop Profile', icon: Icons.store_outlined),
    _ShellDestination(path: '/status', label: 'Open/Close', icon: Icons.event_available_outlined),
    _ShellDestination(path: '/banks', label: 'Bank Details', icon: Icons.account_balance_outlined),
    _ShellDestination(path: '/notifications', label: 'Notifications', icon: Icons.notifications_outlined),
    _ShellDestination(path: '/audit', label: 'Audit Logs', icon: Icons.fact_check_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();
    final location = GoRouterState.of(context).uri.path;

    final index = _destinations.indexWhere((destination) {
      if (destination.path == '/dashboard') {
        return location == '/dashboard';
      }
      return location.startsWith(destination.path);
    });

    final selectedIndex = index < 0 ? 0 : index;
    final isDesktop = MediaQuery.sizeOf(context).width >= 1000;

    return Scaffold(
      appBar: AppBar(
        title: Text(_destinations[selectedIndex].label),
        actions: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Center(
              child: Text(
                '${authProvider.session?.fullName ?? ''} (${authProvider.session?.role ?? ''})',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
          ),
          IconButton(
            tooltip: 'Logout',
            onPressed: () async {
              await context.read<AuthProvider>().logout();
              if (context.mounted) {
                context.go('/login');
              }
            },
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      drawer: isDesktop ? null : Drawer(child: _drawerList(context, selectedIndex)),
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color(0xFFF4E8D2),
              Color(0xFFF8F5EE),
              Color(0xFFE4F3EA),
            ],
          ),
        ),
        child: Row(
          children: [
            if (isDesktop)
              NavigationRail(
                selectedIndex: selectedIndex,
                minWidth: 96,
                extended: MediaQuery.sizeOf(context).width >= 1320,
                onDestinationSelected: (value) => context.go(_destinations[value].path),
                destinations: _destinations
                    .map(
                      (item) => NavigationRailDestination(
                        icon: Icon(item.icon),
                        label: Text(item.label),
                      ),
                    )
                    .toList(),
              ),
            Expanded(
              child: child,
            ),
          ],
        ),
      ),
    );
  }

  Widget _drawerList(BuildContext context, int selectedIndex) {
    return ListView(
      children: [
        const DrawerHeader(
          child: Align(
            alignment: Alignment.bottomLeft,
            child: Text(
              'Jewellery Admin',
              style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700),
            ),
          ),
        ),
        for (var index = 0; index < _destinations.length; index += 1)
          ListTile(
            leading: Icon(_destinations[index].icon),
            selected: selectedIndex == index,
            title: Text(_destinations[index].label),
            onTap: () {
              Navigator.of(context).pop();
              context.go(_destinations[index].path);
            },
          ),
      ],
    );
  }
}

class _ShellDestination {
  const _ShellDestination({required this.path, required this.label, required this.icon});

  final String path;
  final String label;
  final IconData icon;
}
