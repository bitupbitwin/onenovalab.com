'use server';

import { generateImage } from '@/lib/ai/providers';

/**
 * 桌面宠物工坊 · 阶段 A：免费预览闭环。
 *
 * 设计见 docs/design/pet-forge-server-flow.md。核心决定：
 * **免费预览阶段服务端不落任何状态** —— 生成结果内联返回，客户端自己持有。
 * 不需要任务表、不需要断点续跑、不需要后台 worker，容器重建也不影响用户手里的草稿。
 *
 * 走 Server Action 而非 Route Handler：生产环境 /api/ 归 ASP.NET 后端、
 * /internal/ 是 deny all，Next.js 没有可供浏览器直连的接口路径（guardrails 第 2 项）。
 *
 * AI Provider：已统一迁移到**火山方舟 Agent Plan** 的图片生成接口
 * （见 lib/ai/config.ts）。端点、模型、密钥由 `lib/ai` 集中管理，本文件不拼接 HTTP。
 * Agent Plan 不可用时**安全失败**并给出可读原因，绝不回退到按量付费接口
 * 或任何其他付费 Provider —— 图像生成按次计费，静默回退等于静默烧钱。
 *
 * 配置见 docs/design/ai-provider-migration.md。
 */

export type PetStep = 'canonical' | 'cartoon';

export type GenerateOutcome =
  | { ok: true; imageDataUrl: string; triesLeft: number }
  | { ok: false; reason: 'not_configured' | 'quota' | 'moderation' | 'upstream'; message: string };

/** 每步免费重试上限 */
const FREE_RETRIES: Record<PetStep, number> = { canonical: 3, cartoon: 3 };

/** 单 IP 日配额 —— 账号体系到位前的止血措施 */
const PER_IP_DAILY = 10;
/** 全站日闸 —— 真正保证账单有上限的那道锁 */
const SITE_DAILY = 200;
/** 同时进行的生成数：内存与上游速率都扛不住更多 */
const MAX_CONCURRENT = 2;

const MAX_PHOTO_BYTES = 1_500_000;

type Counter = { day: string; count: number };
const ipCounters = new Map<string, Counter>();
const siteCounter: Counter = { day: '', count: 0 };
let inFlight = 0;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function bump(counter: Counter, limit: number): boolean {
  const day = today();
  if (counter.day !== day) {
    counter.day = day;
    counter.count = 0;
  }
  if (counter.count >= limit) return false;
  counter.count += 1;
  return true;
}

/**
 * 校验 data URL 是不是真的图片。
 * 只信扩展名或前端声明是不够的 —— 必须看真实字节头。
 */
function decodeImage(dataUrl: string): { mime: string; bytes: Buffer } | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;

  const bytes = Buffer.from(match[2]!, 'base64');
  if (bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES) return null;

  // 真实字节头校验
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isWebp =
    bytes.length > 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP';

  return isPng || isJpeg || isWebp ? { mime: match[1]!, bytes } : null;
}

/** 供页面决定显示工具还是「筹备中」。只看配置是否完整，不发任何请求 */
export async function isConfigured(): Promise<boolean> {
  const { resolveImageConfig } = await import('@/lib/ai/config');
  return !('error' in resolveImageConfig());
}

export async function generatePetImage(input: {
  step: PetStep;
  photoDataUrl: string;
  feedback?: string;
  triesUsed: number;
}): Promise<GenerateOutcome> {
  const limit = FREE_RETRIES[input.step];
  if (input.triesUsed >= limit) {
    return { ok: false, reason: 'quota', message: `这一步的免费重试次数已用完（上限 ${limit} 次）。` };
  }

  const photo = decodeImage(input.photoDataUrl);
  if (!photo) {
    return { ok: false, reason: 'moderation', message: '照片格式不支持，或体积超出限制。' };
  }

  if (!bump(siteCounter, SITE_DAILY)) {
    return { ok: false, reason: 'quota', message: '今天的生成额度已用完，明天再来。' };
  }
  if (inFlight >= MAX_CONCURRENT) {
    return { ok: false, reason: 'quota', message: '当前排队人数较多，稍后再试。' };
  }

  inFlight += 1;
  try {
    const result = await generateImage({
      prompt: buildPrompt(input.step, input.feedback),
      size: '1024x1024',
      referenceImage: input.photoDataUrl,
    });

    if (!result.ok) {
      // 安全失败：不改走 /api/v3，也不换 Provider
      const reason = result.reason === 'not_configured' ? 'not_configured' : 'upstream';
      return { ok: false, reason, message: result.message };
    }

    return {
      ok: true,
      imageDataUrl: result.imageDataUrl,
      triesLeft: limit - input.triesUsed - 1,
    };
  } finally {
    inFlight -= 1;
  }
}

function buildPrompt(step: PetStep, feedback?: string): string {
  const base =
    step === 'canonical'
      ? '把照片中的主体转成一张干净的定妆图：正面、居中、纯色背景、保留可辨识的外形特征。'
      : '把定妆图转成桌面宠物风格的卡通形象：线条清晰、配色明快、适合缩小到 128px 仍可辨识、透明背景。';
  return feedback?.trim() ? `${base}\n额外要求：${feedback.trim()}` : base;
}

/** 单 IP 日配额检查。Server Action 拿不到 request 对象，由页面层在需要时调用 */
export async function checkIpQuota(ip: string): Promise<boolean> {
  const counter = ipCounters.get(ip) ?? { day: '', count: 0 };
  const allowed = bump(counter, PER_IP_DAILY);
  ipCounters.set(ip, counter);
  if (ipCounters.size > 5000) ipCounters.clear();
  return allowed;
}
