import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LEGAL_DOCUMENTS, findLegalDocument } from '@/features/legal/documents';
import { messages } from '@/messages/zh-CN';

type Params = { slug: string };

// 只渲染 generateStaticParams 列出的路径，其余一律 404。
// 否则扫描器请求 /downloads/.env 之类的路径会被当场渲染并写进 ISR 缓存
// （2026-09 线上事故中实际观察到数十个此类缓存文件）。
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return LEGAL_DOCUMENTS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = findLegalDocument(slug);
  if (!doc) return { title: messages.common.notFoundTitle };
  return { title: doc.title, description: doc.summary };
}

/**
 * 法务页。
 *
 * 内容依据站点**实际行为**逐条写出（哪个工具上传什么、存在哪、留多久），
 * 不是通用模板 —— 通用模板描述的通常是别人的产品。
 * M1 上线 content.pages 表后改由后台驱动。
 */
export default async function LegalPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const doc = findLegalDocument(slug);

  if (!doc) {
    notFound();
  }

  return (
    <article className="site-page policies">
      <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">{doc.title}</h1>
      <p className="on-numeric text-muted mt-3 text-xs">生效日期 {doc.updatedAt}</p>

      <p className="border-line bg-subtle mt-6 rounded-[var(--radius-md)] border px-4 py-3 text-[0.9375rem] leading-relaxed">
        {doc.summary}
      </p>

      <div className="policy-layout">
        <nav aria-label="本页目录">
          <h2>本页目录</h2>
          {doc.sections.map((section, i) => (
            <a key={section.heading} href={'#section-' + i}>{section.heading}</a>
          ))}
        </nav>
        <div>
          {doc.sections.map((section, i) => (
            <section key={section.heading} id={'section-' + i} className="flex flex-col gap-2">
              <h2 className="on-heading-cjk text-lg font-semibold">{section.heading}</h2>
              {section.paragraphs.map((text) => (
                <p key={text} className="text-muted leading-relaxed">
                  {text}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
