import { messages } from '@/messages/zh-CN';
import { allEntries, entryDetailHref, entryScenes, entryTitle, toolHrefOf } from '@/features/product/catalog';

// Stable IDs are shared with product scenes. A topic can also exist before it has a product.
export const topics = [
  ...messages.scenes.filter(scene => scene.code === 'family'),
  { code: 'home', name: '新房安家', subtitle: '选房、装修、置办家电' },
  { code: 'car', name: '买车用车', subtitle: '选车、充电、用车开销' },
  { code: 'sport', name: '运动健身', subtitle: '备赛、训练、完赛回顾' },
  ...messages.scenes.filter(scene => scene.code !== 'family'),
] as const;
export type Topic = typeof topics[number];
export type TopicId = Topic['code'];

export function topicById(code: string) {
  return topics.find(t => t.code === code);
}

export const parentsPath = '/tools/fresh-parents';
export function topicHref(code: TopicId) {
  return '/topics/' + code;
}

const aliases: Record<string, string> = {
  family: '育儿 爸妈 亲子 新手父母 宝宝 母婴',
  home: '新房 买房 租房 房子 装修 家电',
  car: '用车 汽车 车位 特斯拉',
  sport: '体育 跑步 马拉松 半程马拉松 半马',
  life: '生活 日常生活',
  ai: '人工智能 大模型',
};

export function topicTerms(code: string) {
  const t = topicById(code);
  return t ? [t.name, t.subtitle, aliases[t.code] ?? ''].join(' ') : '';
}

export type Access = 'public' | 'family.read';
export type SpaceModule = {
  id: string;
  topic: TopicId;
  title: string;
  detail: string;
  href: string;
  access: Access;
  icon?: string;
  aliases?: string;
  related?: readonly string[];
  prompt?: string;
  source?: 'catalog';
};

const t = messages.tools.freshParents;
const family = messages.account.menu;
export const parentTabs = [
  { id: 'bag', title: t.tabBag, detail: '按袋核对入院物品' },
  { id: 'prep', title: t.tabPrep, detail: '准备宝宝回家的用品' },
  { id: 'faq', title: t.tabFaq, detail: '查找日常照护问题' },
  { id: 'quiz', title: t.tabQuiz, detail: '分组练习与知识自测' },
] as const;
export type ParentTab = typeof parentTabs[number]['id'];

export const welcome: SpaceModule = {
  id: 'welcome', topic: 'family', title: '迎接宝宝', detail: '待产准备、住院与出院回家',
  aliases: '生孩子 生小孩 生育 生娃 分娩 生产 入院', icon: 'welcome', href: parentsPath, access: 'public',
};
const parentTools: SpaceModule[] = [
  ...parentTabs.map(({ id, title, detail }): SpaceModule => ({
    id, topic: 'family', title, detail, href: parentsPath + '#' + id, access: 'public', icon: id,
  })),
  { id: 'plan', topic: 'family', title: family.family, detail: '成长、落户与入学规划', icon: 'plan',
    href: family.familyHref, access: 'family.read' },
  { id: 'expenses', topic: 'family', title: '住院账本', detail: '核对住院与自购开销', icon: 'expenses',
    href: family.familyHref + '#expenses', access: 'family.read' },
  { id: 'guide', topic: 'family', title: '出院手册', detail: '照护、复查与提醒', icon: 'guide',
    href: family.familyHref + '#guide', access: 'family.read' },
  { id: 'ward', topic: 'family', title: '住院记录', detail: '记下住院中的事 · 本机', icon: 'ward',
    prompt: '今天发生了什么？和家人确认了哪些事？明天要问什么？',
    href: '/my#module/ward', access: 'public' },
  { id: 'discharge', topic: 'family', title: '出院总结', detail: '整理经验和待办 · 本机', icon: 'discharge',
    prompt: '哪些物品真正用上了？有哪些经验想留下？回家后还有什么待办？',
    href: '/my#module/discharge', access: 'public' },
];

export const arrivalStages = [
  { title: '待产准备', ids: ['bag', 'prep'] },
  { title: '住院期间', ids: ['expenses', 'ward'] },
  { title: '出院回家', ids: ['guide', 'discharge'] },
];
export const familyModules = [welcome, ...modulesFor(['plan', 'faq', 'quiz'])];
export function modulesFor(ids: string[]) {
  return ids.map(id => {
    const item = parentTools.find(m => m.id === id);
    if (!item) throw Error('Unknown parent module ' + id);
    return item;
  });
}

const catalogModules = allEntries().flatMap((entry): SpaceModule[] => {
  const [main, ...related] = entryScenes(entry);
  const primary = main && topicById(main);
  if (!primary || entry.item.slug === t.slug) return [];
  const tool = entry.kind === 'product' ? toolHrefOf(entry.item) : undefined;
  if (entry.item.slug === 'mortgage-planner') related.push('home');
  return [{
    id: entry.kind + '-' + entry.item.slug,
    topic: primary.code, related, title: entryTitle(entry), source: 'catalog',
    aliases: [entry.item.slug, entry.item.name, 'problem' in entry.item ? entry.item.problem : '',
      'keywords' in entry.item ? entry.item.keywords : '', 'meta' in entry.item ? entry.item.meta : ''].join(' '),
    detail: entry.item.blurb, href: tool ?? entryDetailHref(entry), access: 'public',
  }];
});

export const spaceModules: SpaceModule[] = [
  welcome, ...parentTools,
  { id: 'appliances', topic: 'home', title: '家电预算', detail: '按房间整理家电采购清单',
    href: '/life/new-home', access: 'public' },
  { id: 'model-y', topic: 'car', title: 'Model Y 用车记', detail: '对照里程、续航和充电开销',
    href: '/life/model-y', access: 'public' },
  { id: 'xuzhou-half', topic: 'sport', title: '徐州半马', detail: '记录备赛、补给和完赛感受',
    aliases: '徐马 徐州半程马拉松 徐州马拉松', prompt: '今天跑了多远？记录配速、补给、路线或参赛感受。', href: '/my#module/xuzhou-half', access: 'public' },
  ...catalogModules,
];

export function byId(id: string) {
  return spaceModules.find(m => m.id === id);
}

// A navigation decision only. The server independently authorizes every private route and read/write.
export function canOpen(m: SpaceModule, owner: boolean) {
  return m.access === 'public' || (m.access === 'family.read' && owner);
}

export function inTopic(m: SpaceModule, topic: string) {
  return !topic || m.topic === topic || !!m.related?.includes(topic);
}

export function matchModules(query: string, topic = '', owner = false) {
  const words = query.trim().normalize('NFKC').toLowerCase().split(/\s+/);
  return spaceModules.filter(m => {
    if (!canOpen(m, owner) || !inTopic(m, topic)) return false;
    const text = [m.title, m.detail, m.aliases, topicTerms(m.topic),
      ...(m.related ?? []).map(topicTerms)].join(' ').normalize('NFKC').toLowerCase();
    return words.every(word => text.includes(word));
  });
}
