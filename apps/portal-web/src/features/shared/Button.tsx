import Link from 'next/link';

/**
 * 按钮 —— Precision in Motion（ADR-0012）。
 *
 * 三种形态：
 *   primary   橙色实心 + 深墨文字。**一屏最多一个** —— 橙色的含义是「球落在这里」，
 *             出现两个就等于没有落点。青色实心不可用：白字 / cyan-600 实测 4.11:1，
 *             达不到 4.5:1（设计规范 §2.6）。
 *   secondary 细边框描边，次级操作的默认选择。
 *   ghost     纯文字，用于第三级操作。
 *
 * 击球反馈由 .on-impact-target 提供，纯 CSS，零 JavaScript。
 */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md';

/*
 * 尺寸必须走 size 属性，不能靠 className 传 px-4 去盖 BASE 里的 px-5。
 * Tailwind 的冲突工具类由**样式表顺序**决定胜负，不是 class 属性里的书写顺序 ——
 * px-4 在生成的 CSS 里排在 px-5 前面，所以后写的 px-4 会输，覆盖静默失效。
 */
const BASE =
  'on-impact-target inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] border font-medium';

const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-4 text-sm',
  md: 'min-h-11 px-5 text-[0.9375rem]',
};

/* 边框颜色只在各形态里给：BASE 若带 border-transparent，会按样式表顺序盖掉描边色，描边按钮就看不见边了 */
const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-impact text-impact-contrast border-transparent font-semibold hover:brightness-95',
  /* 描边按钮的边界是它唯一的识别特征，必须用 line-strong（≥3:1），不能用分隔线色 */
  secondary: 'border-line-strong text-fg hover:border-brand-figure hover:text-brand',
  ghost: 'text-brand border-transparent hover:bg-brand/10',
};

function classesFor(variant: ButtonVariant, size: ButtonSize, className?: string): string {
  return [BASE, SIZE[size], VARIANT[variant], className].filter(Boolean).join(' ');
}

type ButtonLinkProps = {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
};

/** 站内跳转用这个 —— 语义上是链接，不是按钮。 */
export function ButtonLink({
  href,
  variant = 'secondary',
  size = 'md',
  className,
  children,
}: ButtonLinkProps) {
  return (
    <Link href={href} className={classesFor(variant, size, className)}>
      {children}
    </Link>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

/** 触发动作用这个（提交、切换、展开）。 */
export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  type,
  ...rest
}: ButtonProps) {
  return (
    <button type={type ?? 'button'} className={classesFor(variant, size, className)} {...rest} />
  );
}
