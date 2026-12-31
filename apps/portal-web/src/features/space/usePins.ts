'use client';

import { useEffect, useState } from 'react';
import { useAudience } from '@/features/owner/OwnerSession';
import { deviceKey, devicePreferences, ownerPreferences, visibleSelection, move, type Selection } from './preferences';
import { byId, canOpen } from './catalog';

function store(owner: boolean) {
  return owner ? ownerPreferences : devicePreferences(window.localStorage);
}

export function usePins() {
  const owner = useAudience();
  const [selection, setSelection] = useState<Selection>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (owner === null) return;
    let active = true;
    async function load() {
      setSelection(undefined);
      setError('');
      try {
        const saved = await store(owner === true).read();
        if (active) setSelection(saved);
      } catch {
        if (active) setError('暂时无法读取常用模块，原有选择已保留。');
      }
    }
    void load();
    function changed(event: StorageEvent) {
      if (!owner && (event.key === deviceKey || event.key === null)) setReload(n => n + 1);
    }
    window.addEventListener('storage', changed);
    return () => {
      active = false;
      window.removeEventListener('storage', changed);
    };
  }, [owner, reload]);

  const ids = selection?.ids ?? [];
  const items = visibleSelection(ids, !!owner);
  async function save(next: string[]) {
    if (!selection || owner === null || busy || error) return;
    setBusy(true);
    try {
      setSelection(await store(owner).write(selection, next));
    } catch {
      setError('模块未保存。请重新读取最新选择后再试。');
    } finally {
      setBusy(false);
    }
  }
  function toggle(id: string) {
    const item = byId(id);
    if (item && canOpen(item, !!owner)) {
      void save(ids.includes(id) ? ids.filter(key => key !== id) : [...ids, id]);
    }
  }
  function shift(index: number, direction: -1 | 1) {
    const current = items[index];
    const target = items[index + direction];
    if (current && target) void save(move(ids, current.id, target.id));
  }
  return { items, toggle, shift, owner: owner === true, error, ready: !!selection,
    disabled: !selection || busy || !!error, retry: () => setReload(n => n + 1) };
}
export type PinControls = ReturnType<typeof usePins>;
