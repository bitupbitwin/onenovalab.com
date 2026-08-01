import { messages } from '@/messages/zh-CN';

/**
 * 全屏模块布局。
 *
 * 与 (site) 并列的独立路由组：**不套 SiteShell**，因此没有页头、页脚与外层滚动。
 * 互动学习模块自带完整界面并有自己的滚动，再叠一层站点外壳会得到两条滚动条 ——
 * 用户得先滚外层才能看全模块，纯粹是干扰。
 *
 * 代价是这些页面上没有全站导航。用一条极窄的返回条补上，
 * 页面本身固定为一屏高、不滚动，滚动条只属于模块自己。
 */
export default function ModuleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <a href="#module" className="on-skip-link">
        {messages.nav.skipToContent}
      </a>
      {children}
    </div>
  );
}
