import { allProducts, type CatalogProduct } from '@/features/product/catalog';

/**
 * 发布物登记表（临时）。
 *
 * M1 接入 catalog API 后由 `catalog.product_versions` / `catalog.product_assets`
 * 驱动，这里整段删除。当前先把**通道**建好：安装包一到位，填这张表就能上架。
 *
 * 硬性规则（产品注册表 §5 / 蓝图 §16）：
 *   **SHA-256 不可占位。** 没有校验值的安装包不允许出现在下载中心 ——
 *   `publishableReleases()` 会直接过滤掉，不是靠人自觉。
 *
 * 字节流不经过 ECS：下载按钮指向 API 的 `/api/v1/downloads/assets/{slug}/{version}/{fileName}`，
 * 由它 302 到 OSS 短时效签名 URL（ADR-0010 过渡实现）。前端不碰 OSS 地址，也不该知道它。
 *
 * OSS 上的对象必须放在 `downloads/{slug}/{version}/{fileName}`，与本表逐字一致，
 * 否则下载会 404（OSS 返回 NoSuchKey）。
 */

export type Platform = 'Windows' | 'Android' | 'Chrome' | 'macOS' | 'Linux';

export type Release = {
  /** 产品 slug，对应 catalog */
  slug: string;
  platform: Platform;
  version: string;
  /** ISO 日期，如 2026-08-01 */
  releasedAt: string;
  /** 只用 ASCII 字母、数字与 . _ -（与后端校验一致），中文程序名写在 notes 里 */
  fileName: string;
  sizeBytes: number;
  /** 64 位小写十六进制。缺失或格式不对的条目不会上架 */
  sha256: string;
  /** 系统要求，如 Windows 10 1809 及以上 */
  requirements?: string;
  /** 更新说明 */
  notes?: string;
};

const WINDOWS_X64 = 'Windows 10 / 11（64 位）';
const ANDROID_7_PLUS = 'Android 7.0 及以上';
/** Android 安装包在网站直接分发（不经应用商店），用户需要允许「安装未知来源应用」 */
const ANDROID_SIDELOAD = '下载后在手机上打开安装，首次需允许浏览器「安装未知应用」。';
const CHROMIUM_BROWSERS = 'Chrome / Edge 等 Chromium 内核浏览器（88 及以上）';
/** 扩展未上架应用商店，以「加载已解压的扩展程序」方式安装 */
const EXTENSION_SIDELOAD =
  '解压 ZIP 后，在浏览器打开 chrome://extensions（Edge 为 edge://extensions），' +
  '开启「开发者模式」，点「加载已解压的扩展程序」，选择解压出的 ImageHarvester-1.2.0 文件夹。' +
  '请保留该文件夹，删除后扩展会失效。';

/**
 * 已发布的安装包。上架流程见 docs/runbook/publish-a-release.md。
 *
 * sha256 与 sizeBytes 是对上传到 OSS 的那份文件实测的值，不是抄来的。
 */
