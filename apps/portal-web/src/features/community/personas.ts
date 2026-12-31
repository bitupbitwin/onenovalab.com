export type Persona = {
  id: string;
  nickname: string;
  initials: string;
  age: number;
  province: string;
  city: string;
  occupation: string;
  familyStatus: string;
  stage: string;
  bio: string;
  interests: readonly string[];
  moduleIds: readonly string[];
  tone: string;
};

/** Entirely fictional rehearsal identities. No real account or private profile is used. */
export const personas = [
  {
    id: 'sh-xiaohe', nickname: '小禾', initials: '禾', age: 29, province: '上海', city: '上海',
    occupation: '小学教师', familyStatus: '刚刚成为妈妈', stage: '产后第三个月',
    bio: '习惯把混乱的一天拆成小清单，也会记下清单没有覆盖的疲惫和手忙脚乱。',
    interests: ['迎接宝宝', '新生儿用品', '家庭消费'],
    moduleIds: ['welcome', 'bag', 'prep', 'ward', 'discharge'], tone: 'rose',
  },
  {
    id: 'su-ayuan', nickname: '阿远', initials: '远', age: 32, province: '江苏', city: '苏州',
    occupation: '机械工程师', familyStatus: '新婚，第一次买房装修', stage: '新房入住四个月',
    bio: '喜欢把预算、尺寸和备选方案放在一张表里；踩过的坑也会保留原始数字。',
    interests: ['买房经验', '装修记录', '家电预算'],
    moduleIds: ['appliances', 'product-mortgage-planner'], tone: 'butter',
  },
  {
    id: 'xu-laozhou', nickname: '慢跑的老周', initials: '周', age: 35, province: '江苏', city: '徐州',
    occupation: '制造业工程师', familyStatus: '已婚', stage: '跑步第二年',
    bio: '说话直，记得慢。只保留一个徐州半马模块，也能把训练、比赛和恢复写完整。',
    interests: ['徐州半马', '慢跑', '赛后恢复'],
    moduleIds: ['xuzhou-half'], tone: 'sage',
  },
  {
    id: 'hz-linxiaobei', nickname: '林小北', initials: '北', age: 27, province: '浙江', city: '杭州',
    occupation: '互联网产品设计师', familyStatus: '独居', stage: '电动车用车第一年',
    bio: '关心工具是不是真的省时间，也会把订阅费、充电等待和买回来的闲置算清楚。',
    interests: ['新能源汽车', 'AI 工具', '独居生活'],
    moduleIds: ['model-y', 'appliances'], tone: 'sky',
  },
] as const satisfies readonly Persona[];

export function personaById(id: string) {
  return personas.find(persona => persona.id === id);
}
