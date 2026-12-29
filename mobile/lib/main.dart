import 'package:flutter/material.dart';
import 'config/app_theme.dart';
import 'services/api_service.dart';
import 'screens/welcome_screen.dart';
import 'screens/member_shell.dart';
import 'screens/head_shell.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final api = ApiService();
  await api.init();
  runApp(StageTrackApp(api: api));
}

class StageTrackApp extends StatelessWidget {
  final ApiService api;
  const StageTrackApp({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: api,
      builder: (context, _) {
        Widget home;
        if (!api.isLoggedIn) {
          home = WelcomeScreen(api: api);
        } else if (api.currentUser!.isHead) {
          home = HeadShell(api: api);
        } else {
          home = MemberShell(api: api);
        }

        return MaterialApp(
          title: 'Utkarshh Abhinaya',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.light,
          home: home,
        );
      },
    );
  }
}
