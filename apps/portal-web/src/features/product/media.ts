/**
 * 产品详情页的截图与演示视频登记表（临时，M1 后改由后台上传、数据库驱动）。
 *
 * 文件放在 public/images/products/<slug>/ 下，由 scripts/prepare-product-media.py
 * 从原始 PNG 生成两档 WebP：`<name>.webp`（1600 宽，放大查看）与 `<name>-800.webp`（缩略图）。
 *
 * 硬性规则：
 *   - 截图必须来自真实软件界面，不做效果图；演示数据要中性，不出现个人账号、路径或密钥
 *   - 视频只放压缩后的短片（≤ 4 MB），页面上点击才加载，不占首屏带宽
 */

export type MediaImage = {
  /** public/ 下不含扩展名的路径，如 images/products/xcom-plus/01-main */
  base: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
};

export type MediaVideo = {
  /** public/ 下的 mp4 路径 */
  src: string;
  /** 封面图，public/ 下的路径 */
  poster: string;
  width: number;
  height: number;
  caption: string;
};

export type ProductMedia = {
  /** gallery：并列的界面截图；steps：按顺序编号的使用流程 */
  layout: 'gallery' | 'steps';
  images: readonly MediaImage[];
  video?: MediaVideo;
};

const img = (slug: string, name: string, width: number, height: number, alt: string, caption: string): MediaImage => ({
  base: `images/products/${slug}/${name}`,
  width,
  height,
  alt,
  caption,
});

