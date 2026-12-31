import { isCommunityDemoEnabled } from '@/features/demo/config';
import { demoQuestions } from './demo-questions';
import { demoStories } from './demo-stories';
import { officialStories } from './official';
import { personaById } from './personas';
import type { Question, Story } from './types';

export function publicStories(includeDemo = isCommunityDemoEnabled): readonly Story[] {
  return includeDemo ? [...demoStories, ...officialStories] : officialStories;
}

export function publicQuestions(includeDemo = isCommunityDemoEnabled): readonly Question[] {
  return includeDemo ? demoQuestions : [];
}

export function storyById(id: string, includeDemo = isCommunityDemoEnabled) {
  return publicStories(includeDemo).find(story => story.id === id || story.aliases?.includes(id));
}

export function questionById(id: string, includeDemo = isCommunityDemoEnabled) {
  return publicQuestions(includeDemo).find(question => question.id === id);
}

export function authorOf(authorId: string) {
  if (authorId === 'owner') return { id: 'owner', nickname: '站长', initials: '一', bio: 'OneNova Lab 的真实项目与生活记录。', tone: 'paper', official: true };
  const persona = personaById(authorId);
  return persona ? { ...persona, official: false } : { id: 'visitor', nickname: '普通访客', initials: '访', bio: '只读查看公开演示效果。', tone: 'paper', official: false };
}

export const storyKindNames = {
  experience: '经历',
  solution: '解决办法',
  'use-later': '用后反馈',
} as const;
