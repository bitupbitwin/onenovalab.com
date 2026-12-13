import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const script = readFileSync(new URL('../../../pwa/worker.js', import.meta.url), 'utf8');
const origin = 'https://test.invalid';

function setup() {
  const listeners = {};
  const cache = { put: vi.fn(), match: vi.fn(path => path) };
  const caches = {
    open: async () => cache,
    keys: async () => ['onenova-public-a', 'onenova-public-b', 'other-tool'],
    delete: vi.fn(),
  };
  const fetch = vi.fn(async () => new Response('ok'));
  const self = {
    location: { origin }, clients: { claim: vi.fn() },
    addEventListener(name, listener) { listeners[name] = listener; },
  };
  const config = { version: 'b', paths: ['/', '/my', '/_next/static/app.js'] };
  runInNewContext(script.replace('/* BUILD */null', JSON.stringify(config)), { self, caches, fetch, URL });
  function request(path, init = {}) {
    let response;
    listeners.fetch({
      request: { url: new URL(path, origin).href, mode: 'navigate', method: 'GET', headers: new Headers(), ...init },
      respondWith(value) { response = value; },
    });
    return response;
  }
  function run(action) {
    let task;
    listeners[action]({ waitUntil(value) { task = value; } });
    return task;
  }
  return { cache, caches, fetch, request, run };
}

describe('离线包隔离', () => {
  it('仅匿名预取，在激活后只清理本站旧版本', async () => {
    const { cache, caches, fetch, run } = setup();
    await run('install');
    expect(cache.put).toHaveBeenCalledTimes(3);
    for (const [, init] of fetch.mock.calls) expect(init.credentials).toBe('omit');
    await run('activate');
    expect(caches.delete.mock.calls).toEqual([['onenova-public-a']]);
  });
  it('私有响应中止安装，保留旧版', async () => {
    const { caches, fetch, run } = setup();
    fetch.mockResolvedValueOnce(new Response('private', { headers: { 'Cache-Control': 'private, no-store' } }));
    await expect(run('install')).rejects.toThrow('Incomplete');
    expect(caches.delete.mock.calls).toEqual([['onenova-public-b']]);
  });
  it('跳过登录、站长页面、接口、参数、外部请求和表单', () => {
    const { request, fetch } = setup();
    for (const url of ['/account/login', '/api/v1/me/session', '/admin', '/learn/hidden', '/learn-modules/hidden/index.html',
      '/my?query=1', 'https://other.invalid/']) expect(request(url)).toBeUndefined();
    expect(request('/', { method: 'POST' })).toBeUndefined();
    expect(request('/', { headers: new Headers({ rsc: '1' }) })).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('联网优先且不写入浏览数据，断网才回退', async () => {
    const { request, cache, fetch } = setup();
    expect(await (await request('/my')).text()).toBe('ok');
    fetch.mockRejectedValue(Error('offline'));
    expect(await request('/my')).toBe('/my');
    expect(await request('/community?q=example')).toBe('/pwa/offline.html');
    expect(cache.put).not.toHaveBeenCalled();
  });
});
