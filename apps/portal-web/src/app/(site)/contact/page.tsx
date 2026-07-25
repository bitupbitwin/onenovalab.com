import { PagePlaceholder } from '@/features/shared/PagePlaceholder';

export default function ContactPage() {
  return (
    <PagePlaceholder
      title="联系与反馈"
      subtitle="Bug、建议或咨询都可以从这里提交。"
      body="反馈表单将写入 ops.feedback，并在管理后台流转处理。"
    />
  );
}
