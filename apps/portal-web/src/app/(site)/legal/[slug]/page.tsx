import { PagePlaceholder } from '@/features/shared/PagePlaceholder';

const TITLES: Record<string, string> = {
  privacy: '隐私政策',
  terms: '用户协议',
};

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <PagePlaceholder
      title={TITLES[slug] ?? slug}
      body="法务页内容由 content.pages 表驱动，可在管理后台编辑。"
    />
  );
}
