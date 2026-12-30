import Link from 'next/link';
import { findScene, marqueeProducts, productEntryHref } from '@/features/product/catalog';
import { SceneSymbol, sceneStyle } from '@/features/product/SceneMark';

/**
 * 首页产品滚动带：每张卡片引一句「解决什么问题」，下面是产品名与场景。
 *
 * 纯 CSS 跑马灯（沿用 motion.css 的 on-ticker-*）：列表渲染两遍、整体平移 -50%，首尾无缝衔接。
 * 第二遍是视觉副本（aria-hidden、不可聚焦），屏幕阅读器与 Tab 只经过一遍。
 * 悬停或键盘聚焦时暂停；减少动效时停下并改为可横向滚动。
 */
export function ProductMarquee() {
  const products = marqueeProducts();

  const row = (copy: boolean) =>
    products.map((product) => {
      const scene = findScene(product.scenes[0]);
      return (
        <li key={(copy ? 'copy-' : '') + product.slug} aria-hidden={copy || undefined}>
          <Link
            href={productEntryHref(product)}
            tabIndex={copy ? -1 : undefined}
            className="on-marquee-card"
            style={sceneStyle(scene)}
          >
            <p>{product.problem}</p>
            <span className="on-marquee-foot">
              {scene && <SceneSymbol scene={scene} />}
              <span>
                <strong>{product.displayName}</strong>
                <small>{scene?.name}</small>
              </span>
            </span>
          </Link>
        </li>
      );
    });

  return (
    <div className="on-ticker on-marquee">
      <div className="on-ticker-viewport">
        <ul className="on-ticker-track on-marquee-track">
          {row(false)}
          {row(true)}
        </ul>
      </div>
    </div>
  );
}
