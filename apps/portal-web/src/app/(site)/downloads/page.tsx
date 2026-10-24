import Link from 'next/link';
import type { Metadata } from 'next';
import { findScene, type CatalogProduct } from '@/features/product/catalog';
import { SceneSymbol, sceneStyle } from '@/features/product/SceneMark';
import { downloadableProducts, latestRelease } from '@/features/download/releases';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.downloads.title,
  description: messages.downloads.subtitle,
};

const text = messages.downloads;
const PLATFORMS = ['desktop', 'mobile', 'extension'] as const;
type PlatformCode = (typeof PLATFORMS)[number];

function hasScene(product: CatalogProduct, code: string): boolean {
  return (product.scenes as readonly string[]).includes(code);
}

/** 归到哪个安装形态：房贷计算器这类同时有在线版的，只按它的安装形态归类 */
function platformOf(product: CatalogProduct): PlatformCode | undefined {
  return PLATFORMS.find((code) => (product.containers as readonly string[]).includes(code));
}

/**
 * 下载中心（ADR-0020）。
 *
 * 左栏两组：平台（?platform=）与人生场景（?scene=），沿用产品中心的侧栏样式。
 * 「全部」时按平台分组。已登记安装包的显示版本与发布日期，未登记的明确写「还没有发布安装包」——
 * 不放占位版本号（产品注册表 §5）。校验值、存储方式等技术细节留在每个产品的下载详情页。
 */
export default async function DownloadsPage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string; scene?: string }>;
}) {
  const { platform: platformParam, scene: sceneParam } = await searchParams;
  const all = downloadableProducts();
  const platform = PLATFORMS.find((code) => code === platformParam);
  const scene = findScene(sceneParam);
  const inScene = scene ? all.filter((p) => hasScene(p, scene.code)) : all;
  const inPlatform = platform ? all.filter((p) => platformOf(p) === platform) : all;
  const visible = inScene.filter((p) => !platform || platformOf(p) === platform);

  function href(next: { platform?: string; scene?: string }) {
    const params = new URLSearchParams();
    if (next.platform) params.set('platform', next.platform);
    if (next.scene) params.set('scene', next.scene);
    return '/downloads' + (params.size ? '?' + params.toString() : '');
  }

  const groups = PLATFORMS.filter((code) => !platform || code === platform)
    .map((code) => ({ code, products: visible.filter((p) => platformOf(p) === code) }))
    .filter((group) => group.products.length > 0);
  const scenes = messages.scenes.filter((s) => inPlatform.some((p) => hasScene(p, s.code)));

  return (
    <div className="on-home-inner on-catalog">
      <aside className="on-catalog-side" aria-label={text.platformLabel}>
        <nav aria-labelledby="dl-platforms">
          <h2 id="dl-platforms">{text.platformLabel}</h2>
          <ul className="on-catalog-scenes">
            <li>
              <Link
                href={href({ scene: scene?.code })}
                aria-current={!platform ? 'page' : undefined}
                className="on-catalog-option on-catalog-option-all"
              >
                {text.filterAll}
                <small>{inScene.length}</small>
              </Link>
            </li>
            {PLATFORMS.map((code) => (
              <li key={code}>
                <Link
                  href={href({ platform: code, scene: scene?.code })}
                  aria-current={platform === code ? 'page' : undefined}
                  className="on-catalog-option on-catalog-option-plain"
                >
                  {text.platforms[code]}
                  <small>{inScene.filter((p) => platformOf(p) === code).length}</small>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="dl-scenes">
          <h2 id="dl-scenes">{text.sceneLabel}</h2>
          <ul className="on-catalog-forms">
            <li>
              <Link
                href={href({ platform })}
                aria-current={!scene ? 'page' : undefined}
                className="on-catalog-form"
              >
                <span className="on-catalog-radio" aria-hidden="true" />
                {text.filterAll}
              </Link>
            </li>
            {scenes.map((item) => (
              <li key={item.code}>
                <Link
                  href={href({ platform, scene: item.code })}
                  aria-current={scene?.code === item.code ? 'page' : undefined}
                  className="on-catalog-form"
                >
                  <span className="on-catalog-radio" aria-hidden="true" />
                  {item.name}
                  <small>
                    {inPlatform.filter((p) => hasScene(p, item.code)).length}
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="on-catalog-main">
        <div className="on-catalog-top">
          <div>
            <h1 className="on-heading-cjk">{text.title}</h1>
            <p>{text.subtitle}</p>
          </div>
        </div>

        {groups.length === 0 ? (
          <p className="on-catalog-empty">{text.empty}</p>
        ) : (
          groups.map((group) => (
            <section key={group.code} className="on-learn-group" aria-labelledby={'dl-' + group.code}>
              <h2 id={'dl-' + group.code}>
                {text.platforms[group.code]}
                <small>
                  {group.products.length} {text.countSuffix}
                </small>
              </h2>
              <ul className="on-learn-grid">
                {group.products.map((product) => (
                  <li key={product.slug}>
                    <DownloadCard product={product} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

function DownloadCard({ product }: { product: CatalogProduct }) {
  const release = latestRelease(product.slug);
  const scene = findScene(product.scenes[0]);
  return (
    <Link href={`/downloads/${product.slug}`} className="on-learn-card" style={sceneStyle(scene)}>
      <span className="on-learn-meta on-numeric">{product.name}</span>
      <strong>{product.displayName}</strong>
      <span className="on-learn-blurb">{product.problem}</span>
      <span className="on-download-foot on-numeric">
        {scene && <SceneSymbol scene={scene} className="on-scene-symbol-dot" />}
        {release ? (
          <span>
            {release.version}
            <span className="text-muted"> · {release.releasedAt}</span>
          </span>
        ) : (
          <span className="text-muted">{text.noRelease}</span>
        )}
      </span>
    </Link>
  );
}
