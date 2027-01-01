import { allProducts, toolHrefOf } from '@/features/product/catalog';
import { spaceModules, topicTerms, topics } from '@/features/space/catalog';
import type { SpaceModule } from '@/features/space/catalog';
import { publicQuestions, publicStories } from './content';
import { isCommunityDemoEnabled } from '@/features/demo/config';
import { personas, personaById } from '@/features/community/rehearsal';
import type { Question, Story } from './types';

export type SearchResult = {
  id: string;
  type: '分享' | '问答' | '工具' | '主题' | '用户';
  title: string;
  summary: string;
  href: string;
  aliases?: readonly string[];
};

function moduleAliases(module: SpaceModule): readonly string[] {
  return module.aliases?.split(/\s+/).filter(Boolean) ?? [];
}

function moduleSearchTerms(moduleId?: string): readonly string[] {
  const moduleEntry = spaceModules.find(item => item.id === moduleId);
  return moduleEntry ? [moduleEntry.title, moduleEntry.detail, ...moduleAliases(moduleEntry)] : [];
}

export function communitySearchIndex(
  includeDemo = isCommunityDemoEnabled,
  stories: readonly Story[] = publicStories(includeDemo),
  questions: readonly Question[] = publicQuestions(includeDemo),
): readonly SearchResult[] {
  return [
    ...topics.map(topic => ({
      id: topic.code, type: '主题' as const, title: topic.name, summary: topic.subtitle,
      href: `/topics/${topic.code}`,
      aliases: [topicTerms(topic.code), ...spaceModules
        .filter(module => module.access === 'public' &&
          (module.topic === topic.code || module.related?.includes(topic.code)))
        .flatMap(module => [module.title, module.detail, ...moduleAliases(module)])],
    })),
    ...spaceModules.filter(module => module.access === 'public').map(module => ({
      id: module.id, type: '工具' as const, title: module.title, summary: module.detail,
      href: module.href, aliases: moduleAliases(module),
    })),
    ...stories.map(story => ({
      id: story.id, type: '分享' as const, title: story.title, summary: story.summary,
      href: story.official ? story.sourceHref! : `/community/${story.id}`,
      aliases: [personaById(story.authorId)?.nickname ?? '站长', ...story.body, ...moduleSearchTerms(story.moduleId),
        ...(story.updates ?? []).map(update => update.body), ...story.comments.map(comment => comment.body)],
    })),
    ...questions.map(question => ({
      id: question.id, type: '问答' as const, title: question.title, summary: question.details[0] ?? question.title,
      href: `/questions/${question.id}`,
      aliases: [...question.tags, ...question.details, ...moduleSearchTerms(question.moduleId), personaById(question.authorId)?.nickname ?? '',
        ...question.answers.flatMap(answer => [...answer.body, personaById(answer.authorId)?.nickname ?? '']),
        ...(question.comments ?? []).map(comment => comment.body), question.resolution?.outcome ?? ''],
    })),
    ...allProducts().filter(product => product.status === 'live').map(product => ({
      id: product.slug, type: '工具' as const, title: product.displayName, summary: product.problem,
      href: toolHrefOf(product) ?? `/products/${product.slug}`,
    })),
    ...(includeDemo ? personas.map(persona => ({
      id: persona.id, type: '用户' as const, title: persona.nickname,
      summary: `${persona.city} · ${persona.occupation} · ${persona.stage}`,
      href: `/people/${persona.id}`,
      aliases: [persona.bio, ...persona.interests, ...persona.moduleIds.flatMap(moduleId => moduleSearchTerms(moduleId))],
    })) : []),
  ];
}

export function searchCommunity(
  query: string,
  includeDemo = isCommunityDemoEnabled,
  stories?: readonly Story[],
  questions?: readonly Question[],
) {
  const terms = query.trim().normalize('NFKC').toLocaleLowerCase('zh-CN').split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return communitySearchIndex(includeDemo, stories, questions).filter(item => {
    const haystack = [item.title, item.summary, item.type, ...(item.aliases ?? [])].join(' ')
      .normalize('NFKC').toLocaleLowerCase('zh-CN');
    return terms.every(term => haystack.includes(term));
  }).slice(0, 40);
}
