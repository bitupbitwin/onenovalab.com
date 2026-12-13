import { describe, expect, it } from 'vitest';
import { decode, encode, localDay, merge, save, type Note } from './notes';

const entry: Note = { id: 'a', day: '2026-12-13', category: '用车', body: '里程记录' };

describe('本机生活手记', () => {
  it('使用本地日历，支持换行和中文备份', () => {
    expect(localDay(new Date(2026, 0, 1, 0, 1))).toBe('2026-01-01');
    const rows = [{ ...entry, body: '一\n二' }];
    expect(decode(encode(rows))).toEqual(rows);
  });
  it('拒绝非手记文件、重复 ID、空白内容、超长及无效日期', () => {
    for (const raw of ['{}', '[]', encode([entry, entry]), encode([{ ...entry, day: '2026-02-29' }]),
      encode([{ ...entry, body: ' ' }]), encode([{ ...entry, body: 'x'.repeat(3001) }])]) {
      expect(() => decode(raw)).toThrow();
    }
  });
  it('合并不覆盖现有内容，重复导入幂等', () => {
    const backup = [{ ...entry, body: '旧版' }, { ...entry, id: 'b' }];
    const result = merge([entry], backup);
    expect(result).toEqual([entry, backup[1]]);
    expect(merge(result, backup)).toEqual(result);
  });
  it('其他标签写入或存储空间不足时拒绝静默覆盖', () => {
    const storage = { getItem: () => encode([entry]), setItem: () => { throw Error('full'); } } as unknown as Storage;
    expect(() => save([], [], storage)).toThrow('conflict');
    expect(() => save([], [entry], storage)).toThrow('full');
  });
});
