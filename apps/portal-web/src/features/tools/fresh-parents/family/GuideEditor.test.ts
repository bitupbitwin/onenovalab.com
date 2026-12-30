import { expect, it } from 'vitest';
import { handbookSchema, type Handbook } from './data';
import { updateGuide } from './GuideEditor';

const guide: Handbook = {
  emergency: { title: '提醒', meta: '', rows: [] },
  pages: [{ label: '目录', title: '章节', intro: '', sections: [] }],
};
function fields(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

it('增删改清单条目，保留编辑前的勾选，删除章节只清除关联进度', () => {
  const section = { kind: '小节', page: 0, section: 0 } as const;
  const row = { ...section, kind: '条目', row: 0 } as const;
  const added = updateGuide(guide, {}, section, fields({ title: '待办', checklist: 'on' }));
  const { next } = updateGuide(added.next, {}, row, fields({ title: '标题', body: '正文' }));
  const key = next.pages[0]!.sections[0]!.rows[0]![2];
  expect(key).toBeTruthy();
  const checks = { other: true, ['guide:' + key]: true };
  const edited = updateGuide(next, checks, row, fields({ title: '修改', body: '第一行\n第二行' }));
  expect(edited.checks).toEqual(checks);
  expect(edited.next.pages[0]!.sections[0]!.rows[0]).toEqual(['修改', '第一行\n第二行', key]);
  expect(handbookSchema.parse(edited.next)).toEqual(edited.next);
  const removed = updateGuide(edited.next, checks, { kind: '章节', page: 0 }, null);
  expect(handbookSchema.parse(removed.next).pages).toEqual([]);
  expect(removed.checks).toEqual({ other: true });
  expect(guide.pages[0]!.sections).toEqual([]);
});

it('就医提醒可独立维护，拒绝空白正文及重复勾选键', () => {
  const reminder = { kind: '就医提醒', row: 0 } as const;
  const added = updateGuide(guide, {}, reminder, fields({ title: '提醒', body: '核对' }));
  expect(added.next.emergency.rows).toEqual([['提醒', '核对']]);
  expect(updateGuide(added.next, {}, reminder, null).next).toEqual(guide);
  added.next.emergency.rows[0]![1] = ' ';
  expect(handbookSchema.safeParse(added.next).success).toBe(false);
  const duplicate = structuredClone(guide);
  duplicate.pages[0]!.sections.push({
    title: '事项', meta: '', checklist: true, rows: [['一', '内容', 'x'], ['二', '内容', 'x']],
  });
  expect(handbookSchema.safeParse(duplicate).success).toBe(false);
});
