import { z } from 'zod';

/**
 * 环境变量校验。
 *
 * 在模块加载时（即容器启动时）立即校验，配置错误在启动阶段就暴露，
 * 而不是等到某个页面被访问时才 500。
 *
 * 注意 NEXT_PUBLIC_* 会被打进浏览器包体，绝不放任何密钥（命名词典 §6）。
 */

const serverSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  /** SSR 走容器内网直连，含 /api 前缀（后端 PathBase，ADR-0006） */
  INTERNAL_API_BASE_URL: z.string().url().default('http://127.0.0.1:8080/api'),

  /** ISR 失效回调密钥，需与 API 侧 REVALIDATE_SECRET 一致 */
  REVALIDATE_SECRET: z.string().min(16).optional(),
});

const clientSchema = z.object({
  /** 浏览器同源调用 */
  NEXT_PUBLIC_API_BASE_URL: z.string().default('/api'),

  /**
   * 站点绝对地址，用于 canonical / OG / sitemap。
   * 生产环境与本地开发环境均通过 NEXT_PUBLIC_SITE_URL 配置，
   * 具体取值见 deployment/env/.env.example。
   * 代码中禁止硬编码域名，一律读取本变量（ADR-0008）。
   */
  NEXT_PUBLIC_SITE_URL: z.string().url().default('http://127.0.0.1:8080'),

  NEXT_PUBLIC_SITE_ENV: z
    .enum(['development', 'staging', 'production'])
    .default('development'),

  /** 虚拟社区仅在显式开启且非 production 站点环境出现。 */
  NEXT_PUBLIC_COMMUNITY_DEMO: z.enum(['true', 'false']).default('false'),
});

function parse<T extends z.ZodTypeAny>(schema: T, source: unknown, label: string): z.infer<T> {
  const result = schema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`${label}环境变量校验失败：\n${details}`);
  }

  return result.data;
}

// Next.js 会在构建期把 process.env.NEXT_PUBLIC_* 静态替换，
// 因此必须逐个显式引用，不能用 process.env 展开。
export const clientEnv = parse(
  clientSchema,
  {
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SITE_ENV: process.env.NEXT_PUBLIC_SITE_ENV,
    NEXT_PUBLIC_COMMUNITY_DEMO: process.env.NEXT_PUBLIC_COMMUNITY_DEMO,
  },
  '客户端',
);

/**
 * 服务端环境变量。只能在服务端代码中调用；
 * 客户端组件误用时会因缺少变量而立即报错，而不是静默拿到 undefined。
 */
export function getServerEnv(): z.infer<typeof serverSchema> {
  return parse(
    serverSchema,
    {
      NODE_ENV: process.env.NODE_ENV,
      INTERNAL_API_BASE_URL: process.env.INTERNAL_API_BASE_URL,
      REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    },
    '服务端',
  );
}

export const isProduction = clientEnv.NEXT_PUBLIC_SITE_ENV === 'production';
