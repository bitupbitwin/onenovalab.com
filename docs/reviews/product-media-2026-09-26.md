# 产品介绍素材（2026-09-26）

- 图片抓取扩展：三张图来自 source/ImageHarvester/ImageHarvester 的真实结果页，用彩色 SVG 演示图片，不包含个人账号、浏览记录或真实私有网址。步骤是结果列表、尺寸筛选、命名与 ZIP 设置。截图脚本为 scripts/media/capture-image-harvester.mjs，使用该产品原有 Playwright 测试加载器；运行前设置 PLAYWRIGHT_PATH 和可加载扩展的 BROWSER_EXECUTABLE_PATH。
- 火锅计时器：使用项目既有 shot1.png，没有把页面重新绘制成虚构 App。此图是旧版手机界面参考，未核验所有目标 Android 机型的表现。预设计时不能证明食品已经安全熟透。
- 孕期指导：用原 App 的 HomeShell、AppState、AppTheme 和各屏幕组件，在 430 × 1000 逻辑像素下生成三张预览。仅演示状态，不加载 SQLite 或 SharedPreferences，不代表实机通知已验证。字体为本机中文与 emoji 字体，实际手机字体可能不同。素材为孕妈视角、准爸爸视角和工具中心。
- 所有素材经 prepare-product-media.py 压缩为 WebP；前端缩略图懒加载，点击放大。没有新增视频或安装包。

孕期截图复现：复制 BumpGuide 的 lib、pubspec.yaml 和 pubspec.lock 到工作区 .cache/product-previews/bump，在该副本运行 flutter pub get --offline，再将 scripts/media/bump-guide-preview-test.dart 放进 test/product_preview_test.dart，运行 flutter test --no-pub --update-goldens test/product_preview_test.dart。脚本内的字体路径需与本机 Flutter/Windows 安装位置匹配。勿覆盖用户真实 App 工作目录。

当前 App 的健康知识文案没有随着网站“新手父母”题库修订而改变；公开 APK 前还需要同步、复核各自健康内容。截图只是功能介绍，不把内嵌健康文案当作本次医学审核通过的证据。
