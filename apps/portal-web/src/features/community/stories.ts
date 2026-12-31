import { appliances, car, total } from '@/features/life/records';
import { HOSPITAL_BAG } from '@/features/tools/fresh-parents/checklists';

import { topicTerms, type TopicId } from '@/features/space/catalog';

const money = total(appliances, {}).toLocaleString('zh-CN');
const km = car.km.toLocaleString('zh-CN');
const count = HOSPITAL_BAG.groups.reduce((n, g) => n + g.items.length, 0);

export const highlights = [
  { image: 'nest', label: '新房安家', title: '全屋家电采购清单', detail: appliances.length + ' 件 · 预算示例 ¥' + money, href: '/life/new-home' },
  { image: 'drive', label: '买车用车', title: '我的 Model Y 用车记', detail: km + ' km · ' + car.initial + ' → ' + car.range + ' km', href: '/life/model-y' },
  { image: 'welcome', label: '学做爸妈', title: '迎接宝宝的待产包', detail: '五袋＋证件 · 共 ' + count + ' 项', href: '/tools/fresh-parents#bag' },
];

export const shortcuts = [
  ['wallet', '房贷计算器', '/tools/mortgage-planner'],
  ['home', '家电预算', '/life/new-home'],
  ['heart', '待产包清单', '/tools/fresh-parents#bag'],
  ['learn', '新生儿问答', '/tools/fresh-parents#faq'],
  ['meal', '一周菜单', '/tools/mealie'],
  ['cards', '记忆卡片', '/tools/anki'],
] as const;

export interface Story {
  id: string;
  topic: TopicId;
  author: string;
  city: string;
  province: string;
  stage: string;
  title: string;
  intro: string;
  result: string;
  later?: string;
  related: string;
  href: string;
  kind: '经历' | '生活' | '问题' | '站内';
}

