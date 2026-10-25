// Audit only: run with Flutter test from the MortgagePlanner package directory.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../source/MobilePhoneTools/MortgagePlanner/lib/features/flush/flush_screen.dart';
import '../../source/MobilePhoneTools/MortgagePlanner/lib/providers/calculator_provider.dart';

void main() {
  testWidgets('BUG reproduction: entering zero leaves previous provident amount active', (tester) async {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    await tester.pumpWidget(UncontrolledProviderScope(
      container: container,
      child: const MaterialApp(home: FlushScreen()),
    ));
    expect(container.read(pfAmountProvider), 2000);
    await tester.enterText(find.byType(TextFormField), '0');
    await tester.pump();
    expect(find.text('0'), findsOneWidget);
    // This deliberately asserts the observed defect, not the desired behavior.
    expect(container.read(pfAmountProvider), 2000);
    expect(container.read(flushComparisonProvider).monthlyPfAmount, 2000);
  });
}
