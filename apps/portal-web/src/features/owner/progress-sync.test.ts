import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { messages } from '@/messages/zh-CN';
import { HIDDEN_LEARN_MODULES } from '@/features/learn/hidden-modules';
import {
  applyServer,
  collectLocal,
  decide,
  fitsKeepalive,
  readMeta,
  resolveConflict,
  writeMeta,
  type StorageLike,
} from './progress-sync';

function memory(initial: Record<string, string> = {}): StorageLike & { dump(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

const server = (data: Record<string, string>, modifiedAt = '2026-10-24T10:00:00+00:00') => ({
  data,
  version: 3,
  modifiedAt,
});

describe('进度同步：以最后一次修改为准（ADR-0019）', () => {
  it('服务器还没有：本机有进度就上传，没有就不动', () => {
    expect(decide({ k: '1' }, {}, null)).toBe('push-local');
    expect(decide({}, {}, null)).toBe('none');
  });

  it('两边一样：不动', () => {
    expect(decide({ k: '1' }, {}, server({ k: '1' }))).toBe('none');
  });

  it('本机没有未上传修改：用服务器的', () => {
    expect(decide({ k: 'old' }, { version: 2, dirty: false }, server({ k: 'new' }))).toBe('apply-server');
  });

  it('本机有更新的未上传修改：上传本机（跨时区格式按时间比较）', () => {
    const meta = { dirty: true, modifiedAt: '2026-10-24T10:00:01.000Z' };
    expect(decide({ k: 'mine' }, meta, server({ k: 'theirs' }))).toBe('push-local');
  });

  it('本机的未上传修改比服务器旧：用服务器的', () => {
    const meta = { dirty: true, modifiedAt: '2026-10-24T09:59:59.000Z' };
    expect(decide({ k: 'mine' }, meta, server({ k: 'theirs' }))).toBe('apply-server');
  });

  it('覆盖本机时只动注册过的键、删掉服务器没有的键，并备份原来的进度', () => {
    const store = memory({ a: 'old', b: 'gone', other: 'keep' });
    applyServer(store, 'demo', ['a', 'b'], server({ a: 'new' }));
    const after = store.dump();
    expect(after.a).toBe('new');
    expect(after.b).toBeUndefined();
    expect(after.other).toBe('keep');
    expect(JSON.parse(after['onenova-sync-backup:demo'] ?? '{}').data).toEqual({ a: 'old', b: 'gone' });
    expect(readMeta(store, 'demo')).toMatchObject({ version: 3, dirty: false });
  });

  it('同步记录读写容错', () => {
    const store = memory({ 'onenova-sync:x': 'not json' });
    expect(readMeta(store, 'x')).toEqual({});
    writeMeta(store, 'x', { dirty: true });
    expect(readMeta(store, 'x')).toEqual({ dirty: true });
    expect(collectLocal(memory({ a: '1' }), ['a', 'b'])).toEqual({ a: '1' });
  });

  it('超过 keepalive 上限的数据改用普通请求', () => {
    expect(fitsKeepalive({ k: 'x' })).toBe(true);
    expect(fitsKeepalive({ k: 'x'.repeat(70 * 1024) })).toBe(false);
  });
});

describe('上传被拒（409）后按此刻的本机状态重新决定', () => {
  // 10:00 的修改上传途中，服务器已有另一台设备 10:01 的版本
  const rejected = server({ k: 'server-middle' }, '2026-10-24T10:01:00+00:00');

  it('上传途中本机又改过、比服务器新：保留本机并继续标「未上传」', () => {
    const store = memory({ k: 'newest-local' });
    writeMeta(store, 'demo', { version: 2, dirty: true, modifiedAt: '2026-10-24T10:02:00Z' });
    expect(resolveConflict(store, 'demo', ['k'], rejected)).toBe('push-local');
    expect(store.dump().k).toBe('newest-local');
    expect(readMeta(store, 'demo')).toEqual({
      version: 3,
      dirty: true,
      modifiedAt: '2026-10-24T10:02:00Z',
    });
  });

  it('本机没有更新的修改：换成服务器那份', () => {
    const store = memory({ k: 'local-10:00' });
    writeMeta(store, 'demo', { version: 2, dirty: true, modifiedAt: '2026-10-24T10:00:00Z' });
    expect(resolveConflict(store, 'demo', ['k'], rejected)).toBe('applied');
    expect(store.dump().k).toBe('server-middle');
    expect(readMeta(store, 'demo')).toMatchObject({ version: 3, dirty: false });
  });

  it('另一次上传已经成功、本机记的版本更新：这次 409 带回的旧版本不用', () => {
    const store = memory({ k: 'newest-local' });
    writeMeta(store, 'demo', { version: 4, dirty: false, modifiedAt: '2026-10-24T10:02:00Z' });
    expect(resolveConflict(store, 'demo', ['k'], rejected)).toBe('stale');
    expect(store.dump().k).toBe('newest-local');
    expect(readMeta(store, 'demo')).toMatchObject({ version: 4, dirty: false });
  });

  it('两边内容已经一样：只更新同步记录', () => {
    const store = memory({ k: 'server-middle' });
    writeMeta(store, 'demo', { version: 2, dirty: true, modifiedAt: '2026-10-24T10:00:00Z' });
    expect(resolveConflict(store, 'demo', ['k'], rejected)).toBe('same');
    expect(readMeta(store, 'demo')).toMatchObject({ version: 3, dirty: false });
  });
});

/** 模块目录里所有文本文件拼起来，用来核对注册的存储键真的被模块使用 */
function moduleSource(slug: string): string {
  const root = path.join(process.cwd(), 'public', 'learn-modules', slug);
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(html|js|mjs)$/.test(name)) out.push(readFileSync(full, 'utf8'));
    }
  };
  walk(root);
  return out.join('\n');
}

describe('学习模块的进度键注册', () => {
  const modules = messages.learnModules.filter((m) => !HIDDEN_LEARN_MODULES.includes(m.slug));

  it('会存进度的模块都登记了 progressKeys，不存进度的没有', () => {
    for (const m of modules) {
      const persists = 'persistProgress' in m && m.persistProgress === true;
      const keys = 'progressKeys' in m ? (m.progressKeys ?? []) : [];
      expect(keys.length > 0, m.slug).toBe(persists);
    }
  });

  it('登记的键确实出现在模块源码里，且不和主站的 on- 前缀冲突', () => {
    for (const m of modules) {
      const keys = 'progressKeys' in m ? (m.progressKeys ?? []) : [];
      if (!keys.length) continue;
      const source = moduleSource(m.slug);
      for (const key of keys) {
        expect(key.startsWith('on-'), key).toBe(false);
        expect(key).toMatch(/^[A-Za-z0-9:_.-]{1,64}$/);
        // 有的模块把键拆成前缀常量拼接（如 dopa-drill 的 'dopa-drill' + ':v1'），只核对前缀
        const prefix = key.split(/[:-]v\d+$/)[0] ?? key;
        expect(source.includes(key) || source.includes(prefix), `${m.slug}: ${key}`).toBe(true);
      }
    }
  });
});
