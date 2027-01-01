import type { Answer, DemoComment, Question, Story, StoryUpdate } from '@/features/community/types';
import { personas } from '@/features/community/rehearsal';
import { spaceModules, topicById } from '@/features/space/catalog';

export type PersonaId = (typeof personas)[number]['id'];
export type DemoIdentity = PersonaId | 'visitor';
export const demoStorageKey = 'onenova.community.demo.v2';
export type Reaction = 'like' | 'dislike';
export type ActorState = {
  following: string[];
  bookmarks: string[];
  reactions: Record<string, Reaction>;
  helpfulAnswers: string[];
  modules: string[];
};
export type DemoState = {
  version: 2;
  activePersonaId: DemoIdentity;
  actors: Record<PersonaId, ActorState>;
  createdStories: Story[];
  createdQuestions: Question[];
  storyUpdates: Record<string, StoryUpdate[]>;
  comments: Record<string, DemoComment[]>;
  answers: Record<string, Answer[]>;
  resolutions: Record<string, { answerId?: string; outcome: string; resolvedAt: string }>;
};

const idPattern = /^[a-z0-9:-]{1,140}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const personaId = (value: unknown) => typeof value === 'string' && personas.some(persona => persona.id === value);
const publicModule = (value: string) => spaceModules.some(module => module.id === value && module.access === 'public');
export const emptyActor = (modules: readonly string[] = []): ActorState => ({
  following: [], bookmarks: [], reactions: {}, helpfulAnswers: [], modules: [...modules],
});
export function emptyDemoState(): DemoState {
  return {
    version: 2, activePersonaId: 'visitor',
    actors: Object.fromEntries(personas.map(persona => [persona.id, emptyActor(persona.moduleIds)])) as Record<PersonaId, ActorState>,
    createdStories: [], createdQuestions: [], storyUpdates: {}, comments: {}, answers: {}, resolutions: {},
  };
}

