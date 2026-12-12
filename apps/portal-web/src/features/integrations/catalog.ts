import lock from "../../../../../integrations/upstreams.lock.json";

const definitions = [
  {
    slug: "baby-buddy",
    name: "Baby Buddy",
    displayName: "宝宝日常记录",
    scenes: ["family"],
    keywords: "育儿 宝宝 喂养 奶量 睡眠 尿布 新生儿",
    problem: "照顾宝宝时，喂养、睡眠和换尿布的时间容易记混。",
    blurb:
      "记录三类日常事件，查看北京时间线和每日汇总，支持本机保存与备份。基于 Baby Buddy 的轻量改编，不含家庭云同步。",
    mode: "local",
    license: "BSD-2-Clause",
    privacy: "记录只保存在本设备浏览器，可导入、导出备份；不上传宝宝资料。",
  },
  {
    slug: "markitdown",
    name: "MarkItDown",
    displayName: "文档转 Markdown",
    scenes: ["ai", "work"],
    keywords: "PDF Word Excel PPT 文档转换 AI Markdown",
    problem: "想把文档交给 AI 阅读，复制粘贴却打乱了结构。",
    blurb: "基于微软 MarkItDown，把指定格式的文档转换成 Markdown；不含扫描件 OCR，服务接通后开放。",
    mode: "worker",
    license: "MIT",
    privacy: "文件上传到转换服务，处理完成或失败后删除临时文件；不调用外部大模型。",
  },
  {
    slug: "squoosh",
    name: "Squoosh",
    displayName: "图片压缩与格式转换",
    scenes: ["video", "work"],
    keywords: "图片 压缩 封面 JPEG PNG WebP AVIF 格式",
    problem: "封面图片太大，上传和打开都很慢。",
    blurb: "在浏览器里压缩图片、调整尺寸并比较前后效果。基于 Squoosh，自托管版本已移除 Google Analytics。",
    mode: "static",
    license: "Apache-2.0 及各编解码器许可",
    privacy: "图片在本设备处理，不上传；压缩编解码器按需从本站加载。",
  },
  {
    slug: "auto-editor",
    name: "Auto-Editor",
    displayName: "口播自动去静音",
    scenes: ["video"],
    keywords: "剪辑 口播 静音 音频 视频 自动剪辑",
    problem: "口播里停顿太多，逐段剪掉很费时间。",
    blurb: "使用 Auto-Editor 按音量检测并剪除静音，设置保留边距后导出 MP4；服务接通后开放。",
    mode: "worker",
    license: "Unlicense；二进制所含库许可另列",
    privacy: "文件上传到剪辑服务，完成或失败后清理；不调用 AI，不提供语音内容识别。",
  },
  {
    slug: "excalidraw",
    name: "Excalidraw",
    displayName: "随手画图",
    scenes: ["work", "learning"],
    keywords: "画图 白板 流程图 示意图 手绘 图解",
    problem: "想画张流程图或解释一个想法，又不想安装复杂软件。",
    blurb: "中文手绘风格画布，画流程、示意与草图，支持本地保存和图片导出。基于 Excalidraw，不含多人协作。",
    mode: "local",
    license: "MIT；字体许可随包保留",
    privacy: "单人画布保存在本设备浏览器，不提供云端分享或实时协作。",
  },
  {
    slug: "omni-tools",
    name: "OmniTools",
    displayName: "文件小工具",
    scenes: ["work", "video"],
    keywords: "PDF 合并 拆分 图片 尺寸 JSON CSV 格式化",
    problem: "合并 PDF、调整图片和转换数据，总要到处找工具。",
    blurb:
      "精选 PDF、图片尺寸与 JSON/CSV 功能，在浏览器本地处理。基于 OmniTools 的精简改编，未引入抠图、OCR 或视频转码模块。",
    mode: "local",
    license: "MIT；PDF-lib MIT",
    privacy: "文件和文本在本设备处理，不上传；无需注册。",
  },
  {
    slug: "spliit",
    name: "Spliit",
    displayName: "一起分账",
    scenes: ["money", "life"],
    keywords: "AA 分账 聚餐 旅行 结算 均分 份数",
    problem: "聚餐、旅行几个人轮流付款，最后谁还谁多少钱？",
    blurb: "按人均或份数分摊支出，精确到分地计算余额和结算建议。基于 Spliit 的本地版，支持导入导出。",
    mode: "local",
    license: "MIT",
    privacy: "账本只保存在此浏览器，没有在线分享链接；可导出备份。",
  },
  {
    slug: "actual-budget",
    name: "Actual Budget",
    displayName: "家庭预算",
    scenes: ["money"],
    keywords: "预算 记账 家庭 信封 月度 账户",
    problem: "每个月花了多少、各类预算还剩多少，总是心里没底。",
    blurb: "接入完整的 Actual Budget，进行信封预算和账户管理；独立服务部署完成后开放。",
    mode: "standalone",
    license: "MIT",
    privacy: "预算与账号由独立 Actual Budget 服务管理，不共用本站站长账号。",
  },
  {
    slug: "mealie",
    name: "Mealie",
    displayName: "一周菜单与购物清单",
    scenes: ["life", "family"],
    keywords: "菜单 食谱 做饭 购物清单 买菜 一周",
    problem: "每天想吃什么、需要买什么，总在重复纠结。",
    blurb: "接入完整的 Mealie，收藏食谱、安排每周菜单并生成购物清单；独立服务部署完成后开放。",
    mode: "standalone",
    license: "AGPL-3.0",
    privacy: "食谱、清单与账号由独立 Mealie 服务管理，不共用本站站长账号。",
  },
  {
    slug: "it-tools",
    name: "IT-Tools",
    displayName: "开发者转换工具",
    scenes: ["work"],
    keywords: "整数 进制 二进制 十六进制 编码 解码 UTF-8 Unicode Base64 URL UUID",
    problem: "排查程序问题时，需要快速核对进制、编码和标识符。",
    blurb: "换算大整数进制，双向转换 Base64、URL 参数、二进制和字符实体，或批量生成 UUID。基于 IT-Tools 的中文精简版。",
    mode: "static",
    license: "GPL-3.0",
    privacy: "输入只在当前页面处理，不上传，也不写入浏览器存储。",
  },
  {
    slug: "anki",
    name: "Anki",
    displayName: "自制记忆卡片",
    scenes: ["learning"],
    keywords: "Anki 闪卡 单词 自制题库 记忆卡 间隔重复 复习 背诵 TSV",
    problem: "学过的单词和知识点，隔多久再复习一次？",
    blurb: "把自己的笔记做成问答卡，翻面自测，按记忆程度安排下次复习。移植自 Anki 经典调度，支持双列文本导入导出。",
    mode: "static",
    license: "AGPL-3.0-or-later",
    privacy: "卡片和进度保存在本机浏览器，不连接 AnkiWeb。清理浏览器或换设备前请导出备份。",
  },
] as const;

