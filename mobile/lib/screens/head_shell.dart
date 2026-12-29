import 'package:flutter/material.dart';
import '../services/api_service.dart';
import 'head_dashboard_screen.dart';
import 'head_scanner_screen.dart';
import 'head_map_screen.dart';
import 'head_members_screen.dart';
import 'head_logs_screen.dart';

class HeadShell extends StatefulWidget {
  final ApiService api;
  const HeadShell({super.key, required this.api});

  @override
  State<HeadShell> createState() => _HeadShellState();
}

class _HeadShellState extends State<HeadShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final pages = [
      HeadDashboardScreen(
        api: widget.api,
        onOpenScan: () => setState(() => _index = 1),
      ),
      HeadScannerScreen(api: widget.api),
      HeadMapScreen(api: widget.api),
      HeadMembersScreen(api: widget.api),
      HeadLogsScreen(api: widget.api),
    ];

    return Scaffold(
      body: pages[_index],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home_rounded),
            label: 'Home',
          ),
          NavigationDestination(
            icon: Icon(Icons.qr_code_scanner_rounded),
            selectedIcon: Icon(Icons.qr_code_scanner_rounded),
            label: 'Scan',
          ),
          NavigationDestination(
            icon: Icon(Icons.map_outlined),
            selectedIcon: Icon(Icons.map_rounded),
            label: 'Map',
          ),
          NavigationDestination(
            icon: Icon(Icons.people_outline_rounded),
            selectedIcon: Icon(Icons.people_rounded),
            label: 'Members',
          ),
          NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            selectedIcon: Icon(Icons.receipt_long_rounded),
            label: 'Logs',
          ),
        ],
      ),
    );
  }
}
