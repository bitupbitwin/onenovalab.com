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
 * 字节流不经过 ECS：下载按钮指向 API 的 `/api/v1/downloads/assets/{assetId}`，
 * 由它 302 到 OSS 短时效签名 URL（ADR-0010）。前端不碰 OSS 地址，也不该知道它。
 */

export type Platform = 'Windows' | 'Android' | 'Chrome' | 'macOS' | 'Linux';

export type Release = {
  /** 产品 slug，对应 catalog */
  slug: string;
  platform: Platform;
  version: string;
  /** ISO 日期，如 2026-08-01 */
  releasedAt: string;
  fileName: string;
  sizeBytes: number;
  /** 64 位小写十六进制。缺失或格式不对的条目不会上架 */
  sha256: string;
  /** 后端 catalog.product_assets 的主键，下载端点用它 */
  assetId: string;
  /** 系统要求，如 Windows 10 1809 及以上 */
  requirements?: string;
  /** 更新说明 */
  notes?: string;
};

/**
 * 已发布的安装包。
 *
 * 目前为空 —— 一个安装包都还没上传，所以下载中心显示的是「准备中」而不是假条目。
 * 上架流程见 docs/runbook/publish-a-release.md。
 */
export const RELEASES: readonly Release[] = [];

const SHA256_PATTERN = /^[0-9a-f]{64}$/;

/** 只有校验值合法的条目才允许上架 */
export function publishableReleases(): readonly Release[] {
  return RELEASES.filter(
    (r) => SHA256_PATTERN.test(r.sha256) && r.version.length > 0 && r.assetId.length > 0,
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

/**
 * 下载端点。
 *
 * 指向 API 而不是 OSS：由后端签发短时效签名 URL 并 302 过去，
 * 这样「免费」与「将来受限/付费」共用同一条链路，加授权时不需要改前端（ADR-0010）。
 */
export function downloadHref(release: Release): string {
  return `/api/v1/downloads/assets/${encodeURIComponent(release.assetId)}`;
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
  const mb = bytes / 1024 / 1024;
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(1)} MB`;
}
