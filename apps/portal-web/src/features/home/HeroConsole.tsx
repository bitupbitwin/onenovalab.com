import Link from 'next/link';
import { allProducts, productsIn } from '@/features/product/catalog';
import { messages } from '@/messages/zh-CN';

/**
 * 首屏控制台 —— 2026-09 改版（方案 A「轨道控制台」），承接 ADR-0012 的轨道意象。
 *
 * 舞台固定 600×600，圆心 (300,300)：
 *   r=272 刻度环 · r=210 主轨道（六类产品节点）· r=150 虚线环 · r=100 内环 · 核心
 * 橙色光点沿主轨道匀速运行，经过节点时该节点脉冲一次；两枚青色光点在内环反向运行。
 *
 * 关键实现仍然**没有任何 JavaScript**：
 * 主轨道是正圆，弧长与角度成正比，节点每 60° 一个，
 * 所以「到达即脉冲」只需按角度算出 animation-delay，无需数值积分。
 *
 * 可访问性：圆环、光点、扫描扇面都是装饰（aria-hidden）；
 * 六个节点是真实链接，可 Tab 到达，点击区 ≥ 44px。
 * < 1280px 改渲染静态节点网格 —— 节点标签在两侧外扩，窄于此宽度会挤压标题。
 */

const RADIUS = 210;
const CENTER = 300;
/** 须与 motion.css 中 .on-console 的 --on-console-period 一致 */
const PERIOD_S = 16;
/** 光点静止起点：正上方 Mobile 节点（弧长分位 25%） */
const DOT_LEAD_S = PERIOD_S * 0.25;

/**
 * 节点角度，屏幕坐标系顺时针计（0° 在正右方）。
 * 光点路径从最左侧 180° 出发顺时针运行，所以角度 θ 处的到达分位是 (θ − 180) / 360。
 */
const NODE_ANGLE: Record<string, number> = {
  mobile: 270,
  online: 330,
  desktop: 30,
  extension: 90,
  learn: 150,
  labs: 210,
};

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
}

function countLabel(code: string): string {
  const home = messages.home;
  if (code === 'learn') {
    return fill(home.consoleCountModules, { n: messages.learnModules.length });
  }
  const products = productsIn(code);
  if (products.length === 0) return home.consoleCountEmpty;
  if (code === 'online') {
    const live = products.filter((p) => p.status === 'live').length;
    return fill(home.consoleCountOnline, { n: products.length, live });
  }
  return fill(home.consoleCountProducts, { n: products.length });
}

function nodeGeometry(angle: number) {
  const rad = (angle * Math.PI) / 180;
  const x = CENTER + RADIUS * Math.cos(rad);
  const y = CENTER + RADIUS * Math.sin(rad);
  const arrival = (((angle - 180) % 360) + 360) % 360 / 360;
  // 负延迟：首个周期就处在正确相位，不必先空等一圈
  const phase = ((arrival * PERIOD_S - DOT_LEAD_S) % PERIOD_S + PERIOD_S) % PERIOD_S - PERIOD_S;
  // 上半圈的标签放在节点上方，下半圈放在下方，始终不越出 600px 舞台
  const above = y < CENTER;
  return { x, y, phase, above };
}

