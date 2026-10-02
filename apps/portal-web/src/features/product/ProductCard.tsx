import Link from 'next/link';
import { messages } from '@/messages/zh-CN';
import {
  containerName,
  downloadHrefOf,
  externalOf,
  isLive,
  toolHrefOf,
  type CatalogProduct,
} from './catalog';

/**
 * 产品卡片。
 *
 * 硬性约束（产品注册表 §5）：
 *   - 正式名逐字符照抄注册表，开发方无权修改
 *   - 未上线的产品**不显示版本号、体积、校验值** —— 没有的东西不编
 *   - 状态必须有文字标签，不能只靠颜色（设计规范 §10.2）
 */
export function ProductCard({ product, container }: { product: CatalogProduct; container?: string }) {
  const live = isLive(product);
  const download = downloadHrefOf(product);
  // 同时有在线版和安装包的产品：在移动应用 / 桌面软件 / 浏览器扩展分类里主按钮给下载，
  // 其余情况（在线工具、全部）仍优先在线使用
  const preferDownload = container !== undefined && container !== 'online' && download !== undefined;
  const tool = preferDownload ? undefined : toolHrefOf(product);
  const external = externalOf(product);

  return (
    <article className="border-line bg-surface on-lift on-corner flex h-full flex-col gap-3 rounded-[var(--radius-lg)] border p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-lg font-semibold tracking-tight">{product.displayName}</h3>
          <span className="on-numeric text-muted text-[0.6875rem]">{product.name}</span>
        </div>
        <StatusPill live={live} />
      </div>

      {/* 第一行回答「它解决什么问题」（设计规范 §1.4 Direct） */}
      <p className="text-fg text-sm">{product.problem}</p>
      <p className="text-muted flex-1 text-[0.8125rem] leading-relaxed">{product.blurb}</p>

      <ul className="on-numeric flex flex-wrap gap-1.5">
        {product.containers.map((code) => (
          <li
            key={code}
            className="border-line text-muted rounded-[var(--radius-full)] border px-2 py-0.5 text-[0.6875rem]"
          >
            {containerName(code)}
          </li>
        ))}
      </ul>

      <div className="border-line mt-1 flex items-center gap-4 border-t pt-3">
        {tool ? (
          <Link
            href={tool}
            className="bg-impact text-impact-contrast on-impact-target inline-flex h-8 items-center rounded-[var(--radius-md)] px-3 text-[0.8125rem] font-semibold"
          >
            {messages.productCard.useNow}
          </Link>
        ) : download ? (
          <Link
            href={download}
            className="bg-impact text-impact-contrast on-impact-target inline-flex h-8 items-center rounded-[var(--radius-md)] px-3 text-[0.8125rem] font-semibold"
          >
            {messages.productCard.download}
          </Link>
        ) : (
          external && (
            <a
              href={external.href}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-impact text-impact-contrast on-impact-target inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] px-3 text-[0.8125rem] font-semibold"
            >
              {external.ownSubsite
                ? messages.productCard.openSubsite
                : messages.productCard.goExternal.replace('{name}', external.name)}
              <span aria-hidden="true">↗</span>
            </a>
          )
        )}
        <Link
          href={`/products/${product.slug}`}
          className="text-brand inline-flex items-center gap-1 text-[0.8125rem] font-medium hover:underline"
        >
          {messages.productCard.viewDetail}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

export function StatusPill({ live }: { live: boolean }) {
  return (
    <span
      className="on-numeric shrink-0 rounded-[var(--radius-full)] border px-2.5 py-0.5 text-[0.6875rem] font-medium"
      style={
        live
          ? {
              color: 'var(--on-color-success)',
              borderColor: 'color-mix(in oklch, var(--on-color-success) 45%, transparent)',
            }
          : { color: 'var(--on-color-text-muted)', borderColor: 'var(--on-color-border)' }
      }
    >
      {live ? messages.productCard.statusLive : messages.productCard.statusPlanned}
    </span>
  );
}
