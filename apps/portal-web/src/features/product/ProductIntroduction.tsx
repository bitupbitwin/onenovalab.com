const INTRODUCTIONS: Record<string, { lead: string; items: { title: string; body: string }[]; note: string }> = {
  'image-harvester': {
    lead: '打开网页、抓取图片、筛选后批量保存。截图使用扩展真实界面和演示图片。',
    items: [
      { title: '抓取当前网页', body: '点击扩展图标查看图片列表，支持普通图片、响应式图片、常见懒加载图片、背景图和视频封面。深度扫描可继续发现滚动后加载的图片。' },
      { title: '筛出需要的图片', body: '按宽高区间、横竖方向、格式、文件大小和 URL 关键词筛选，切换排序，勾选需要的图片或批量全选。' },
      { title: '命名与打包保存', body: '按原文件名、页面标题或自定义模板命名，也可逐张改名。支持逐张下载或合并为 ZIP，减少重复另存操作。' },
    ],
    note: '扩展以 ZIP 形式提供，解压后在 Chrome / Edge 的扩展管理页开启「开发者模式」并加载解压出的文件夹即可使用，下载页有详细步骤。扩展使用网页访问、脚本注入、本地存储及下载权限，操作由用户触发，不上传任何数据。部分网站的防盗链、登录限制或临时地址可能导致下载失败。请只保存你有权使用的图片。',
  },
  'hot-pot-timer': {
    lead: '手机上的多食材计时面板，应用内名称为“火锅捞捞”。',
    items: [
      { title: '食材卡片', body: '以两列卡片展示毛肚、鸭肠、牛肉、虾滑、豆腐等食材，查看各自的预设计时。' },
      { title: '分别开始计时', body: '点击食材开始独立倒计时。不同食材各计各的，用光圈颜色和剩余时间查看当前状态。' },
      { title: '到时与超时提醒', body: '倒计时结束和超时会显示不同状态，并调用设备的声音、震动能力；实际提醒效果取决于手机和系统设置。' },
    ],
    note: 'Android 版安装包可在下载页获取，下载后需允许「安装未知来源应用」。预设时长仅用于计时提醒，不代表食材已安全熟透；应结合食材厚度、是否预熟、锅内温度及包装烹饪要求判断。',
  },
  'bump-guide': {
    lead: '围绕孕周组织记录与家庭分工，应用内名称为“孕育时光”。',
    items: [
      { title: '孕周时间线', body: '根据预产期、末次月经或 B 超孕周设定基准，在第 1–40 周之间切换，查看阶段内容、产检事项和自定义节点。' },
      { title: '孕妈与准爸爸视角', body: '切换视角后查看不同的关注事项和任务清单，勾选已完成事项，方便家庭分工。' },
      { title: '记录与提醒', body: '提供胎动计数、宫缩计时、体重记录和待产包清单，并可为事件设置本地提醒。提醒能力仍需在实际手机上核验。' },
      { title: '知识库与本地保存', body: '知识卡片支持标签筛选，孕期基准、勾选状态和自定义节点保存在设备本地。云端 AI 提取、双人同步和云备份尚未接入。' },
    ],
    note: 'Android 版安装包可在下载页获取，下载后需允许「安装未知来源应用」。下方为原 App 组件在手机尺寸下的演示预览，实际设备字体和系统栏可能不同。阶段知识及工具用于记录和一般信息参考，不能替代产检或医疗判断；身体异常时应及时联系医护人员。',
  },
};
export function ProductIntroduction({ slug }: { slug: string }) {
  const content = INTRODUCTIONS[slug];
  if (!content) return null;
  return (
    <section className="mt-10" aria-labelledby="product-introduction-heading">
      <h2 id="product-introduction-heading" className="on-heading-cjk text-xl font-semibold">界面与功能介绍</h2>
      <p className="text-muted mt-2 max-w-3xl">{content.lead}</p>
      <ol className="mt-5 grid gap-4 sm:grid-cols-2">
        {content.items.map((item, index) => (
          <li key={item.title} className="border-line bg-surface rounded-[var(--radius-md)] border p-5">
            <p className="on-numeric text-brand text-xs">{String(index + 1).padStart(2, '0')}</p>
            <h3 className="mt-2 font-semibold">{item.title}</h3>
            <p className="text-muted mt-2 text-sm leading-relaxed">{item.body}</p>
          </li>
        ))}
      </ol>
      <p className="text-muted mt-4 text-sm leading-relaxed" role="note">{content.note}</p>
    </section>
  );
}
