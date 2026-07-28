import Link from 'next/link';
import { messages } from '@/messages/zh-CN';

/**
 * 产品轨道 —— 首屏的视觉论点（ADR-0012）。
 *
 * 一个光点沿椭圆匀速运行，经过产品节点时该节点脉冲一次。
 *
 * 关键实现：**没有任何 JavaScript**。
 * 光点用 CSS offset-path 走合成线程；节点脉冲与光点同周期，
 * 靠 animation-delay 对齐，因此「到达即脉冲」是天然精确的，不需要计时器。
 *
 * 下面的 phase 值不是目测的：椭圆上等角度并不等弧长，
 * 所以对 cx260 cy210 rx200 ry140 的椭圆做了弧长数值积分
 * （周长 1076.47px），解出每个节点的弧长分位后换算成延迟。
 * 光点静止起点定在 25%，那正是正上方 Mobile 节点的位置。
 *
 * 可访问性：轨道线与光点是装饰（aria-hidden），
 * 六个节点是真实链接，可 Tab 到达，点击区 ≥ 44px。
 * < 1024px 改渲染静态节点网格 —— 轨道图缩小后线条与标签都不可读（设计规范 §9）。
 */

type OrbitPoint = { x: number; y: number; phase: string };

/** key 为产品线 code（产品注册表 §7） */
const ORBIT: Record<string, OrbitPoint> = {
  mobile: { x: 260, y: 70, phase: '-20s' },
  online: { x: 433.2, y: 140, phase: '-16.42s' },
  desktop: { x: 433.2, y: 280, phase: '-13.58s' },
  extension: { x: 260, y: 350, phase: '-10s' },
  learn: { x: 86.8, y: 280, phase: '-6.42s' },
  labs: { x: 86.8, y: 140, phase: '-23.58s' },
};

export function HeroOrbit() {
  return (
    <>
      {/* ≥ 1024px：运行中的轨道 */}
      <div className="on-orbit-stage mx-auto hidden lg:block">
        <svg
          viewBox="0 0 520 420"
          className="absolute inset-0 h-[420px] w-[520px]"
          aria-hidden="true"
          focusable="false"
        >
          <ellipse className="on-orbit-track" cx="260" cy="210" rx="200" ry="140" />
          <ellipse
            className="on-orbit-track opacity-60 [stroke-dasharray:2_7]"
            cx="260"
            cy="210"
            rx="200"
            ry="140"
            transform="rotate(-14 260 210)"
          />
          <circle
            className="on-orbit-track opacity-50 [stroke-dasharray:1_6]"
            cx="260"
            cy="210"
            r="88"
          />
          {/* 刻度环：短虚线沿圆周排布，极慢反向自转。stroke-dasharray 直接
              当刻度用，比逐个画线省得多 —— 整个环只是一个 circle 元素 */}
          <circle
            className="on-orbit-track on-orbit-ticks opacity-40 [stroke-dasharray:1_11]"
            cx="260"
            cy="210"
            r="168"
            strokeWidth="6"
          />
        </svg>

        <div className="border-line bg-surface absolute top-1/2 left-1/2 grid size-33 -translate-x-1/2 -translate-y-1/2 place-content-center gap-0.5 rounded-[var(--radius-full)] border text-center">
          <strong className="on-heading-cjk text-[0.9375rem] font-semibold">
            {messages.brand.name}
          </strong>
          <span className="on-eyebrow text-[0.625rem]">Core</span>
        </div>

        <span className="on-orbit-dot" aria-hidden="true" />

        <p className="sr-only">{messages.home.orbitAlt}</p>

        {messages.categories.map((category) => {
          const point = ORBIT[category.code];
          if (!point) return null;

          return (
            <Link
              key={category.code}
              href={category.href}
              className="group absolute flex min-h-11 min-w-11 flex-col items-center justify-start gap-1.5"
              style={
                {
                  left: `${point.x}px`,
                  top: `${point.y}px`,
                  transform: 'translate(-50%, -7px)',
                  '--on-orbit-phase': point.phase,
                } as React.CSSProperties
              }
            >
              <span className="on-orbit-node-ring group-hover:scale-135" />
              <span className="text-xs font-medium">{category.name}</span>
              <span className="on-numeric text-muted text-[0.625rem]">{category.nameZh}</span>
            </Link>
          );
        })}
      </div>

      {/* < 1024px：静态节点网格。真实链接不随断点丢失 */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:hidden">
        {messages.categories.map((category) => (
          <Link
            key={category.code}
            href={category.href}
            className="border-line bg-surface on-lift flex min-h-11 flex-col items-start gap-1.5 rounded-[var(--radius-md)] border p-3"
          >
            <span className="border-node size-2.5 rounded-[var(--radius-full)] border-[1.5px]" />
            <span className="text-[0.8125rem] font-medium">{category.name}</span>
            <span className="on-numeric text-muted text-[0.625rem]">{category.nameZh}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
