// Audit only: finite-time advancement instead of settling a repeating animation.
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../source/MobilePhoneTools/HotPotTimer/lib/main.dart';

void main() {
  testWidgets('Countdown starts without waiting for animation to settle', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const HotpotApp());
    await tester.pumpAndSettle();
    await tester.tap(find.text('脆爽毛肚').last);
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('已点').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('脆爽毛肚').last);
    await tester.pump();
    expect(find.text('15s'), findsWidgets);
    // Dart fake time advances Timer; this check only asserts the initial start.
    // Model uses DateTime.now(), so it is not a wall-clock elapsed-time test.
  });
}
