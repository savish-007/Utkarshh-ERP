import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../config/app_theme.dart';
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
  final List<int> _tabHistory = [];
  DateTime? _lastBackPress;

  void _selectTab(int nextIndex) {
    if (nextIndex == _index) return;
    HapticFeedback.selectionClick();
    setState(() {
      _tabHistory.add(_index);
      _index = nextIndex;
    });
  }

  void _handleBack() {
    if (_tabHistory.isNotEmpty) {
      setState(() => _index = _tabHistory.removeLast());
      return;
    }
    if (_index != 0) {
      setState(() => _index = 0);
      return;
    }

    final now = DateTime.now();
    if (_lastBackPress == null ||
        now.difference(_lastBackPress!) > const Duration(seconds: 2)) {
      _lastBackPress = now;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          const SnackBar(
            content: Text('Press back again to exit'),
            duration: Duration(seconds: 2),
          ),
        );
      return;
    }
    SystemNavigator.pop();
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      HeadDashboardScreen(
        api: widget.api,
        onOpenScan: () => _selectTab(1),
      ),
      HeadScannerScreen(api: widget.api),
      HeadMapScreen(api: widget.api),
      HeadMembersScreen(api: widget.api),
      HeadLogsScreen(api: widget.api),
    ];

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _handleBack();
      },
      child: Scaffold(
        body: pages[_index],
        bottomNavigationBar: Container(
          decoration: BoxDecoration(
            color: AppColors.surface,
            border: const Border(top: BorderSide(color: AppColors.border)),
            boxShadow: [
              BoxShadow(
                color: AppColors.ink.withValues(alpha: 0.04),
                blurRadius: 12,
                offset: const Offset(0, -4),
              ),
            ],
          ),
          child: NavigationBar(
            selectedIndex: _index,
            onDestinationSelected: _selectTab,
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
        ),
      ),
    );
  }
}
