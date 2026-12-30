import Link from 'next/link';
import { messages } from '@/messages/zh-CN';
import {
  containerName,
  entryDetailHref,
  productEntryHref,
  entryForms,
  entryOrigin,
  entryScenes,
  entryTitle,
  findScene,
  isLive,
  productAction,
  type CatalogEntry,
  type CatalogProduct,
} from './catalog';
import { sceneStyle } from './SceneMark';

const card = messages.productCard;

/**
 * 产品中心卡片（ADR-0017：紧凑版，产品与学习模块共用）。
 *
 * 硬性约束沿用产品注册表 §5：
 *   - 正式名逐字符照抄注册表，开发方无权修改
 *   - 未上线的产品**不显示版本号、体积、校验值** —— 没有的东西不编
 *   - 状态必须有文字标签，不能只靠颜色（设计规范 §10.2）。可用是常态，
 *     只给「准备中」挂标签，卡片因此更紧凑
 *   - 不是本站原创的条目必须带「收录 / 开源改编」标签
 *
 * form：当前的形态筛选。hideScene：卡片已经在这个场景的分组里，不再重复它的标签。
 */
export function EntryCard({
  entry,
  form,
  hideScene,
}: {
  entry: CatalogEntry;
  form?: string;
  hideScene?: string;
}) {
  const origin = entryOrigin(entry);
  const scenes = entryScenes(entry).filter((code) => code !== hideScene);

  return (
    <article className="on-entry">
      <div className="on-entry-head">
        <div>
          <h3>{entryTitle(entry)}</h3>
          <span className="on-numeric">
            {entry.kind === 'product' ? entry.item.name : entry.item.meta}
          </span>
        </div>
        {entry.kind === 'product' && !isLive(entry.item) && <StatusPill live={false} />}
      </div>

      {/* 第一行回答「它解决什么问题」（设计规范 §1.4 Direct） */}
      {entry.kind === 'product' ? (
        <>
          <p className="on-entry-problem">{entry.item.problem}</p>
          <p className="on-entry-blurb" title={entry.item.blurb}>
            {entry.item.blurb}
          </p>
        </>
      ) : (
        <>
          <p className="on-entry-problem">{entry.item.blurb}</p>
          {'credit' in entry.item && <p className="on-entry-credit">{entry.item.credit}</p>}
        </>
      )}

      <ul className="on-entry-tags">
        {origin && (
          <li
            className="on-entry-origin"
            title={origin === 'curated' ? card.originCuratedHint : card.originAdaptedHint}
          >
            {origin === 'curated' ? card.originCurated : card.originAdapted}
          </li>
        )}
        {scenes.map((code) => {
          const scene = findScene(code);
          return (
            scene && (
              <li key={code} className="on-entry-scene" style={sceneStyle(scene)}>
                <Link href={'/products?scene=' + code}>{scene.name}</Link>
              </li>
            )
          );
        })}
        {entryForms(entry).map((code) => (
          <li key={code}>{containerName(code)}</li>
        ))}
      </ul>

      <div className="on-entry-foot">
        {entry.kind === 'product' ? (
          <ProductFoot product={entry.item} form={form} />
        ) : (
          <Link href={entryDetailHref(entry)} className="on-entry-action on-impact-target">
            {card.openModule}
          </Link>
        )}
      </div>
    </article>
  );
}

function ProductFoot({ product, form }: { product: CatalogProduct; form?: string }) {
  const action = productAction(product, form);
  return (
    <>
      {action.kind === 'tool' && (
        <Link href={action.href} className="on-entry-action on-impact-target">
          {card.useNow}
        </Link>
      )}
      {/* 要下载安装的产品先看介绍：下载在详情页里，不从卡片直接跳下载页 */}
      {action.kind === 'detail' && (
        <Link href={action.href} className="on-entry-action on-impact-target">
          {card.learnAndDownload}
        </Link>
      )}
      {action.kind === 'external' && (
        <a
          href={action.href}
          target="_blank"
          rel="noopener noreferrer"
          className="on-entry-action on-impact-target"
        >
          {action.ownSubsite ? card.openSubsite : card.goExternal.replace('{name}', action.name)}
          <span aria-hidden="true">↗</span>
        </a>
      )}
      {action.kind !== 'detail' && !(action.kind === 'tool' && productEntryHref(product) === action.href) && (
        <Link href={productEntryHref(product)} className="on-entry-more">
          {card.viewDetail}
          <span aria-hidden="true">→</span>
        </Link>
      )}
    </>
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
      {live ? card.statusLive : card.statusPlanned}
    </span>
  );
}
