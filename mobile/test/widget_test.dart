import 'package:flutter_test/flutter_test.dart';
import 'package:stagetrack_mobile/main.dart';
import 'package:stagetrack_mobile/services/api_service.dart';

void main() {
  testWidgets('Welcome screen renders Utkarshh Abhinaya without Head Login',
      (WidgetTester tester) async {
    final api = ApiService();
    await tester.pumpWidget(StageTrackApp(api: api));
    expect(find.text('Utkarshh Abhinaya'), findsOneWidget);
    expect(find.text('Login'), findsOneWidget);
    expect(find.text('Register'), findsOneWidget);
    expect(find.text('Head Login'), findsNothing);
  });
}
