'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { personas } from '@/features/community/rehearsal';
import { publicQuestions, publicStories } from '@/features/community/content';
import type { Answer, DemoComment, Question, Story, StoryKind, StoryUpdate } from '@/features/community/types';
import { spaceModules, topicById, type TopicId } from '@/features/space/catalog';
import { isCommunityDemoEnabled } from './config';
import { decodeDemoState, demoStorageKey, emptyActor, emptyDemoState, toggleList, withReaction,
  type ActorState, type DemoIdentity, type DemoState, type Reaction } from './store';

type StoryInput = { title: string; summary: string; body: string; topic: TopicId; kind: StoryKind; moduleId?: string };
type QuestionInput = { title: string; details: string; topic: TopicId; tags: string[]; moduleId?: string };
type DemoContextValue = {
  enabled: boolean;
  ready: boolean;
  error: string;
  state: DemoState;
  actor: ActorState;
  activePersona: (typeof personas)[number] | undefined;
  canInteract: boolean;
  allStories: readonly Story[];
  allQuestions: readonly Question[];
  switchPersona(id: string): void;
  toggleFollow(id: string): void;
  toggleBookmark(key: string): void;
  react(key: string, reaction: Reaction): void;
  addComment(targetId: string, body: string, kind?: 'comment' | 'followup'): boolean;
  addAnswer(questionId: string, body: string): boolean;
  addStory(input: StoryInput): string | undefined;
  addQuestion(input: QuestionInput): string | undefined;
  addStoryUpdate(storyId: string, body: string): boolean;
  markHelpful(questionId: string, answerId: string): void;
  resolveQuestion(questionId: string, answerId: string | undefined, outcome: string): boolean;
  toggleModule(moduleId: string): void;
  deleteStory(storyId: string): boolean;
  deleteQuestion(questionId: string): boolean;
  reset(): void;
};
const DemoContext = createContext<DemoContextValue | null>(null);
const localDay = () => new Date().toISOString().slice(0, 10);
const paragraphs = (value: string) => value.trim().split(/\n{2,}/).map(part => part.trim()).filter(Boolean);
const publicModule = (id: string) => spaceModules.some(module => module.id === id && module.access === 'public');

