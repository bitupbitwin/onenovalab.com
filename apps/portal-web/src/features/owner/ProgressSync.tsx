'use client';

import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { getProgress, getSession, OwnerApiError, putProgress } from './api';
import {
  applyServer,
  collectLocal,
  decide,
  fitsKeepalive,
  readMeta,
  resolveConflict,
  writeMeta,
} from './progress-sync';

/**
 * 学习模块页的进度同步（ADR-0019）。
 *
 * 只对声明了 progressKeys 的模块生效；访客或未登录时什么都不做，模块照常把进度存在本机。
 * 站长登录后：
 *   1. 打开模块前先拉服务器那份，按「以最后一次修改为准」决定覆盖本机还是上传本机，然后才加载 iframe；
 *   2. 模块（同源 iframe）每次写 localStorage，外层页面都会收到 storage 事件，停顿 3 秒后上传一次；
 *   3. 切走或关闭页面时再补传一次。
 * 未登录时也会给本机修改打上时间戳，以后登录时这些离线进度不会被旧的服务器版本盖掉。
 */

type Status = 'idle' | 'checking' | 'local' | 'synced' | 'syncing' | 'error' | 'expired' | 'replaced';

const SyncContext = createContext<{ status: Status; ready: boolean; frame: number }>({
  status: 'idle',
  ready: true,
  frame: 0,
});

const PUSH_DELAY = 3000;
const SESSION_TIMEOUT = 4000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function ProgressSync({
  slug,
  keys,
  children,
}: {
  slug: string;
  keys: readonly string[];
  children: React.ReactNode;
}) {
  const enabled = keys.length > 0;
  const [status, setStatus] = useState<Status>(enabled ? 'checking' : 'idle');
  const [ready, setReady] = useState(!enabled);
  // 本机进度被服务器那份换掉时加一，模块 iframe 随之重新载入
  const [frame, setFrame] = useState(0);
  const authed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // 服务端组件传来的数组每次渲染都是新对象，按内容固定下来
  const keyList = useMemo(() => [...keys], [keys.join('\n')]); // eslint-disable-line react-hooks/exhaustive-deps

  const push = useCallback(
    async (keepalive = false) => {
      const store = storage();
      if (!store || !authed.current) return;
      const meta = readMeta(store, slug);
      if (!meta.dirty) return;
      const data = collectLocal(store, keyList);
      const modifiedAt = meta.modifiedAt ?? new Date().toISOString();
      setStatus('syncing');
      try {
        const saved = await putProgress(slug, data, modifiedAt, keepalive && fitsKeepalive(data));
        // 上传途中又有新修改：保持「未上传」，下一次再传
        const latest = readMeta(store, slug);
        const stillDirty = latest.modifiedAt !== modifiedAt;
        writeMeta(store, slug, {
          version: saved.version,
          dirty: stillDirty,
          modifiedAt: latest.modifiedAt ?? saved.modifiedAt,
        });
        setStatus(stillDirty ? 'syncing' : 'synced');
      } catch (error) {
        if (error instanceof OwnerApiError && error.status === 401) {
          authed.current = false;
          setStatus('expired');
        } else if (error instanceof OwnerApiError && error.status === 409 && error.current) {
          const outcome = resolveConflict(store, slug, keyList, error.current);
          if (outcome === 'applied') {
            // 另一台设备的修改更新：本机换成那份，并重新载入模块，
            // 免得模块内存里的旧进度下次写盘时又把它盖回去
            setFrame((n) => n + 1);
            setStatus('replaced');
          } else {
            setStatus(readMeta(store, slug).dirty ? 'syncing' : 'synced');
          }
        } else {
          setStatus('error');
        }
      }
    },
    [slug, keyList],
  );

  // 打开模块前：确认登录、拉取并合并
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const store = storage();
    (async () => {
      try {
        if (!store) throw new Error('no storage');
        const session = await withTimeout(getSession(), SESSION_TIMEOUT);
        if (!session.authenticated) {
          if (!cancelled) setStatus('local');
          return;
        }
        const server = await withTimeout(getProgress(slug), SESSION_TIMEOUT);
        if (cancelled) return;
        authed.current = true;
        const local = collectLocal(store, keyList);
        const meta = readMeta(store, slug);
        const decision = decide(local, meta, server);
        if (decision === 'apply-server' && server) {
          applyServer(store, slug, keyList, server);
          setStatus('synced');
        } else if (decision === 'push-local') {
          writeMeta(store, slug, {
            ...meta,
            dirty: true,
            modifiedAt: meta.modifiedAt ?? new Date().toISOString(),
          });
          await push();
        } else {
          if (server) {
            writeMeta(store, slug, {
              version: server.version,
              dirty: false,
              modifiedAt: server.modifiedAt,
            });
          }
          setStatus('synced');
        }
      } catch {
        // 连不上服务器：不挡住学习，进度照常存在本机
        if (!cancelled) setStatus(authed.current ? 'error' : 'local');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, slug, keyList, push]);

  // 模块运行中：记下本机修改，停顿后上传；切走、关闭、离开页面时补传
  useEffect(() => {
    if (!enabled) return;
    const store = storage();
    if (!store) return;
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== store || !event.key || !keyList.includes(event.key)) return;
      writeMeta(store, slug, {
        ...readMeta(store, slug),
        dirty: true,
        modifiedAt: new Date().toISOString(),
      });
      if (!authed.current) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void push(), PUSH_DELAY);
    };
    const onHidden = () => {
      if (document.visibilityState === 'hidden') void push(true);
    };
    const onPageHide = () => void push(true);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onPageHide);
      clearTimeout(timer.current);
      void push(true);
    };
  }, [enabled, slug, keyList, push]);

  return <SyncContext.Provider value={{ status, ready, frame }}>{children}</SyncContext.Provider>;
}

const text = messages.progressSync;

/** 顶栏里的一行小状态；不同步的模块不显示 */
export function SyncStatus() {
  const { status } = useContext(SyncContext);
  if (status === 'idle') return null;
  const label = {
    checking: text.checking,
    local: text.local,
    synced: text.synced,
    syncing: text.syncing,
    error: text.error,
    expired: text.expired,
    replaced: text.replaced,
  }[status];
  const good = status === 'synced' || status === 'syncing';
  return (
    <span className="text-muted hidden shrink-0 items-center gap-1.5 text-[0.6875rem] md:inline-flex" role="status">
      <span
        aria-hidden="true"
        className="inline-block size-1.5 rounded-full"
        style={{ background: good ? 'var(--on-color-success)' : 'var(--on-color-border-strong)' }}
      />
      {label}
      {(status === 'local' || status === 'expired') && (
        <Link href="/account/login" className="text-brand hover:underline">
          {text.loginHint}
        </Link>
      )}
    </span>
  );
}

/** 拉取完成前不加载模块，免得模块先读到旧进度 */
export function SyncedFrame(props: React.IframeHTMLAttributes<HTMLIFrameElement>) {
  const { ready, frame } = useContext(SyncContext);
  if (!ready) return <div className="min-h-0 w-full flex-1" aria-busy="true" />;
  return <iframe key={frame} {...props} />;
}
