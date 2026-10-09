import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import nextConfig from '../../../next.config';
import { messages } from '@/messages/zh-CN';
import { HIDDEN_LEARN_MODULES, isHiddenLearnModule } from './hidden-modules';

const publicDir = (slug: string) =>
  fileURLToPath(new URL(`../../../public/learn-modules/${slug}`, import.meta.url));

describe('下线的学习模块', () => {
  it('写进开关的 slug 必须真实存在，写错了就等于什么都没隐藏', () => {
    for (const slug of HIDDEN_LEARN_MODULES) expect(existsSync(publicDir(slug)), slug).toBe(true);
  });

  it('从注册表里消失，其余模块照常保留', () => {
    const slugs = messages.learnModules.map((m) => m.slug);
    for (const slug of HIDDEN_LEARN_MODULES) expect(slugs).not.toContain(slug);
    expect(slugs.length).toBeGreaterThan(0);
    for (const slug of slugs) expect(isHiddenLearnModule(slug)).toBe(false);
  });

  it('学习页副标题不提已下线的工程原理与仿真', () => {
    if (HIDDEN_LEARN_MODULES.includes('pid') && HIDDEN_LEARN_MODULES.includes('fra')) {
      expect(messages.learn.subtitle).not.toMatch(/工程原理|仿真/);
    } else {
      expect(messages.learn.subtitle).toMatch(/工程原理/);
    }
  });

  it('静态文件目录用临时重定向挡住，指向学习列表', async () => {
    const rules = (await nextConfig.redirects?.()) ?? [];
    for (const slug of HIDDEN_LEARN_MODULES) {
      const rule = rules.find((r) => r.source === `/learn-modules/${slug}/:path*`);
      expect(rule, slug).toBeDefined();
      expect(rule?.destination).toBe('/learn');
      expect(rule?.permanent).toBe(false);
    }
  });
});
