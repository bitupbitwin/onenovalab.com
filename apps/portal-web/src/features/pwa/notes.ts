export const noteKey = 'onenova-private-notes-v1';
export const categories = ['日常', '新房', '用车', '育儿', '问题', '经验'] as const;
export type Note = {
  id: string;
  day: string;
  category: typeof categories[number];
  body: string;
};

export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function encode(notes: Note[]) {
  return JSON.stringify({ format: noteKey, notes });
}

export function decode(raw: string): Note[] {
  const data = JSON.parse(raw);
  if (data?.format !== noteKey || !Array.isArray(data.notes)) throw Error('format');
  const ids = new Set<string>();
  return data.notes.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw Error('invalid');
    const { id, day, category, body } = item as Note;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(id) || ids.has(id)
      || typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)
      || new Date(day).toISOString().slice(0, 10) !== day || !categories.includes(category)
      || typeof body !== 'string' || !body.trim() || body.length > 3000) throw Error('invalid');
    ids.add(id);
    return { id, day, category, body };
  });
}

// Restore is additive. The device's current edit always wins over an older backup.
export function merge(local: Note[], restored: Note[]) {
  const ids = new Set(local.map(n => n.id));
  return [...local, ...restored.filter(n => !ids.has(n.id))];
}

export function save(notes: Note[], previous: Note[], storage: Storage) {
  const current = storage.getItem(noteKey);
  if (current !== null ? current !== encode(previous) : previous.length > 0) throw Error('conflict');
  const raw = encode(notes);
  decode(raw);
  storage.setItem(noteKey, raw);
}
