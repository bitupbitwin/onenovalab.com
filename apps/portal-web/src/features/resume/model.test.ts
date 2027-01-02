import { describe, expect, it } from 'vitest';
import { filterCertificates, resumeSchema, thumbnail } from './model';

describe('resume archive', () => {
  const records = [
    { title: 'Demo', detail: 'Year 1', category: 'A', images: ['proof-1', 'proof-2'] },
    { title: 'Other', detail: 'Year 2', category: 'B', images: ['proof-3'] },
  ];
  it('combines search and category without counting supporting pages twice', () => {
    expect(filterCertificates(records, '', ' year demo ')).toEqual([records[0]]);
    expect(filterCertificates(records, 'B', 'demo')).toEqual([]);
    expect(thumbnail('proof-1')).toBe('mini-1');
  });
  it('rejects external URLs and missing images', () => {
    const schema = resumeSchema.shape.certificates;
    expect(schema.safeParse(records).success).toBe(true);
    for (const images of [[], ['../path'], ['https://example.invalid/']]) {
      expect(schema.safeParse([{ ...records[0], images }]).success).toBe(false);
    }
  });
});