export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(emptyDemoState);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!isCommunityDemoEnabled) return;
    try {
      const raw = localStorage.getItem(demoStorageKey);
      setState(raw === null ? emptyDemoState() : decodeDemoState(raw));
      setReady(true);
    } catch {
      setError('演示数据读取失败，已暂停写入。可刷新重试，或明确选择恢复初始演示数据。');
    }
    const sync = (event: StorageEvent) => {
      if (event.key !== demoStorageKey && event.key !== null) return;
      if (event.newValue === null) { setState(emptyDemoState()); setError(''); setReady(true); return; }
      try { setState(decodeDemoState(event.newValue)); setReady(true); setError(''); } catch { setError('其他页面的演示数据格式无法读取。'); }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const activePersona = personas.find(persona => persona.id === state.activePersonaId);
  const actor = activePersona ? state.actors[activePersona.id] : emptyActor();
  const canInteract = isCommunityDemoEnabled && ready && !error && !!activePersona;
  const allStories = useMemo(() => {
    if (!isCommunityDemoEnabled) return publicStories(false);
    const apply = (story: Story): Story => story.official ? story : {
      ...story,
      comments: [...story.comments, ...(state.comments[story.id] ?? [])],
      updates: [...(story.updates ?? []), ...(state.storyUpdates[story.id] ?? [])],
    };
    return [...state.createdStories.map(apply), ...publicStories(true).map(apply)];
  }, [state]);
  const allQuestions = useMemo(() => {
    if (!isCommunityDemoEnabled) return [];
    const apply = (question: Question): Question => {
      const resolution = state.resolutions[question.id] ?? question.resolution;
      const answers = [...question.answers, ...(state.answers[question.id] ?? [])].map(item => ({
        ...item, accepted: resolution?.answerId === item.id || (!resolution && item.accepted),
      }));
      return {
        ...question, answers, resolution,
        comments: [...(question.comments ?? []), ...(state.comments[question.id] ?? [])],
        status: resolution ? 'resolved' : answers.length ? 'answered' : 'waiting',
      };
    };
    return [...state.createdQuestions.map(apply), ...publicQuestions(true).map(apply)];
  }, [state]);

  function commit(next: DemoState) {
    if (!isCommunityDemoEnabled || !ready || error) return false;
    try {
      const checked = decodeDemoState(JSON.stringify(next));
      localStorage.setItem(demoStorageKey, JSON.stringify(checked));
      setState(checked);
      return true;
    } catch { setError('演示数据未能保存，请检查内容、浏览器存储权限和剩余空间。'); return false; }
  }
  function updateActor(update: (current: ActorState) => ActorState) {
    if (!activePersona) return;
    commit({ ...state, actors: { ...state.actors, [activePersona.id]: update(actor) } });
  }
  function canLink(id: string | undefined) {
    return id === undefined || (actor.modules.includes(id) && publicModule(id));
  }
  function owns(authorId: string) { return !!activePersona && activePersona.id === authorId; }

  const value: DemoContextValue = {
    enabled: isCommunityDemoEnabled, ready, error, state, actor, activePersona, canInteract, allStories, allQuestions,
    switchPersona(id) {
      if (id === 'visitor' || personas.some(persona => persona.id === id)) commit({ ...state, activePersonaId: id as DemoIdentity });
    },
    toggleFollow(id) { if (canInteract) updateActor(current => ({ ...current, following: toggleList(current.following, id) })); },
    toggleBookmark(key) { if (canInteract) updateActor(current => ({ ...current, bookmarks: toggleList(current.bookmarks, key) })); },
    react(key, reaction) { if (canInteract) updateActor(current => withReaction(current, key, reaction)); },
    addComment(targetId, body, kind = 'comment') {
      const text = body.trim();
      if (!canInteract || !text || text.length > 1000) return false;
      const row: DemoComment = { id: 'local-comment-' + crypto.randomUUID(), authorId: activePersona!.id, body: text, publishedAt: localDay(), kind };
      return commit({ ...state, comments: { ...state.comments, [targetId]: [...(state.comments[targetId] ?? []), row] } });
    },
    addAnswer(questionId, body) {
      const text = body.trim();
      if (!canInteract || !text || text.length > 3000 || !allQuestions.some(question => question.id === questionId)) return false;
      const row: Answer = { id: 'local-answer-' + crypto.randomUUID(), authorId: activePersona!.id, body: [text], publishedAt: localDay(), helpfulCount: 0 };
      return commit({ ...state, answers: { ...state.answers, [questionId]: [...(state.answers[questionId] ?? []), row] } });
    },
    addStory(input) {
      const body = paragraphs(input.body);
      if (!canInteract || !input.title.trim() || input.title.length > 160 || !body.length || body.some(part => part.length > 3000) ||
          !topicById(input.topic) || !canLink(input.moduleId)) return undefined;
      const id = 'local-story-' + crypto.randomUUID();
      const row: Story = {
        id, title: input.title.trim(), summary: input.summary.trim() || body[0]!.slice(0, 140), body,
        topic: input.topic, kind: input.kind, stage: activePersona!.stage, moduleId: input.moduleId,
        authorId: activePersona!.id, publishedAt: localDay(), likeCount: 0, comments: [], updates: [],
      };
      return commit({ ...state, createdStories: [row, ...state.createdStories] }) ? id : undefined;
    },
    addQuestion(input) {
      const details = paragraphs(input.details);
      if (!canInteract || !input.title.trim() || input.title.length > 180 || !details.length || !topicById(input.topic) ||
          !canLink(input.moduleId)) return undefined;
      const id = 'local-question-' + crypto.randomUUID();
      const row: Question = {
        id, title: input.title.trim(), details, topic: input.topic, stage: activePersona!.stage,
        moduleId: input.moduleId, authorId: activePersona!.id, askedAt: localDay(), status: 'waiting',
        tags: input.tags.map(tag => tag.trim()).filter(Boolean).slice(0, 8), answers: [], comments: [],
      };
      return commit({ ...state, createdQuestions: [row, ...state.createdQuestions] }) ? id : undefined;
    },
    addStoryUpdate(storyId, body) {
      const story = allStories.find(item => item.id === storyId);
      const text = body.trim();
      if (!canInteract || !story || story.official || !owns(story.authorId) || !text || text.length > 3000) return false;
      const row: StoryUpdate = { id: 'local-update-' + crypto.randomUUID(), body: text, publishedAt: localDay() };
      return commit({ ...state, storyUpdates: { ...state.storyUpdates, [storyId]: [...(state.storyUpdates[storyId] ?? []), row] } });
    },
    markHelpful(questionId, answerId) {
      const question = allQuestions.find(item => item.id === questionId);
      if (!canInteract || !question || !owns(question.authorId) || !question.answers.some(answer => answer.id === answerId)) return;
      updateActor(current => ({ ...current, helpfulAnswers: toggleList(current.helpfulAnswers, answerId) }));
    },
    resolveQuestion(questionId, answerId, outcome) {
      const question = allQuestions.find(item => item.id === questionId);
      const text = outcome.trim();
      if (!canInteract || !question || !owns(question.authorId) || !text || text.length > 3000 ||
          (answerId && !question.answers.some(answer => answer.id === answerId))) return false;
      return commit({ ...state, resolutions: { ...state.resolutions, [questionId]: { answerId, outcome: text, resolvedAt: localDay() } } });
    },
    toggleModule(moduleId) {
      if (!canInteract || !publicModule(moduleId)) return;
      updateActor(current => ({ ...current, modules: toggleList(current.modules, moduleId) }));
    },
    deleteStory(storyId) {
      const story = state.createdStories.find(item => item.id === storyId);
      if (!canInteract || !story || !owns(story.authorId)) return false;
      const storyUpdates = { ...state.storyUpdates }; const comments = { ...state.comments };
      delete storyUpdates[storyId]; delete comments[storyId];
      return commit({ ...state, createdStories: state.createdStories.filter(item => item.id !== storyId), storyUpdates, comments,
        createdQuestions: state.createdQuestions.map(question => question.relatedStoryId === storyId ? { ...question, relatedStoryId: undefined } : question) });
    },
    deleteQuestion(questionId) {
      const question = state.createdQuestions.find(item => item.id === questionId);
      if (!canInteract || !question || !owns(question.authorId)) return false;
      const answers = { ...state.answers }; const comments = { ...state.comments }; const resolutions = { ...state.resolutions };
      delete answers[questionId]; delete comments[questionId]; delete resolutions[questionId];
      return commit({ ...state, createdQuestions: state.createdQuestions.filter(item => item.id !== questionId), answers, comments, resolutions });
    },
    reset() {
      const next = emptyDemoState();
      try {
        localStorage.setItem(demoStorageKey, JSON.stringify(next));
        setState(next); setError(''); setReady(true);
      } catch { setError('演示数据未能重置，请检查浏览器存储权限。'); }
    },
  };
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const value = useContext(DemoContext);
  if (!value) throw Error('DemoProvider is required');
  return value;
}