export function HeroConsole() {
  const liveCount =
    allProducts().filter((p) => p.status === 'live').length + messages.learnModules.length;
  const hud = fill(messages.home.consoleHud, {
    orbits: String(messages.categories.length).padStart(2, '0'),
    nodes: allProducts().length,
    live: String(liveCount).padStart(2, '0'),
  });

  return (
    <>
      {/* ≥ 1280px：运行中的控制台 */}
      <div className="on-console mx-auto hidden xl:block">
        <p aria-hidden="true" className="on-eyebrow absolute -top-11 left-0 tracking-[0.14em]">
          {hud}
        </p>

        <div aria-hidden="true" className="on-console-sweep" />

        <svg
          viewBox="0 0 600 600"
          className="absolute inset-0 size-[600px] overflow-visible"
          aria-hidden="true"
          focusable="false"
        >
          <circle className="on-console-ticks" cx="300" cy="300" r="272" />
          <circle className="on-console-ring" cx="300" cy="300" r="210" />
          <circle className="on-console-dash" cx="300" cy="300" r="150" />
          <circle className="on-console-ring opacity-60" cx="300" cy="300" r="100" />
          <line className="on-console-cross" x1="0" y1="300" x2="600" y2="300" />
          <line className="on-console-cross" x1="300" y1="0" x2="300" y2="600" />
          <circle className="on-console-arc" cx="300" cy="300" r="84" />
        </svg>

        <span className="on-console-dot" aria-hidden="true" />
        <span className="on-console-dot-inner" aria-hidden="true" />
        <span className="on-console-dot-core" aria-hidden="true" />

        <div className="border-line bg-surface absolute top-[232px] left-[232px] grid size-[136px] place-content-center gap-1.5 rounded-[var(--radius-full)] border text-center shadow-[0_0_60px_var(--on-color-line)]">
          <strong className="on-heading-cjk text-[1.0625rem] font-bold">
            {messages.brand.name}
          </strong>
          <span className="on-eyebrow text-brand text-[0.625rem] tracking-[0.24em]">Core</span>
        </div>

        <p className="sr-only">{messages.home.orbitAlt}</p>

        {messages.categories.map((category) => {
          const angle = NODE_ANGLE[category.code];
          if (angle === undefined) return null;
          const { x, y, phase, above } = nodeGeometry(angle);

          return (
            <div key={category.code}>
              <span
                aria-hidden="true"
                className="on-console-node"
                style={
                  {
                    left: `${x - 7}px`,
                    top: `${y - 7}px`,
                    '--on-console-phase': `${phase.toFixed(2)}s`,
                  } as React.CSSProperties
                }
              />
              <Link
                href={category.href}
                className="border-line bg-surface hover:border-brand-figure absolute flex h-[58px] w-[160px] flex-col justify-center gap-1 rounded-[var(--radius-md)] border px-3 transition-colors"
                style={{ left: `${x - 80}px`, top: `${above ? y - 76 : y + 18}px` }}
              >
                <span className="flex items-baseline justify-between gap-2 text-[0.8125rem] font-semibold">
                  {category.name}
                  <span className="text-muted text-xs font-normal">{category.nameZh}</span>
                </span>
                <span className="on-numeric text-brand text-[0.6875rem]">
                  {countLabel(category.code)}
                </span>
              </Link>
            </div>
          );
        })}

        {/* 取景框四角：仪器面板感 */}
        <span aria-hidden="true" className="on-console-corner -top-5 -left-5 border-t border-l" />
        <span aria-hidden="true" className="on-console-corner -top-5 -right-5 border-t border-r" />
        <span aria-hidden="true" className="on-console-corner -bottom-5 -left-5 border-b border-l" />
        <span aria-hidden="true" className="on-console-corner -right-5 -bottom-5 border-r border-b" />
      </div>

      {/* < 1280px：静态节点网格。真实链接与计数不随断点丢失 */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:hidden">
        {messages.categories.map((category) => (
          <Link
            key={category.code}
            href={category.href}
            className="border-line bg-surface on-lift flex min-h-11 flex-col items-start gap-1.5 rounded-[var(--radius-md)] border p-3"
          >
            <span className="border-node size-2.5 rounded-[var(--radius-full)] border-[1.5px]" />
            <span className="flex w-full items-baseline justify-between gap-2 text-[0.8125rem] font-medium">
              {category.name}
              <span className="text-muted text-[0.6875rem] font-normal">{category.nameZh}</span>
            </span>
            <span className="on-numeric text-brand text-[0.6875rem]">
              {countLabel(category.code)}
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
