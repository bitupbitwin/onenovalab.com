import { PagePlaceholder } from '@/features/shared/PagePlaceholder';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <PagePlaceholder
      title={slug}
      subtitle="产品详情页将按蓝图 §9 的十个板块实现。"
      body="产品数据由后台驱动，新增产品不需要修改前端代码。"
    />
  );
}
