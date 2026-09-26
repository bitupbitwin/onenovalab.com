import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:bumpjourney/providers/app_state.dart';
import 'package:bumpjourney/screens/home_shell.dart';
import 'package:bumpjourney/theme/app_theme.dart';

void main() {
  testWidgets('真实组件界面介绍截图（内置演示状态）', (tester) async {
    final font = FontLoader('PreviewChinese');
    font.addFont(Future.value(ByteData.sublistView(File('C:/Windows/Fonts/msyh.ttc').readAsBytesSync())));
    await font.load();
    final icons = FontLoader('MaterialIcons');
    icons.addFont(Future.value(ByteData.sublistView(File('D:/ProgramFiles/flutter/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf').readAsBytesSync())));
    await icons.load();
    final emoji = FontLoader('PreviewEmoji');
    emoji.addFont(Future.value(ByteData.sublistView(File('C:/Windows/Fonts/seguiemj.ttf').readAsBytesSync())));
    await emoji.load();
    tester.view.physicalSize = const Size(430, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final state = AppState();
    // 独立预览状态，不读取任何个人 SQLite 或 SharedPreferences 数据。
    state.dueDate = DateTime.now().add(const Duration(days: 107));
    state.selectedWeek = 25;
    await tester.pumpWidget(ChangeNotifierProvider.value(
      value: state,
      child: Consumer<AppState>(builder: (context, value, child) {
        final theme = AppTheme.build(value.role);
        return MaterialApp(
          debugShowCheckedModeBanner: false,
          theme: theme.copyWith(textTheme: theme.textTheme.apply(fontFamily: 'PreviewChinese', fontFamilyFallback: ['PreviewEmoji'])),
          home: const HomeShell(),
        );
      }),
    ));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('shots/01-mom.png'));
    state.setRole(AppRole.dad);
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('shots/02-dad.png'));
    await tester.tap(find.text('工具'));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('shots/03-tools.png'));
  });
}
