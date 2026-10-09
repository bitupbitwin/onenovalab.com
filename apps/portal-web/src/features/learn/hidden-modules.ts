/**
 * 暂时下线的学习模块 —— 这是唯一的开关。
 *
 * 写进这里的模块 slug 会同时：
 *   1. 从学习列表、首页、产品滚动条和计数里消失；
 *   2. /learn/<slug> 返回 404（模块页只渲染注册表里的模块）；
 *   3. /learn-modules/<slug>/ 下的静态文件不再能直接打开，一律跳回 /learn
 *      （next.config.ts 里的重定向；静态文件在 public/ 里，光从列表摘掉是挡不住直达地址的）。
 *
 * 模块文件和注册表条目都原样保留，恢复时把 slug 从下面删掉、重新发布即可。
 *
 * 本文件被 next.config.ts 直接引用（走相对路径，那里没有 `@/` 别名），所以不要在这里 import 任何东西。
 */
export const HIDDEN_LEARN_MODULES: readonly string[] = ['pid', 'fra'];

export function isHiddenLearnModule(slug: string): boolean {
  return HIDDEN_LEARN_MODULES.includes(slug);
}
