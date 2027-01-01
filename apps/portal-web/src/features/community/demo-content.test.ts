import { describe, expect, it } from 'vitest';
import { demoStories } from './demo-stories';
import { demoQuestions } from './demo-questions';
import { personas, personaById } from './personas';
import { storyById } from './content';
import { officialStories } from './official';
import { publicQuestions, publicStories } from './content';
import { searchCommunity } from './search';
import { decodeDemoState, demoStorageKey, emptyDemoState, toggleList, withReaction } from '@/features/demo/store';
import { demoAllowed } from '@/features/demo/config';
import { spaceModules } from '@/features/space/catalog';

describe('社区彩排内容模型', () => {
  it('达到完整内容样本量，四位人物各有不同背景和六篇分享三个问题', () => {
    expect(demoStories.length).toBe(24);
    expect(demoQuestions.length).toBe(12);
    expect(demoQuestions.flatMap(question => question.answers).length).toBe(24);
    expect([...demoStories.flatMap(story => story.comments), ...demoQuestions.flatMap(question => question.comments ?? [])].length).toBe(20);
    expect(demoStories.flatMap(story => story.updates ?? []).length).toBe(8);
    for (const persona of personas) {
      expect(demoStories.filter(story => story.authorId === persona.id)).toHaveLength(6);
      expect(demoQuestions.filter(question => question.authorId === persona.id)).toHaveLength(3);
      expect(persona.bio.length).toBeGreaterThan(20);
      expect(persona.moduleIds.length).toBeGreaterThan(0);
    }
    expect(personas.find(persona => persona.id === 'xu-laozhou')?.moduleIds).toEqual(['xuzhou-half']);
  });

  it('分享、问题、回答、追问和后续拥有唯一 ID，关联有效但不混用模型', () => {
    const storyIds = new Set(demoStories.map(story => story.id));
    const questionIds = new Set(demoQuestions.map(question => question.id));
    expect(storyIds.size).toBe(demoStories.length);
    expect(questionIds.size).toBe(demoQuestions.length);
    const answers = demoQuestions.flatMap(question => question.answers);
    expect(new Set(answers.map(answer => answer.id)).size).toBe(answers.length);
    const comments = [...demoStories.flatMap(story => story.comments), ...demoQuestions.flatMap(question => question.comments ?? [])];
    expect(new Set(comments.map(comment => comment.id)).size).toBe(comments.length);
    const updates = demoStories.flatMap(story => story.updates ?? []);
    expect(new Set(updates.map(update => update.id)).size).toBe(updates.length);
    for (const story of demoStories) {
      expect(personaById(story.authorId)).toBeDefined();
      expect(story.body.length).toBeGreaterThanOrEqual(3);
      for (const questionId of story.relatedQuestionIds ?? []) expect(questionIds.has(questionId)).toBe(true);
    }
    for (const question of demoQuestions) {
      expect(personaById(question.authorId)).toBeDefined();
      if (question.relatedStoryId) expect(storyIds.has(question.relatedStoryId)).toBe(true);
      if (question.status === 'waiting') expect(question.answers).toHaveLength(0);
      else expect(question.answers.length).toBeGreaterThan(0);
      if (question.status === 'resolved') {
        expect(question.resolution?.outcome).toBeTruthy();
        expect(question.answers.some(answer => answer.id === question.resolution?.answerId && answer.accepted)).toBe(true);
      }
      for (const answer of question.answers) expect(personaById(answer.authorId)).toBeDefined();
    }
    expect(demoQuestions.some(question => question.answers.length === 0)).toBe(true);
    expect(publicQuestions(false)).toHaveLength(0);
    expect(publicStories(false).map(story => story.id)).toEqual(officialStories.map(story => story.id));
  });

  it('生产配置无法开启虚拟内容，旧别名只定位官方原文', () => {
    expect(demoAllowed('true', 'development')).toBe(true);
    expect(demoAllowed('true', 'staging')).toBe(true);
    expect(demoAllowed('true', 'production')).toBe(false);
    expect(demoAllowed('false', 'development')).toBe(false);
    expect(demoAllowed(undefined, 'development')).toBe(false);
    expect(storyById('story-xuzhou-half-recovery', false)).toBeUndefined();
    expect(storyById('model-y', false)?.official).toBe(true);
    expect(storyById('new-home', false)?.official).toBe(true);
    expect(searchCommunity('徐马', false).every(result => result.type !== '分享' && result.type !== '问答' && result.type !== '用户')).toBe(true);
  });

  it('统一搜索覆盖主题、分享、回答、模块和公开人物昵称', () => {
    expect(searchCommunity('徐马', true).some(result => result.id === 'xuzhou-half')).toBe(true);
    expect(searchCommunity('徐马', true).some(result => result.id === 'sport' && result.type === '主题')).toBe(true);
    for (const type of ['主题', '分享', '问答', '工具']) expect(searchCommunity('待产包', true).some(result => result.type === type)).toBe(true);
    expect(searchCommunity('晚高峰', true).some(result => result.id === 'question-ev-no-parking')).toBe(true);
    expect(searchCommunity('林小北', true).some(result => result.type === '用户' && result.id === 'hz-linxiaobei')).toBe(true);
    expect(searchCommunity('林小北', true).some(result => result.type === '分享')).toBe(true);
    expect(searchCommunity('不存在的无结果关键词', true)).toEqual([]);
  });
});

