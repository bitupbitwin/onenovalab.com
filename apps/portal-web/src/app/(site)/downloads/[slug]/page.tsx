import { PagePlaceholder } from '@/features/shared/PagePlaceholder';

export default async function ProductDownloadPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <PagePlaceholder
      title={slug}
      subtitle="版本列表、更新日志与 SHA-256 校验值。"
      body="安装包元数据由后台登记后展示。每个文件的哈希由服务端计算，不接受客户端提交。"
    />
  );
}
