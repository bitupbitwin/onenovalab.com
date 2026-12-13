import type { Metadata } from 'next';
import { PagePlaceholder } from '@/features/shared/PagePlaceholder';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.labs.title,
  description: messages.labs.subtitle,
};

/**
 * OneNova Labs 入口页。
 *
 * MVP 只做预留入口，**不加入任何实验产品**（强制约束 §0-2 / D-12）。
 * 临时文件夹不是产品；项目必须满足准入标准后才会出现在这里。
 */
export default function LabsPage() {
  const { labs } = messages;

  return (
    <PagePlaceholder
      title={labs.title}
      subtitle={labs.subtitle}
      body={`${labs.comingSoonTitle} —— ${labs.comingSoonBody}`}
    >
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold">{labs.criteriaTitle}</h2>
          <ul className="mt-4 space-y-2 text-sm" style={{ color: 'var(--on-color-text-muted)' }}>
            {labs.criteria.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden="true">·</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold">{labs.stagesTitle}</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr style={{ color: 'var(--on-color-text-muted)' }}>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    状态
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    含义
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    用户预期
                  </th>
                </tr>
              </thead>
              <tbody>
                {labs.stages.map((stage) => (
                  <tr key={stage.code} className="border-t" style={{ borderColor: 'var(--on-color-border)' }}>
                    <th scope="row" className="py-2.5 pr-4 font-mono text-xs font-medium">
                      {stage.code}
                    </th>
                    <td className="py-2.5 pr-4" style={{ color: 'var(--on-color-text-muted)' }}>
                      {stage.meaning}
                    </td>
                    <td className="py-2.5" style={{ color: 'var(--on-color-text-muted)' }}>
                      {stage.expectation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PagePlaceholder>
  );
}