describe('隔离的浏览器演示状态', () => {
  it('默认访客只读，人物切换不会复制关注、收藏、表态、回答选择或模块', () => {
    const state = emptyDemoState();
    expect(state.version).toBe(2);
    expect(state.activePersonaId).toBe('visitor');
    expect(demoStorageKey).toBe('onenova.community.demo.v2');
    const a = state.actors['xu-laozhou'];
    const b = state.actors['sh-xiaohe'];
    expect(a.modules).toEqual(['xuzhou-half']);
    a.following = toggleList(a.following, 'person:sh-xiaohe');
    a.bookmarks = toggleList(a.bookmarks, 'story:story-hospital-six-days');
    a.helpfulAnswers = toggleList(a.helpfulAnswers, 'answer-night-ay');
    const next = withReaction(a, 'story:story-first-3k', 'like');
    expect(next.reactions['story:story-first-3k']).toBe('like');
    expect(withReaction(next, 'story:story-first-3k', 'dislike').reactions['story:story-first-3k']).toBe('dislike');
    expect(withReaction(next, 'story:story-first-3k', 'like').reactions['story:story-first-3k']).toBeUndefined();
    expect(b.following).toEqual([]);
    expect(b.bookmarks).toEqual([]);
    expect(b.helpfulAnswers).toEqual([]);
    expect(b.modules).toEqual(personas.find(persona => persona.id === 'sh-xiaohe')?.moduleIds);
    expect(decodeDemoState(JSON.stringify(state))).toEqual(state);
  });

  it('本机创建内容和跨人物互动可以版本化恢复', () => {
    const state = emptyDemoState();
    state.activePersonaId = 'su-ayuan';
    state.createdStories.push({ ...demoStories[0]!, id: 'local-story-test', authorId: 'su-ayuan', likeCount: 0, comments: [], updates: [] });
    state.answers['question-night-care'] = [{ id: 'local-answer-test', authorId: 'su-ayuan', body: ['一条只存在本机的回答'], publishedAt: '2026-12-31', helpfulCount: 0 }];
    state.storyUpdates['local-story-test'] = [{ id: 'local-update-test', body: '一周后的结果', publishedAt: '2026-12-31' }];
    state.resolutions['question-night-care'] = { answerId: 'local-answer-test', outcome: '已按本机彩排流程解决', resolvedAt: '2026-12-31' };
    expect(decodeDemoState(JSON.stringify(state))).toEqual(state);
  });

  it('拒绝损坏、私有模块或越界数据，不把读取失败静默变成空数据', () => {
    expect(() => decodeDemoState('{bad')).toThrow();
    expect(() => decodeDemoState('null')).toThrow();
    const state = emptyDemoState();
    state.actors['xu-laozhou'].bookmarks = ['../private'];
    expect(() => decodeDemoState(JSON.stringify(state))).toThrow();
    const privateModule = spaceModules.find(module => module.access !== 'public');
    if (privateModule) {
      const invalid = emptyDemoState();
      invalid.actors['xu-laozhou'].modules = [privateModule.id];
      expect(() => decodeDemoState(JSON.stringify(invalid))).toThrow();
    }
    const wrongVersion = { ...emptyDemoState(), version: 1 };
    expect(() => decodeDemoState(JSON.stringify(wrongVersion))).toThrow();
  });
});