export const PRODUCT_MEDIA: Readonly<Record<string, ProductMedia>> = {
  'image-harvester': {
    layout: 'steps',
    images: [
      img('image-harvester', '01-overview', 1200, 820, '图片抓取结果页', '抓取结果：演示图片按网格排列，显示分辨率、格式和文件体积。'),
      img('image-harvester', '02-filter', 1200, 820, '按图片尺寸筛选并选择', '筛选与选择：调节宽高区间，勾选需要保存的图片。'),
      img('image-harvester', '03-package', 1200, 820, '批量命名和ZIP打包设置', '打包准备：使用页面标题加序号命名，填写压缩包名称，勾选 ZIP。'),
    ],
  },
  'bump-guide': {
    layout: 'gallery',
    images: [
      img('bump-guide', '01-mom', 430, 1000, '孕育时光孕妈视角', '真实 Flutter 组件预览（演示数据）：按孕周浏览阶段内容，未连接个人记录。'),
      img('bump-guide', '02-dad', 430, 1000, '孕育时光准爸爸视角', '切换准爸爸视角：本周任务清单、孕妈状态和陪伴提示。'),
      img('bump-guide', '03-tools', 430, 1000, '孕育时光工具中心', '工具中心：胎动、宫缩、体重与待产用品记录；截图用于界面介绍，不作为医疗判断依据。'),
    ],
  },
  'hot-pot-timer': {
    layout: 'gallery',
    images: [
      img('hot-pot-timer', '01-timers', 1080, 2400, '火锅捞捞手机计时界面', '项目现有手机截图：食材卡片、预设计时与超时状态；预设时间不代表安全熟透。'),
    ],
  },
  'xcom-plus': {
    layout: 'gallery',
    images: [
      img('xcom-plus', '01-main', 1475, 950, '串口调试工具主界面', '收发主界面：每包带时间戳，右侧是串口参数与高频发送'),
      img('xcom-plus', '02-multi-send', 1475, 950, '多条发送页', '多条发送：按标签分组、每页 10 条命令，单条发送或循环轮发'),
      img('xcom-plus', '03-hex', 1475, 950, '16 进制显示', '16 进制显示：切换后已收数据整体按 HEX 重新显示'),
    ],
  },
  'xcom-plus-native': {
    layout: 'gallery',
    images: [
      img('xcom-plus-native', '01-main', 1280, 960, '原生版主界面', '主界面：与标准版相同的布局和功能'),
      img(
        'xcom-plus-native',
        '02-compare',
        1600,
        720,
        '原生版与标准版的体积、启动速度、内存对比',
        '同一台电脑实测：体积约 1/48，启动快约 10 倍，内存约 1/7',
      ),
    ],
  },
  'ai-usage': {
    layout: 'gallery',
    images: [
      img('ai-usage', '01-main', 800, 1360, 'AI 用量监控主界面', '桌面小窗：ChatGPT、Claude 的 5 小时与每周额度一目了然'),
      img('ai-usage', '02-more-providers', 800, 1360, '更多平台额度', '往下看：Gemini 各模型额度与 Grok 周额度'),
      img('ai-usage', '03-theme-panel', 800, 1360, '配色画板', '配色画板：12 种配色，一键切换整窗背景'),
      img('ai-usage', '04-theme-midnight', 800, 1360, '午夜配色', '午夜配色'),
      img('ai-usage', '05-theme-blue', 800, 1360, '蓝色配色', '蓝色配色'),
    ],
  },
  'idea-2-video': {
    layout: 'steps',
    images: [
      img('idea-2-video', '01-new-topic', 1600, 1000, '新建产线', '粘贴素材、写下内容梗概与具体要求，选择生成路径'),
      img('idea-2-video', '02-title-script', 1600, 954, '标题候选与口播稿', 'AI 给出多个标题候选，并写好口播稿'),
      img('idea-2-video', '03-covers', 1600, 630, '多尺寸封面', '封面一次出齐 16:9、9:16、4:3、3:4 多种比例'),
      img('idea-2-video', '04-frames', 1600, 1010, '逐镜画面', '按分镜逐张出图，再配音、合成为竖版成片'),
      img('idea-2-video', '05-review', 1600, 785, 'AI 评审', 'AI 评审打分，给出修改建议，并预检极限词等合规风险'),
      img('idea-2-video', '06-publish', 1600, 1356, '多平台发布包', '同一条成片派生抖音、小红书、B 站、视频号的封面与文案'),
    ],
    video: {
      src: 'videos/products/idea-2-video/demo.mp4',
      poster: 'images/products/idea-2-video/07-video-poster.webp',
      width: 540,
      height: 960,
      caption: '53 秒成片：由上面这条示例选题自动生成（画面与配音均为 AI 生成，已标注）。',
    },
  },
  'batch-vision-studio': {
    layout: 'steps',
    images: [
      img('batch-vision-studio', '01-script', 1600, 1000, '剧本与一键全流程', '写好或让 AI 扩写剧本，一键跑完从剧本到成片的全流程'),
      img('batch-vision-studio', '02-characters', 1600, 1000, '角色生成', '从剧本自动提取角色，生成统一形象的角色设定图'),
      img('batch-vision-studio', '03-scenes', 1600, 1000, '场景生成', '场景同样自动提取并出图，整部剧画风保持一致'),
      img('batch-vision-studio', '04-storyboard', 1600, 1000, '分镜与分镜视频', '逐镜编写画面描述，绑定角色、场景与道具，生成分镜视频'),
      img('batch-vision-studio', '05-canvas', 1600, 1000, '画布模式', '画布模式：整集的剧本、素材与分镜在一张图上批量编排'),
    ],
    video: {
      src: 'videos/products/batch-vision-studio/demo.mp4',
      poster: 'images/products/batch-vision-studio/06-video-poster.webp',
      width: 540,
      height: 960,
      caption: '30 秒剪辑：软件自带示例工程「衣服设计天才」的 6 段分镜视频，各取前 5 秒（示例来自 LocalMiniDrama 原项目）。',
    },
  },
  'subtitle-studio': {
    layout: 'steps',
    images: [
      img('subtitle-studio', '01-imported', 1441, 900, '导入视频', '导入英文视频（也可直接拖入），选择识别模型与翻译服务'),
      img('subtitle-studio', '02-processing', 1441, 900, '处理中', '本机识别英文语音，有 NVIDIA 显卡时自动用 GPU 加速'),
      img('subtitle-studio', '03-result', 1441, 900, '识别与翻译结果', '识别与翻译完成：英文原文与中文译文逐句对照，可双击修改'),
      img('subtitle-studio', '04-exported', 1441, 900, '导出成功', '一键导出带中文字幕的 MP4，也可导出中文或中英双语 SRT'),
      img('subtitle-studio', '05-style', 1441, 900, '字幕样式设置', '字幕样式：字号、颜色、描边、背景和位置，实时预览'),
      img('subtitle-studio', '06-output', 1280, 720, '带中文字幕的成片画面', '成片效果：中文字幕已烧录进画面'),
    ],
    video: {
      src: 'videos/products/subtitle-studio/demo.mp4',
      poster: 'images/products/subtitle-studio/06-output-800.webp',
      width: 1280,
      height: 720,
      caption: '22 秒演示：自制的英文配音示例视频，经识别、翻译后导出的中文字幕成片。',
    },
  },
};

export function mediaFor(slug: string): ProductMedia | undefined {
  return PRODUCT_MEDIA[slug];
}

export function imageSrc(image: MediaImage, size: 'full' | 'thumb'): string {
  return `/${image.base}${size === 'thumb' ? '-800' : ''}.webp`;
}
