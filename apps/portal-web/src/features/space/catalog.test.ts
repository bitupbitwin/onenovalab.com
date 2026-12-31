import { describe, expect, it } from 'vitest';
import { stories, filterStories, initialFilter } from '@/features/community/stories';
import { messages } from '@/messages/zh-CN';
import { decode, encode, noteTopic, save, type Note } from '@/features/pwa/notes';
import { arrivalStages, familyModules, matchModules, modulesFor, spaceModules, topicById, topics } from './catalog';
import { decodeIds, devicePreferences, move, visibleSelection } from './preferences';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  } as unknown as Storage;
}

describe('生活主题与个人模块', () => {
  it('主题和模块 ID 唯一，所有入口有归属，每个主题都能直接使用', () => {
    expect(new Set(topics.map(t => t.code)).size).toBe(topics.length);
    expect(new Set(spaceModules.map(m => m.id)).size).toBe(spaceModules.length);
    for (const t of topics) expect(matchModules('', t.code).length, t.code).toBeGreaterThan(0);
    for (const scene of messages.scenes) expect(topicById(scene.code)?.name).toBe(scene.name);
    for (const story of stories) expect(topicById(story.topic)).toBeDefined();
    for (const m of spaceModules) {
      expect(topicById(m.topic)).toBeDefined();
      for (const id of m.related ?? []) expect(topicById(id)).toBeDefined();
      expect(m.href).toMatch(/^\/(?!\/)/);
      expect(decodeIds(JSON.stringify([m.id]))).toEqual([m.id]);
    }
  });
  it('迎接宝宝与长期规划并列，待产、住院和出院入口各自直达', () => {
    expect(familyModules.slice(0, 2).map(m => m.id)).toEqual(['welcome', 'plan']);
    expect(arrivalStages.map(s => modulesFor(s.ids).map(m => m.title))).toEqual([
      ['待产包清单', '前期准备清单'], ['住院账本', '住院记录'], ['出院手册', '出院总结'],
    ]);
    expect(modulesFor(['bag', 'guide', 'expenses']).map(m => m.href)).toEqual([
      '/tools/fresh-parents#bag', '/tools/fresh-parents/family#guide', '/tools/fresh-parents/family#expenses',
    ]);
  });
  it('搜索映射到标准主题，访客看不到私有入口，篡改常用列表无效', () => {
    expect(matchModules('生娃')[0]?.id).toBe('welcome');
    expect(matchModules('徐州半程马拉松')[0]?.id).toBe('xuzhou-half');
    expect(matchModules('房贷', 'home').some(m => m.id === 'product-mortgage-planner')).toBe(true);
    expect(matchModules('待产包', 'car')).toHaveLength(0);
    expect(filterStories({ ...initialFilter, query: '育儿 待产' }, false).length).toBeGreaterThan(0);
    expect(matchModules('出院手册')).toEqual([]);
    expect(matchModules('出院手册', 'family', true).map(m => m.id)).toContain('guide');
    expect(visibleSelection(['expenses', 'plan', 'guide', 'missing', 'bag'], false).map(m => m.id)).toEqual(['bag']);
    expect(() => decodeIds('["../bad"]')).toThrow();
    expect(() => decodeIds('["bag","bag"]')).toThrow();
  });
  it('空空间可以只添加徐州半马，调序和移除不改手记，保留旧版备份', async () => {
    const storage = memory();
    const prefs = devicePreferences(storage);
    const empty = await prefs.read();
    const single = await prefs.write(empty, ['xuzhou-half']);
    expect((await prefs.read()).ids).toEqual(['xuzhou-half']);
    await expect(prefs.write(empty, [])).rejects.toThrow('conflict');
    const next = await prefs.write(single, move([...single.ids, 'bag'], 'bag', 'xuzhou-half'));
    expect(next.ids).toEqual(['bag', 'xuzhou-half']);
    const legacy: Note = { id: 'a', body: '一条旧手记', day: '2026-12-01', category: '育儿' };
    const item: Note = { ...legacy, id: 'b', topic: 'sport', module: 'xuzhou-half', body: '备赛' };
    save([legacy], [], storage);
    save([legacy, item], [legacy], storage);
    await prefs.write(next, []);
    expect(noteTopic(legacy)).toEqual('family');
    expect(decode(encode([legacy, item]))).toEqual([legacy, item]);
    expect(storage.getItem('onenova-private-notes-v1')).toBe(encode([legacy, item]));
  });
});