// 演示内容独立于站长文章。只有「站内」条目引用真实记录，其余不代表用户投稿。
export const stories: Story[] = [
  {
    id: 'tv', topic: 'home', author: '小满', city: '上海', province: '上海', stage: '首次装修', kind: '经历',
    title: '100 寸电视放得下，进不了电梯怎么办？',
    intro: '客厅墙宽量了三次，差点忘了送货还要过两道门、一个转角。',
    result: '我先问商家要了外包装长宽厚，用纸板做了个和包装等大的边框，请送装师傅看了搬运路线。最后在发货前换了小一档，也把上楼服务写进订单。',
    later: '入住一个月后，沙发后移了半米。电视尺寸刚好，反倒是当初预留的插座藏不住了。下单前最好也确认一下挂架位置。',
    related: '核对家电入户尺寸', href: '/life/new-home',
  },
  {
    id: 'bag', topic: 'family', author: '阿禾', city: '杭州', province: '浙江', stage: '第一次陪产', kind: '经历',
    title: '待产包分成五袋，陪护人也能一次拿对',
    intro: '试着让家人拿一套宝宝衣服，才发现只有收拾行李的人知道东西放在哪。',
    result: '按产房和住院分两层，妈妈和宝宝的用品分别贴标签，生活用品单独装一袋。给家人拍了张打开箱子时的照片，证件另放随身小包。',
    later: '和本院清单核对后，我们把已经提供的物品从采购单上划掉了。每家医院安排不同，先确认再准备。',
    related: '打开五袋清单', href: '/tools/fresh-parents#bag',
  },
  {
    id: 'charging', topic: 'car', author: '林间', city: '苏州', province: '江苏', stage: '选车', kind: '问题',
    title: '租的车位装不了充电桩，买电车方便吗？',
    intro: '每天通勤 42 公里，想把排队、绕路和停车费一起算进去。',
    result: '准备按真实下班时间去公司和家附近的充电站各走几次，分别记录绕路、等待和停车成本。还没决定是否下单。',
    related: '参考 Model Y 用车记录', href: '/life/model-y',
  },
  {
    id: 'dinner', topic: 'life', author: '一粥', city: '宁波', province: '浙江', stage: '两人食', kind: '生活',
    title: '每周留两个空白晚餐，冰箱里少了很多剩菜',
    intro: '周日只排五顿饭，剩下的两晚，一晚清冰箱，一晚留给临时的邀约。',
    result: '先翻一遍冷冻层，照着已有食材选菜，再补购物清单。今晚是番茄鸡蛋面，顺手把只剩一把的青菜也用上了。',
    related: '安排一周菜单', href: '/tools/mealie',
  },
  {
    id: 'model-y', topic: 'car', author: '站长', city: '', province: '', stage: '长期用车', kind: '站内',
    title: 'Model Y 跑了三万多公里，表显续航变了多少？',
    intro: '2024 款标准版后驱，' + car.recorded + ' 记录，里程 ' + km + ' 公里。',
    result: '从 ' + car.initial + ' km 到 ' + car.range + ' km。两次记录缺少相同电量和环境条件，无法据此判断电池容量变化。',
    related: '查看完整用车记录', href: '/life/model-y',
  },
  {
    id: 'budget', topic: 'home', author: '站长', city: '', province: '', stage: '预算示例', kind: '站内',
    title: '新房家电要留多少钱，哪些项目容易漏？',
    intro: '按参考清单把厨房、卫浴、清洁和客厅分开算，商品合计 ¥' + money + '。',
    result: '两款马桶各算一件。送装、额外辅材、搬运和改柜费用需单独列出，可以在清单里取消不需要的商品，换成自己的报价。',
    related: '试算家电预算', href: '/life/new-home',
  },
  {
    id: 'newborn', topic: 'family', author: '本站整理', city: '', province: '', stage: '住院准备', kind: '站内',
    title: '医院和网上的待产清单数量不同，要买两份吗？',
    intro: '包被、衣服和护理用品，先按分娩医院的最新要求核对总量。',
    result: '比如要求两套衣服，可以把一套放在宝宝产房袋，另一套放住院袋。已提供或不需要的可以勾选「不用带」。',
    related: '查看新生儿问答与资料来源', href: '/tools/fresh-parents#faq',
  },
  {
    id: 'kitchen', topic: 'life', author: '七月', city: '南京', province: '江苏', stage: '独居', kind: '问题',
    title: '一个人做晚饭，买一把香菜总用不完怎么办？',
    intro: '附近菜场只卖一大把，想找到适合一人份的备菜办法。',
    result: '打算先列出一周会用到香菜的两道菜，再和邻居商量能不能分着买。等下周试过再来补充。',
    related: '整理购物清单', href: '/tools/mealie',
  },
];

// Only offer filters with public stories. A new topic can launch with tools alone.
export const topics = [...new Set(stories.map(story => story.topic))];
export const provinces = [...new Set(stories.map((s) => s.province).filter(Boolean))];
export function cities(province: string) {
  return [...new Set(stories.filter((s) => !province || s.province === province).map((s) => s.city).filter(Boolean))];
}

export const initialFilter = { topic: '', province: '', city: '', kind: '', query: '' };
export function filterStories(filters: typeof initialFilter, questions: boolean) {
  const words = filters.query.toLowerCase().trim().split(/\s+/);
  return stories.filter((s) => {
    if (questions && s.kind === '生活') return false;
    if (filters.topic && s.topic !== filters.topic) return false;
    if (filters.city && s.city !== filters.city) return false;
    if (filters.province && s.province !== filters.province) return false;
    if (filters.kind && s.kind !== filters.kind) return false;
    const haystack = [s.title, topicTerms(s.topic), s.intro, s.result, s.later, s.related, s.stage, s.city, s.province].join(' ').toLowerCase();
    return words.every((word) => haystack.includes(word));
  }).sort((a, b) => questions ? Number(b.kind === '站内') - Number(a.kind === '站内') : 0);
}
