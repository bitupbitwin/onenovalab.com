'use client';

import { Bookmark } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { bookmarkId, bookmarkKey, decodeBookmarks, setBookmark } from './bookmarks';

const changed = 'onenova:bookmarks-changed';
function subscribe(refresh: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === bookmarkKey || event.key === null) refresh();
  }
  window.addEventListener('storage', sync);
  window.addEventListener(changed, refresh);
  window.addEventListener('pageshow', refresh);
  return () => {
    window.removeEventListener('storage', sync);
    window.removeEventListener(changed, refresh);
    window.removeEventListener('pageshow', refresh);
  };
}
function snapshot() {
  try { return localStorage.getItem(bookmarkKey) ?? '[]'; } catch { return null; }
}
export function useLocalBookmarks() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => undefined);
  try {
    if (raw === undefined) return { ids: [], ready: false, failed: false };
    if (raw !== null) return { ids: decodeBookmarks(raw), ready: true, failed: false };
  } catch { /* Preserve the unreadable value. */ }
  return { ids: [], ready: false, failed: true };
}

export function LocalBookmark({ id, iconLabel }: { id: string; iconLabel?: string }) {
  const { ids, ready, failed } = useLocalBookmarks();
  const [error, setError] = useState(false);
  const saved = ids.some(item => bookmarkId(item) === bookmarkId(id));
  function toggle() {
    try {
      setBookmark(localStorage, id, !saved);
      window.dispatchEvent(new Event(changed));
      setError(false);
    } catch { setError(true); }
  }
  const action = saved ? '取消收藏' : '收藏到本机';
  return <>
    <button type="button" disabled={!ready} aria-pressed={saved} onClick={toggle}
      aria-label={iconLabel ? action + ' · ' + iconLabel : undefined} title={iconLabel ? action : undefined}>
      {iconLabel ? <Bookmark size={19} fill={saved ? 'currentColor' : 'none'} aria-hidden /> : action}
    </button>
    {(error || failed) && <small role="alert">无法读写本机收藏，原记录已保留。</small>}
  </>;
}
