import type { ProgressData, ServerProgress } from './api';

/**
 * 学习进度同步的纯逻辑（ADR-0019），不碰网络，便于单测。
 *
 * 规则：以最后一次修改为准。
 *   - 本机在每个模块旁记一份「同步记录」：上次同步到的服务器版本、本机是否有未上传的修改、本机最后修改时间；
 *   - 服务器已经有更新的版本、本机没有未上传修改 → 用服务器的覆盖本机；
 *   - 本机有未上传修改且比服务器那份新 → 上传本机；
 *   - 第一次在某台设备上同步、本机已有进度而服务器也有 → 用服务器的，本机原有的另存一份备份，不直接丢。
 */

export type SyncMeta = { version?: number; dirty?: boolean; modifiedAt?: string };
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type SyncDecision = 'none' | 'push-local' | 'apply-server';

const META_PREFIX = 'onenova-sync:';
const BACKUP_PREFIX = 'onenova-sync-backup:';

export function readMeta(storage: StorageLike, slug: string): SyncMeta {
  try {
    const raw = storage.getItem(META_PREFIX + slug);
    const meta = raw ? (JSON.parse(raw) as SyncMeta) : {};
    return meta && typeof meta === 'object' ? meta : {};
  } catch {
    return {};
  }
}

export function writeMeta(storage: StorageLike, slug: string, meta: SyncMeta): void {
  storage.setItem(META_PREFIX + slug, JSON.stringify(meta));
}

/** 本机这几个键的当前值；没有值的键不出现 */
export function collectLocal(storage: StorageLike, keys: readonly string[]): ProgressData {
  const data: ProgressData = {};
  for (const key of keys) {
    const value = storage.getItem(key);
    if (value !== null) data[key] = value;
  }
  return data;
}

function sameData(a: ProgressData, b: ProgressData): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}

export function decide(
  local: ProgressData,
  meta: SyncMeta,
  server: ServerProgress | null,
): SyncDecision {
  const hasLocal = Object.keys(local).length > 0;
  if (!server) return hasLocal ? 'push-local' : 'none';
  if (sameData(local, server.data)) return 'none';
  // 服务器回传「+00:00」、浏览器写「Z」，按时间比较而不是按字符串比较
  if (meta.dirty && meta.modifiedAt && Date.parse(meta.modifiedAt) > Date.parse(server.modifiedAt))
    return 'push-local';
  return 'apply-server';
}

/**
 * 用服务器那份覆盖本机，只动注册过的键；服务器没有的键从本机删掉。
 * 本机原有内容与服务器不同时先另存备份，误覆盖时还能找回。
 */
export function applyServer(
  storage: StorageLike,
  slug: string,
  keys: readonly string[],
  server: ServerProgress,
): void {
  const before = collectLocal(storage, keys);
  if (Object.keys(before).length > 0 && !sameData(before, server.data)) {
    storage.setItem(
      BACKUP_PREFIX + slug,
      JSON.stringify({ savedAt: new Date().toISOString(), data: before }),
    );
  }
  for (const key of keys) {
    const value = server.data[key];
    if (value === undefined) storage.removeItem(key);
    else storage.setItem(key, value);
  }
  writeMeta(storage, slug, { version: server.version, dirty: false, modifiedAt: server.modifiedAt });
}

export type ConflictOutcome = 'stale' | 'push-local' | 'applied' | 'same';

/**
 * 上传被服务器拒绝（409：服务器那份修改时间更晚）后怎么处理。
 *
 * 不能直接拿服务器那份覆盖本机：上传途中本机可能又改过、比服务器那份还新；
 * 也可能另一次上传已经成功，本机记的版本比这次 409 带回来的还新。
 * 所以按**此刻**的本机内容和同步记录重新决定一次。
 */
export function resolveConflict(
  storage: StorageLike,
  slug: string,
  keys: readonly string[],
  server: ServerProgress,
): ConflictOutcome {
  const meta = readMeta(storage, slug);
  if (meta.version !== undefined && meta.version > server.version) return 'stale';
  const decision = decide(collectLocal(storage, keys), meta, server);
  if (decision === 'push-local') {
    // 记下服务器已到的版本；修改仍是「未上传」，由那次修改自己排的上传送出去
    writeMeta(storage, slug, { ...meta, version: server.version });
    return 'push-local';
  }
  if (decision === 'apply-server') {
    applyServer(storage, slug, keys, server);
    return 'applied';
  }
  writeMeta(storage, slug, { version: server.version, dirty: false, modifiedAt: server.modifiedAt });
  return 'same';
}

/** 浏览器 keepalive 请求体上限 64 KB，留一点余量 */
export function fitsKeepalive(data: ProgressData): boolean {
  return new Blob([JSON.stringify({ data })]).size < 60 * 1024;
}
