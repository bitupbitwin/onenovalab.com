/**
 * 骨架阶段的占位区块。
 *
 * T0.6 只交付路由与布局骨架，页面内容在 M1–M3 逐步填充。
 * 使用统一占位而不是零散的「TODO」，是为了让骨架本身就能被浏览验收。
 */
export function PagePlaceholder({
  title,
  subtitle,
  body,
  children,
}: {
  title: string;
  subtitle?: string;
  body?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>

      {subtitle && (
        <p className="mt-3 max-w-2xl text-lg" style={{ color: 'var(--on-color-text-muted)' }}>
          {subtitle}
        </p>
      )}

      {body && (
        <div
          className="mt-8 rounded-[var(--radius-lg)] border border-dashed p-6"
          style={{ borderColor: 'var(--on-color-border)' }}
        >
          <p style={{ color: 'var(--on-color-text-muted)' }}>{body}</p>
        </div>
      )}

      {children}
    </section>
  );
}
