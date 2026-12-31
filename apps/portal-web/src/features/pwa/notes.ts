import { topicById, type TopicId } from '@/features/space/catalog';

export const noteKey = 'onenova-private-notes-v1';
export const categories = ['日常', '新房', '用车', '育儿', '问题', '经验'] as const;
export type Note = {
  id: string;
  day: string;
  category: typeof categories[number];
  body: string;
  topic?: TopicId;
  module?: string;
};

export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function encode(notes: Note[]) {
  // Canonical order keeps backups and optimistic concurrency independent of form key order.
  const ordered = notes.map(({ id, day, category, body, topic, module }) =>
    ({ id, day, category, body, topic, module }));
  return JSON.stringify({ format: noteKey, notes: ordered });
}

export function decode(raw: string): Note[] {
  const data = JSON.parse(raw);
  if (data?.format !== noteKey || !Array.isArray(data.notes)) throw Error('format');
  const ids = new Set<string>();
  return data.notes.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw Error('invalid');
    const { id, day, category, body, topic, module } = item as Note;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(id) || ids.has(id)
      || typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)
      || new Date(day).toISOString().slice(0, 10) !== day || !categories.includes(category)
      || typeof body !== 'string' || !body.trim() || body.length > 3000) throw Error('invalid');
    ids.add(id);
    if (topic !== undefined && !topicById(topic)) throw Error('invalid topic');
    if (module !== undefined && (typeof module !== 'string' || !/^[a-z0-9-]{1,100}$/.test(module))) throw Error('invalid module');
    return { id, day, category, body, topic, module };
  });
}

// Restore is additive. The device's current edit always wins over an older backup.
export function merge(local: Note[], restored: Note[]) {
  const ids = new Set(local.map(n => n.id));
  return [...local, ...restored.filter(n => !ids.has(n.id))];
}

export function save(notes: Note[], previous: Note[], storage: Storage) {
  const current = storage.getItem(noteKey);
  if (current !== null ? encode(decode(current)) !== encode(previous) : previous.length > 0) throw Error('conflict');
  const raw = encode(notes);
  decode(raw);
  storage.setItem(noteKey, raw);
}

const legacyTopics: Partial<Record<Note['category'], TopicId>> = {
  日常: 'life', 新房: 'home', 用车: 'car', 育儿: 'family',
};

export function noteTopic(item: Note) {
  return item.topic ?? legacyTopics[item.category];
}
