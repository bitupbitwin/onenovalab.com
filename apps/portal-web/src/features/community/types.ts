import type { TopicId } from '@/features/space/catalog';

export type StoryKind = 'experience' | 'solution' | 'use-later';

export type DemoComment = {
  id: string;
  authorId: string;
  body: string;
  publishedAt: string;
  kind?: 'comment' | 'followup';
};

export type StoryUpdate = {
  id: string;
  body: string;
  publishedAt: string;
};

/** A narrative record. It is never used as a question or an answer. */
export type Story = {
  id: string;
  aliases?: readonly string[];
  kind: StoryKind;
  title: string;
  summary: string;
  body: readonly string[];
  topic: TopicId;
  stage: string;
  moduleId?: string;
  authorId: string;
  publishedAt: string;
  likeCount: number;
  comments: readonly DemoComment[];
  updates?: readonly StoryUpdate[];
  relatedQuestionIds?: readonly string[];
  official?: boolean;
  sourceHref?: string;
};

export type Answer = {
  id: string;
  authorId: string;
  body: readonly string[];
  publishedAt: string;
  helpfulCount: number;
  accepted?: boolean;
};

export type QuestionResolution = {
  answerId?: string;
  outcome: string;
  resolvedAt: string;
};

/** A question owns answers and follow-ups. Stories only reference stable IDs. */
export type Question = {
  id: string;
  title: string;
  details: readonly string[];
  topic: TopicId;
  stage: string;
  moduleId?: string;
  authorId: string;
  askedAt: string;
  status: 'waiting' | 'answered' | 'resolved';
  tags: readonly string[];
  answers: readonly Answer[];
  comments?: readonly DemoComment[];
  resolution?: QuestionResolution;
  relatedStoryId?: string;
};
