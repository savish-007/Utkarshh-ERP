import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../config/app_theme.dart';
import '../services/api_service.dart';
import 'member_home_screen.dart';
import 'member_qr_screen.dart';
import 'profile_screen.dart';

class MemberShell extends StatefulWidget {
  final ApiService api;
  const MemberShell({super.key, required this.api});

  @override
  State<MemberShell> createState() => _MemberShellState();
}

class _MemberShellState extends State<MemberShell> {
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
      MemberHomeScreen(
        api: widget.api,
        onOpenQr: () => _selectTab(1),
      ),
      MemberQrScreen(api: widget.api),
      ProfileScreen(api: widget.api),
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
                icon: Icon(Icons.qr_code_2_outlined),
                selectedIcon: Icon(Icons.qr_code_2_rounded),
                label: 'QR Pass',
              ),
              NavigationDestination(
                icon: Icon(Icons.person_outline_rounded),
                selectedIcon: Icon(Icons.person_rounded),
                label: 'Profile',
              ),
            ],
          ),
        ),
      ),
    );
  }
}
