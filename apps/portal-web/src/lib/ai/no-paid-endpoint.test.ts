import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * 全仓扫描：确保源码里不存在通往按量付费接口或其他付费 Provider 的调用点。
 *
 * 单看配置校验是不够的 —— 校验只在走 `lib/ai` 时生效。
 * 这条测试防的是「有人绕过 lib/ai 直接写 fetch」，
 * 那种代码不会触发任何配置校验，但一样会烧钱。
 */

const SRC = join(process.cwd(), 'src');

/** 按量付费与其他付费 Provider 的端点特征 */
const FORBIDDEN = [
  'ark.cn-beijing.volces.com/api/v3',
  'ark.cn-beijing.volces.com/api/coding',
  'api.openai.com',
  'api.anthropic.com',
  'api.deepseek.com',
  'api.moonshot.cn',
  'open.bigmodel.cn',
  'api.minimaxi.com',
  'api.xiaomimimo.com',
  'generativelanguage.googleapis.com',
];

/**
 * 这些文件按设计就要提到这些域名，豁免。
 *
 * 豁免不等于不检查 —— 每一条都有对应的补偿性检查：
 * - `lib/ai/config.ts` 里出现 `/api/v3` 是因为它就是**拒绝名单**本身。
 *   补偿：`config.test.ts` 断言这些端点会被 `validatePlanEndpoint` 判为 `paid_endpoint`，
 *   即「出现在这个文件里」恰恰保证了它们被拒绝。该文件也不发任何请求。
 * - `ai-model-hub/providers.ts` 是资料索引页的静态数据，正文列各厂商官网与文档链接，
 *   没有任何调用代码。
 * - 两个测试文件必然包含这些字符串。
 */
const ALLOWED_FILES = [
  join('lib', 'ai', 'config.ts'),
  join('features', 'tools', 'ai-model-hub', 'providers.ts'),
  join('lib', 'ai', 'no-paid-endpoint.test.ts'),
  join('lib', 'ai', 'config.test.ts'),
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

describe('源码中不得存在付费接口调用点', () => {
  const files = walk(SRC).filter(
    (f) => !ALLOWED_FILES.some((allowed) => f.endsWith(allowed)),
  );

  it('扫描到的文件数合理（防止遍历逻辑失效导致空扫）', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(FORBIDDEN)('没有任何文件引用 %s', (needle) => {
    const offenders = files.filter((f) => readFileSync(f, 'utf8').includes(needle));
    expect(offenders.map((f) => f.replace(SRC, 'src'))).toEqual([]);
  });

  it('没有文件把密钥写成 NEXT_PUBLIC_ 变量', () => {
    const offenders = files.filter((f) => {
      const text = readFileSync(f, 'utf8');
      return /NEXT_PUBLIC_[A-Z_]*(API_KEY|SECRET|TOKEN|ARK)/.test(text);
    });
    expect(offenders.map((f) => f.replace(SRC, 'src'))).toEqual([]);
  });

  it('客户端组件不得导入 lib/ai/providers', () => {
    const offenders = files.filter((f) => {
      const text = readFileSync(f, 'utf8');
      const isClient = /^['"]use client['"]/m.test(text);
      return isClient && text.includes('lib/ai/providers');
    });
    expect(offenders.map((f) => f.replace(SRC, 'src'))).toEqual([]);
  });
});
