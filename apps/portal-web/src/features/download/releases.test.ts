import { describe, expect, it } from 'vitest';
import { findProduct } from '@/features/product/catalog';
import { downloadHref, publishableReleases, RELEASES } from './releases';

describe('RELEASES', () => {
  it('每一条都能上架 —— 格式不对的条目会被静默过滤，这里要让它显式失败', () => {
    expect(publishableReleases()).toHaveLength(RELEASES.length);
  });

  it('每一条都对应目录里一个带下载入口的产品', () => {
    for (const release of RELEASES) {
      const product = findProduct(release.slug);
      expect(product, release.slug).toBeDefined();
      expect(product && 'downloadHref' in product ? product.downloadHref : undefined).toBe(
        `/downloads/${release.slug}`,
      );
    }
  });

  it('同一产品没有重复版本', () => {
    const keys = RELEASES.map((r) => `${r.slug}@${r.version}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('downloadHref', () => {
  it('按 slug / version / fileName 拼出下载端点路径', () => {
    const release = RELEASES.find((r) => r.slug === 'xcom-plus');
    expect(release).toBeDefined();
    expect(downloadHref(release!)).toBe(
      '/api/v1/downloads/assets/xcom-plus/1.2.6/XComPlus-1.2.6-win-x64.exe',
    );
  });
});
