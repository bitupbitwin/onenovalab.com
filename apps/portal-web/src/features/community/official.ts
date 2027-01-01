import type { Story } from './types';

/** Official records remain available without the virtual-user demonstration. */
export const officialStories: readonly Story[] = [
  {
    id: 'official-model-y', aliases: ['model-y'], kind: 'experience', topic: 'car', stage: '长期用车',
    authorId: 'owner', publishedAt: '2026-12-12', likeCount: 0, comments: [], official: true,
    title: '我的 Model Y，开过三万公里', sourceHref: '/life/model-y',
    summary: '把刚买车时记下的续航和后来的仪表读数放到一起：只相差 1 公里，并不足以判断电池衰减。',
    body: ['两次表显只差 1 公里，但记录里没有两次的电量百分比、气温和测量条件。单凭这两个数字，无法判断电池容量变化。', '下一次记录会一起保留日期、总里程、电量百分比和表显续航，并把固定观察与单次实测分开。'],
  },
  {
    id: 'official-new-home', aliases: ['new-home', 'budget'], kind: 'solution', topic: 'home', stage: '新房安家',
    authorId: 'owner', publishedAt: '2026-12-12', likeCount: 0, comments: [], official: true,
    title: '新房安家，先算一遍全屋家电', sourceHref: '/life/new-home',
    summary: '把家电清单当作采购方案：先看钱花在哪里，再按装修进度确认尺寸、搬运和安装条件。',
    body: ['定柜前拿到明确型号的安装图，水电定位前确认谁来安装，约送货前量一遍带包装的搬运路线。', '清单中的商品价格不覆盖运费、安装、辅材和改柜费，这些需要单独记录。'],
  },
] as const satisfies readonly Story[];
