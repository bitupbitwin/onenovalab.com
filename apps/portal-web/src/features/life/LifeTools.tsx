import Link from 'next/link';
import {
  entryDetailHref,
  entryScenes,
  entryTitle,
  findEntry,
  findScene,
  type CatalogEntry,
} from '@/features/product/catalog';
import { sceneStyle } from '@/features/product/SceneMark';

/** slug → 目录条目。下线的学习模块、写错的 slug 都被跳过（单测会拦住写错的） */
export function resolveEntries(slugs: readonly string[]): CatalogEntry[] {
  return slugs.flatMap((slug) => {
    const entry = findEntry(slug);
    return entry ? [entry] : [];
  });
}

/** 时间线与文章里引用工具的小胶囊，颜色跟随工具的主场景 */
export function LifeTools({ slugs }: { slugs: readonly string[] }) {
  const entries = resolveEntries(slugs);
  if (!entries.length) return null;
  return (
    <ul className="on-life-tools">
      {entries.map((entry) => (
        <li key={entry.kind + ':' + entry.item.slug}>
          <Link href={entryDetailHref(entry)} style={sceneStyle(findScene(entryScenes(entry)[0]))}>
            {entryTitle(entry)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