function boundedText(value: unknown, max: number, allowEmpty = false): value is string {
  return typeof value === 'string' && value.length <= max && (allowEmpty || !!value.trim());
}
function stringArray(value: unknown, max = 500, pattern = idPattern): string[] {
  if (!Array.isArray(value) || value.length > max || new Set(value).size !== value.length ||
      !value.every(item => typeof item === 'string' && pattern.test(item))) throw Error('invalid');
  return value;
}
function comment(value: unknown): DemoComment {
  if (!value || typeof value !== 'object') throw Error('invalid');
  const row = value as DemoComment;
  if (!idPattern.test(row.id) || !personaId(row.authorId) || !boundedText(row.body, 1000) ||
      !datePattern.test(row.publishedAt) || (row.kind !== undefined && row.kind !== 'comment' && row.kind !== 'followup')) throw Error('invalid');
  return row;
}
function update(value: unknown): StoryUpdate {
  if (!value || typeof value !== 'object') throw Error('invalid');
  const row = value as StoryUpdate;
  if (!idPattern.test(row.id) || !boundedText(row.body, 3000) || !datePattern.test(row.publishedAt)) throw Error('invalid');
  return row;
}
function answer(value: unknown): Answer {
  if (!value || typeof value !== 'object') throw Error('invalid');
  const row = value as Answer;
  if (!idPattern.test(row.id) || !personaId(row.authorId) || !Array.isArray(row.body) || !row.body.length || row.body.length > 20 ||
      !row.body.every(part => boundedText(part, 3000)) || !datePattern.test(row.publishedAt) ||
      !Number.isInteger(row.helpfulCount) || row.helpfulCount < 0 || row.helpfulCount > 100000) throw Error('invalid');
  return row;
}
function story(value: unknown): Story {
  if (!value || typeof value !== 'object') throw Error('invalid');
  const row = value as Story;
  if (!idPattern.test(row.id) || !personaId(row.authorId) || !topicById(row.topic) ||
      !['experience', 'solution', 'use-later'].includes(row.kind) || !boundedText(row.title, 160) ||
      !boundedText(row.summary, 500) || !boundedText(row.stage, 80) || !Array.isArray(row.body) ||
      !row.body.length || row.body.length > 30 || !row.body.every(part => boundedText(part, 3000)) ||
      !datePattern.test(row.publishedAt) || !Number.isInteger(row.likeCount) || row.likeCount !== 0 ||
      (row.moduleId !== undefined && !publicModule(row.moduleId)) || !Array.isArray(row.comments) || row.comments.length) throw Error('invalid');
  return row;
}
function question(value: unknown): Question {
  if (!value || typeof value !== 'object') throw Error('invalid');
  const row = value as Question;
  if (!idPattern.test(row.id) || !personaId(row.authorId) || !topicById(row.topic) || !boundedText(row.title, 180) ||
      !boundedText(row.stage, 80) || !Array.isArray(row.details) || !row.details.length || row.details.length > 20 ||
      !row.details.every(part => boundedText(part, 3000)) || !datePattern.test(row.askedAt) || row.status !== 'waiting' ||
      !Array.isArray(row.tags) || row.tags.length > 12 || !row.tags.every(tag => boundedText(tag, 40)) ||
      !Array.isArray(row.answers) || row.answers.length || (row.moduleId !== undefined && !publicModule(row.moduleId))) throw Error('invalid');
  return row;
}
function actorFrom(value: unknown): ActorState {
  if (!value || typeof value !== 'object') throw Error('invalid');
  const actor = value as ActorState;
  if (!actor.reactions || typeof actor.reactions !== 'object') throw Error('invalid');
  const reactions = Object.fromEntries(Object.entries(actor.reactions).map(([key, reaction]) => {
    if (!idPattern.test(key) || (reaction !== 'like' && reaction !== 'dislike')) throw Error('invalid');
    return [key, reaction];
  }));
  const modules = stringArray(actor.modules, 100);
  if (!modules.every(publicModule)) throw Error('invalid');
  return {
    following: stringArray(actor.following), bookmarks: stringArray(actor.bookmarks), reactions,
    helpfulAnswers: stringArray(actor.helpfulAnswers), modules,
  };
}
function recordOf<T>(value: unknown, decode: (row: unknown) => T): Record<string, T[]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('invalid');
  return Object.fromEntries(Object.entries(value).map(([key, rows]) => {
    if (!idPattern.test(key) || !Array.isArray(rows) || rows.length > 200) throw Error('invalid');
    return [key, rows.map(decode)];
  }));
}

export function decodeDemoState(raw: string): DemoState {
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object') throw Error('invalid');
  const state = value as DemoState;
  if (state.version !== 2 || (state.activePersonaId !== 'visitor' && !personaId(state.activePersonaId)) ||
      !state.actors || typeof state.actors !== 'object' || !Array.isArray(state.createdStories) ||
      state.createdStories.length > 200 || !Array.isArray(state.createdQuestions) || state.createdQuestions.length > 200 ||
      !state.resolutions || typeof state.resolutions !== 'object') throw Error('invalid');
  const resolutions = Object.fromEntries(Object.entries(state.resolutions).map(([key, row]) => {
    if (!idPattern.test(key) || !row || typeof row !== 'object' || !boundedText(row.outcome, 3000) ||
        !datePattern.test(row.resolvedAt) || (row.answerId !== undefined && !idPattern.test(row.answerId))) throw Error('invalid');
    return [key, row];
  }));
  return {
    version: 2, activePersonaId: state.activePersonaId,
    actors: Object.fromEntries(personas.map(persona => [persona.id, actorFrom(state.actors[persona.id])])) as Record<PersonaId, ActorState>,
    createdStories: state.createdStories.map(story), createdQuestions: state.createdQuestions.map(question),
    storyUpdates: recordOf(state.storyUpdates, update), comments: recordOf(state.comments, comment),
    answers: recordOf(state.answers, answer), resolutions,
  };
}

export function toggleList(items: readonly string[], id: string) {
  return items.includes(id) ? items.filter(item => item !== id) : [...items, id];
}
export function withReaction(actor: ActorState, key: string, reaction: Reaction): ActorState {
  const reactions = { ...actor.reactions };
  if (reactions[key] === reaction) delete reactions[key];
  else reactions[key] = reaction;
  return { ...actor, reactions };
}