export const integrationDefinitions = definitions;
export type IntegrationSlug = (typeof definitions)[number]["slug"];
export function integrationIsReady(slug: IntegrationSlug) {
  if (slug === "markitdown" || slug === "auto-editor") return process.env.NEXT_PUBLIC_CONVERSION_TOOLS_READY === "true";
  if (slug === "actual-budget") return process.env.NEXT_PUBLIC_ACTUAL_BUDGET_READY === "true";
  if (slug === "mealie") return process.env.NEXT_PUBLIC_MEALIE_READY === "true";
  return true;
}
export const integratedCatalog = definitions.map((p) => ({
  slug: p.slug,
  name: p.name,
  displayName: p.displayName,
  containers: ["online"] as const,
  scenes: p.scenes,
  keywords: p.keywords,
  problem: p.problem,
  blurb: p.blurb,
  origin: "adapted" as const,
  status: integrationIsReady(p.slug) ? ("live" as const) : ("planned" as const),
  // A planned tool retains an information page; toolHrefOf gates the public "use now" action.
  toolHref: "/tools/" + p.slug,
}));
export function integrationInfo(slug: string) {
  const definition = definitions.find((p) => p.slug === slug);
  if (definition) return { ...definition, source: lock.projects.find((p) => p.slug === slug)! };
  if (slug === "evolution-of-trust")
    return {
      slug,
      name: "The Evolution of Trust",
      displayName: "信任的进化",
      mode: "static" as const,
      license: "CC0；翻译 CC0；原 CC0 背景音乐与本站合成音效",
      privacy: "互动在浏览器运行，不保存个人资料。",
      source: lock.projects.find((p) => p.slug === slug)!,
    };
  return undefined;
}