export const RELEASES: readonly Release[] = [
  {
    slug: 'xcom-plus',
    platform: 'Windows',
    version: '1.2.6',
    releasedAt: '2026-09-26',
    fileName: 'XComPlus-1.2.6-win-x64.exe',
    sizeBytes: 22820311,
    sha256: 'ad3151a53c253c1d2f96d3c046d4c5aecef5402126e762b8b995971227fc0a9b',
    requirements: WINDOWS_X64,
  },
  {
    slug: 'xcom-plus-native',
    platform: 'Windows',
    version: '1.0.8.6',
    releasedAt: '2026-09-26',
    fileName: 'XComPlusNative-1.0.8.6-win-x64.exe',
    sizeBytes: 472064,
    sha256: '5bbd73daf23f0af7e05ae467d52c17207546a922ad7726731393d086a013914b',
    requirements: WINDOWS_X64,
    notes: '单文件原生程序，下载后直接运行，无需安装。',
  },
  {
    slug: 'ai-usage',
    platform: 'Windows',
    version: '1.0.0',
    releasedAt: '2026-09-26',
    fileName: 'AIUsage-1.0.0-win-x64.exe',
    sizeBytes: 89944945,
    sha256: '41310cc80dfa478d0050b6d5db313ef004a3fb6f64b9d83f37813e1d55f3fa2f',
    requirements: WINDOWS_X64,
    notes: '程序窗口名为「AI额度看板」。',
  },
  {
    slug: 'subtitle-studio',
    platform: 'Windows',
    version: '1.0.0',
    releasedAt: '2026-09-26',
    fileName: 'SubtitleStudio-1.0.0-win-x64.zip',
    sizeBytes: 167264026,
    sha256: 'dadeada5c43be20f68e55cfe2d28c00311f88241b3dcb3f39855b702e1beddaa',
    requirements: WINDOWS_X64,
    notes: '免安装压缩包：完整解压后运行其中的 OneNovaSubtitleStudio.exe（不要在压缩包里直接双击）。',
  },
  {
    slug: 'idea-2-video',
    platform: 'Windows',
    version: '0.1.0',
    releasedAt: '2026-09-26',
    fileName: 'Idea2Video-0.1.0-win-x64.exe',
    sizeBytes: 107005651,
    sha256: '52c64dfcd1004ca7ee2a0a243b90050d397d3f2ec7368973ed22b864db75e07e',
    requirements: WINDOWS_X64,
    notes: '安装后程序名为「自媒体内容工作台」。需要自备 AI 服务的 API Key。',
  },
  {
    slug: 'batch-vision-studio',
    platform: 'Windows',
    version: '1.2.8',
    releasedAt: '2026-09-26',
    fileName: 'BatchVisionStudio-1.2.8-win-x64.exe',
    sizeBytes: 141407274,
    sha256: '6e599afb79bbe99adb39aaafc709e6983e44248c9ba1d5436f36a83fa1ee7c28',
    requirements: WINDOWS_X64,
    notes:
      '安装后程序名为 LocalMiniDrama。基于开源项目 LocalMiniDrama（MIT 协议，© xuanyustudio），' +
      '安装界面与安装目录中附有原协议全文。需要自备 AI 服务的 API Key。',
  },
  {
    slug: 'hot-pot-timer',
    platform: 'Android',
    version: '1.0.6',
    releasedAt: '2026-09-29',
    fileName: 'HotPotTimer-1.0.6-android.apk',
    sizeBytes: 52932513,
    sha256: '0c6345bd9f77a0b8c39b1655cd9ec6f9bb8240c054f69867d2cd03a4acd1a996',
    requirements: ANDROID_7_PLUS,
    notes: '安装后名为「火锅捞捞」。' + ANDROID_SIDELOAD,
  },
  {
    slug: 'bump-guide',
    platform: 'Android',
    version: '0.1.1',
    releasedAt: '2026-10-25',
    fileName: 'BumpGuide-0.1.1-android.apk',
    sizeBytes: 56374545,
    sha256: '0e88cb7305a5b71c1e47c073b0cf398aefdcc6c939096e00f5c10bbc7f85b2e5',
    requirements: ANDROID_7_PLUS,
    notes:
      '安装后名为「孕育时光」。记录只保存在手机本地。内容仅供一般参考，不能替代产检与医生建议。本版修复：一次胎动都没数到的计数也会保存；历史记录按「2 小时内 ≥ 6 次」标出已达到、判断不了或需留意。' +
      ANDROID_SIDELOAD,
  },  {
    slug: 'image-harvester',
    platform: 'Chrome',
    version: '1.2.0',
    releasedAt: '2026-09-30',
    fileName: 'ImageHarvester-1.2.0-chrome.zip',
    sizeBytes: 28800,
    sha256: '625a3eccaf97e5a37fe3c07e38365a2c714c378d4df58174e4dc2dcb7dd59bd4',
    requirements: CHROMIUM_BROWSERS,
    notes: EXTENSION_SIDELOAD,
  },  {
    slug: 'mortgage-planner',
    platform: 'Android',
    version: '1.0.2',
    releasedAt: '2026-10-25',
    fileName: 'MortgagePlanner-1.0.2-android.apk',
    sizeBytes: 49337278,
    sha256: '5ef76ab302577e6937eeb21d14fa3e22686136aaae08a32f88d0add9b0c5ec3e',
    requirements: ANDROID_7_PLUS,
    notes:
      '安装后名为「房贷计算器」，计算在手机本地完成。本版修复：月冲年冲的每月公积金填 0 时按 0 计算，填负数或非数字会提示错误，不再悄悄沿用上一个值。' +
      ANDROID_SIDELOAD,
  },
];

const SHA256_PATTERN = /^[0-9a-f]{64}$/;
// 与后端 DownloadEndpoints 的校验一致：不合规的条目后端一定 404，不如不上架
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const VERSION_PATTERN = /^[0-9]+(\.[0-9]+){1,3}(-[0-9A-Za-z.]+)?$/;
const FILE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

/** 只有校验值合法、路径能被下载端点接受的条目才允许上架 */
export function publishableReleases(): readonly Release[] {
  return RELEASES.filter(
    (r) =>
      SHA256_PATTERN.test(r.sha256) &&
      SLUG_PATTERN.test(r.slug) &&
      VERSION_PATTERN.test(r.version) &&
      FILE_NAME_PATTERN.test(r.fileName) &&
      !r.fileName.includes('..'),
  );
}

export function releasesFor(slug: string): readonly Release[] {
  return publishableReleases()
    .filter((r) => r.slug === slug)
    .sort((a, b) => b.releasedAt.localeCompare(a.releasedAt));
}

export function latestRelease(slug: string): Release | undefined {
  return releasesFor(slug)[0];
}

/** 每个平台最新的一版：产品详情页的「下载与安装」只放这些，历史版本留在下载详情页 */
export function latestByPlatform(slug: string): readonly Release[] {
  const seen = new Set<Platform>();
  const latest: Release[] = [];
  for (const release of releasesFor(slug)) {
    if (seen.has(release.platform)) continue;
    seen.add(release.platform);
    latest.push(release);
  }
  return latest;
}

/**
 * 下载端点。
 *
 * 指向 API 而不是 OSS：由后端签发短时效签名 URL 并 302 过去，
 * 这样「免费」与「将来受限/付费」共用同一条链路，加授权时不需要改前端（ADR-0010）。
 */
export function downloadHref(release: Release): string {
  const segments = [release.slug, release.version, release.fileName].map(encodeURIComponent);
  return `/api/v1/downloads/assets/${segments.join('/')}`;
}

/** 需要下载才能用的产品：桌面软件、移动应用、浏览器扩展 */
const DOWNLOADABLE = ['desktop', 'mobile', 'extension'] as const;

export function downloadableProducts(): readonly CatalogProduct[] {
  return allProducts().filter((p) =>
    (p.containers as readonly string[]).some((c) =>
      (DOWNLOADABLE as readonly string[]).includes(c),
    ),
  );
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  // 浏览器扩展等小文件按 KB 显示，否则会显示成 0.0 MB
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / 1024 / 1024;
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(1)} MB`;
}
