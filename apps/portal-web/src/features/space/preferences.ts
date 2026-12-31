import { getProgress, putProgress } from '@/features/owner/api';
import { byId, canOpen, type SpaceModule } from './catalog';

export const deviceKey = 'onenova-pins-v1';
const slot = 'life-pins-v1';
const ownerDefaults = ['welcome', 'plan', 'bag', 'expenses', 'guide'];

export type Selection = { ids: string[]; revision: string | number | null };
export interface Preferences {
  read(): Promise<Selection>;
  write(previous: Selection, ids: string[]): Promise<Selection>;
}

// Retain unknown IDs across an older client or temporarily hidden catalog entry.
// Visibility and destination are always resolved from the current platform catalog.
export function decodeIds(raw: string) {
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data) || data.length > 500 || new Set(data).size !== data.length ||
      !data.every(id => typeof id === 'string' && /^[a-z0-9-]{1,100}$/.test(id))) throw Error('invalid');
  return data as string[];
}

export function visibleSelection(ids: string[], owner: boolean) {
  return ids.map(byId).filter((m): m is SpaceModule => !!m && canOpen(m, owner));
}

export function move(ids: string[], current: string, target: string) {
  const next = ids.slice();
  const from = ids.indexOf(current);
  const to = ids.indexOf(target);
  if (from >= 0 && to >= 0) next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function devicePreferences(storage: Storage): Preferences {
  return {
    async read() {
      const raw = storage.getItem(deviceKey);
      return { ids: raw === null ? [] : decodeIds(raw), revision: raw };
    },
    async write(previous, ids) {
      if (storage.getItem(deviceKey) !== previous.revision) throw Error('conflict');
      const raw = JSON.stringify(ids);
      decodeIds(raw);
      storage.setItem(deviceKey, raw);
      return { ids, revision: raw };
    },
  };
}

// Only module IDs enter this existing authenticated, versioned slot. The family
// document, personal notes and browser preferences never travel through it.
export const ownerPreferences: Preferences = {
  async read() {
    const row = await getProgress(slot);
    return row ? { ids: decodeIds(row.data.pins ?? ''), revision: row.version }
      : { ids: ownerDefaults, revision: 0 };
  },
  async write(previous, ids) {
    const pins = JSON.stringify(ids);
    decodeIds(pins);
    if ((await this.read()).revision !== previous.revision) throw Error('conflict');
    const row = await putProgress(slot, { pins }, new Date().toISOString());
    return { ids: decodeIds(row.data.pins ?? ''), revision: row.version };
  },
};
