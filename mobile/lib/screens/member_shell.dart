import 'package:flutter/material.dart';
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

  @override
  Widget build(BuildContext context) {
    final pages = [
      MemberHomeScreen(
        api: widget.api,
        onOpenQr: () => setState(() => _index = 1),
      ),
      MemberQrScreen(api: widget.api),
      ProfileScreen(api: widget.api),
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
    );
  }
}
