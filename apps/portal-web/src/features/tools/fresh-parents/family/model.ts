import { z } from 'zod';
export const districts =
  '浦东新区 杨浦区 黄浦区 徐汇区 长宁区 静安区 普陀区 虹口区 闵行区 宝山区 嘉定区 金山区 松江区 青浦区 奉贤区 崇明区'.split(
    ' ',
  );
export const types = ['待核实', '社区公共户', '家庭户', '单位集体户', '其他集体户', '其他'];
export const initial = {
  momHint: '',
  dadHint: '',
  station: '',
  nick: '',
  birth: '',
  mom: '',
  dad: '',
  mt: '待核实',
  dt: '待核实',
  reg: '待办理',
  child: '待确认',
  ct: '待核实',
  choice: '尚未决定',
  regDate: '',
  live: '',
  street: '',
  home: '租住',
  lease: '待核实',
  until: '',
  property: '暂无房产',
  area: '',
  address: '',
  owner: '待核实',
  cert: '',
  buy: '考虑中',
  target: '',
  estate: '',
  budget: '',
  buyDate: '',
  move: '',
  kind: '',
  school: '',
  intent: '未确定',
};
export type Family = typeof initial;
const str = z.string().max(150);
const entry = z.object({
  id: str,
  title: str,
  body: z.string().max(3000),
  date: str,
  group: str,
  status: str,
});
export const schema = z.object({
  mealChoices: z.record(z.enum(['self', 'meal'])).optional(),
  family: z.object(
    Object.fromEntries(Object.keys(initial).map((k) => [k, str])) as Record<keyof Family, typeof str>,
  ),
  checks: z.record(z.boolean()),
  notes: z.array(entry),
  events: z.array(entry),
  extra: z.array(entry),
});
export type Plan = z.infer<typeof schema>;
export type Entry = z.infer<typeof entry>;

export const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
export const short = (s: string) => s.replace(/新区$|区$/, '');
export const fmt = (s: string) => (s ? s.replaceAll('-', '.') : '时间待定');
export const sources: [string, string, string][] = [
  [
    '上海市公安局 · 常住户口管理规定',
    '第十九条列明出生登记的一般原则、社区公共户及部分集体户的特殊要求。',
    'https://www.shanghai.gov.cn/gwk/search/content/GKXX-20230426101209846--2642',
  ],
  [
    '上海发布 · 新生儿报出生指南',
    '线上「出生一件事」有适用条件。社区公共户等情形先向公安窗口确认办理方式。',
    'https://www.shanghai.gov.cn/xbhygq/20251224/ea740f8ea8584a2584f43ac65e17accc.html',
  ],
  [
    '上海市公安局 · 公共户管理（2026）',
    '核对社区公共户登记、实际居住地变动和迁移要求。',
    'https://www.shanghai.gov.cn/gwk/search/content/GKXX-20260714173240484-11314',
  ],
  [
    '浦东新区教育局 · 2026 年入学操作细则',
    '查阅人户一致、房屋产权、户主关系和统筹安排。',
    'https://www.pudong.gov.cn/zwgk/ywjy/2026/97/354041/fe47231966f24561a86ea2ab21a624c0.pdf',
  ],
  [
    '浦东新区教育局 · 公共户租房入学答复',
    '2026 年答复提到，本区公共户原则上按租赁地址统筹安排。',
    'https://www.pudong.gov.cn/pudong-interaction-front/consult/content/9d905a5b5f1d4e8f8ea157b4da8aafcb',
  ],
  [
    '杨浦区教育局 · 2026 年人户分离细则',
    '查阅居住地登记、街道、社区公共户迁移及居住证明要求。',
    'https://www.shyp.gov.cn/shypq/yqyw-wb-jyjzl-ypzs-xxzs/20260407/503020.html',
  ],
  [
    '杨浦区教育局 · 2026 年招生意见',
    '核对同址五年内同校对口机会限制、同一居住户二孩例外及超额排序。',
    'https://www.shyp.gov.cn/zhengwu/jyj-bmgw/2026/104/2601/87084a289d5a4f87b7ed8be67e1dcff4.pdf',
  ],
  [
    '上海市教委 · 2026 年义务教育招生意见',
    '小学年龄范围、信息登记及报名流程。',
    'https://www.shanghai.gov.cn/shsywjy/20260603/7d527d1536da44169afc339d525a3a97.html',
  ],
  [
    '浦东新区 · 2026 年幼儿入园问答',
    '核对小班年龄区间、入园登记和验证流程。',
    'https://www.shanghai.gov.cn/pdxqxqjy/20260427/a3e73254818742d8b5fc7bf6c700c4a9.html',
  ],
  [
    '杨浦区 · 2026 年幼儿入园方案',
    '参考当年小班报名条件和时间安排。',
    'https://www.shanghai.gov.cn/ypqxqjy/20260514/a22a976d1ca9490585dd4ba78b4504fa.html',
  ],
  [
    '上海市公安局 · 新生儿申报出生登记',
    '第 5 问列出无房家庭落社区公共户、单位集体户时的材料。',
    'https://gaj.sh.gov.cn/shga/wzXxfbGj/detail?pa=f41aa3d5accbfad14fcbf784730c1c7f0c16683653e0ed4ca3629fe7ab57b3610f48200fb82d2b84af6f001736da8a51f89cd8d0bb43e938',
  ],
];
export type Task = {
  id: string;
  title: string;
  group: string;
  detail: string;
  docs: string[];
  question: string;
  source: number[];
  date?: string;
};
export type Step = {
  key: string;
  title: string;
  date: string;
  status: string;
  desc: string;
  img: number;
  body: string;
  tab: number;
  raw: string;
};
export const ageYear = (birth: string, n: number) =>
  Number(birth.slice(0, 4)) + n + Number(birth.slice(5) > '08-31');
export const timeDesc = (x: string) => (x ? x.replace('-', ' 年 ') + ' 月' : '时间待定');
export function compute(plan: Plan) {
  const f = plan.family,
    both = f.dt === '社区公共户' && f.mt === '社区公共户',
    unknown = [f.dt, f.mt].includes('待核实'),
    registered = f.reg === '已落户',
    rent = f.home === '租住',
    own = f.property === '已有房产',
    buying = f.buy !== '暂无计划',
    house = own ? f.area : f.target;
  const loc = short(f.live),
    target = short(f.target);
  const kinder = f.kind || ageYear(f.birth, 3) + '-09',
    primary = f.school || ageYear(f.birth, 6) + '-09';
  const registration = both
    ? '双方均为社区公共户，按第十九条，随父或母在实际居住地社区公共户申报。请向' +
      loc +
      '现住址辖区派出所核对地址和手续。'
    : unknown
      ? '父母户口类型尚未全部确认。若双方都是社区公共户，出生登记需关注实际居住地，先向' +
        loc +
        '居住地派出所核实。'
      : '按随父或随母的一般原则，向拟入户地派出所核实地址和户别能否受理。部分集体户不受理出生登记。';
  const child = registered
    ? f.child
    : both
      ? f.live
      : f.choice === '随母'
        ? f.mom
        : f.choice === '随父'
          ? f.dad
          : '待确认';
  const address = f.live + f.street;
  const intention = f.choice === '尚未决定' ? '' : '目前考虑' + f.choice + '申报，须核实受理地点。';
  const regInfo = registered
    ? '宝宝已落户' + f.child + '，户别' + f.ct + '。迁居后请核对户口与实际居住地址。'
    : intention + registration;
  const schoolArea = f.intent === '未确定' ? f.live : f.intent;
  const schoolPath =
    schoolArea === '浦东新区'
      ? '浦东 2026 年答复中，本区公共户原则上按租赁地址统筹。家庭户需另查户主、产权及户籍地址要求。'
      : schoolArea === '杨浦区'
        ? '杨浦 2026 年细则要求社区公共户儿童关注实住街道和户口迁移。人户分离需另核居住登记条件。'
        : '请查' + schoolArea + '当年招生细则，确认户籍、实住和产权要求。';
  const gardenSources = schoolArea === '杨浦区' ? [9] : schoolArea === '浦东新区' ? [8] : [8, 9];
  const split = registered && child !== '待确认' && child !== f.live;
  const schoolInfo =
    (schoolArea !== f.live
      ? '意向区和现住区不同，先向意向区核对申请依据。'
      : split
        ? '户口与居住跨区，先核对居住地入学条件。'
        : registered
          ? '同区也要核对具体门牌和户别。'
          : '宝宝落户地尚未确定，先按意向区了解可选路径。') + schoolPath;
  const districtTip = (area: string) =>
    area === '杨浦区'
      ? '按杨浦 2026 年规则，核查同一户籍地址五年内同校对口使用情况、二孩例外和超额时的入户年限排序。'
      : area === '浦东新区'
        ? '对照浦东招生地段表，核对户主与产权人关系、产权份额和户籍迁入时间。'
        : '按该区当年地段公示核对门牌、产权关系、地址历史和超额排序。';
  const publicReminder =
    both || [f.mt, f.dt, registered ? f.ct : ''].includes('社区公共户') || unknown
      ? '涉及公共户时，购房或搬家后还要向派出所核实迁户承诺、办理时限和告知程序。'
      : '';
  const buyInfo = own
    ? '已记录' +
      f.area +
      (f.address || '') +
      '的房产，产权人' +
      f.owner +
      '。' +
      (f.area !== f.live
        ? '房产与居住跨区，需分别核对迁居和迁户。'
        : '同区不代表人户一致，需查实际门牌。')
    : buying
      ? '考虑在' + target + '购房，签约前先按门牌核对招生地段和地址使用情况。'
      : '暂无购房计划，持续核对居住证明和户籍地址。';
  const summary =
    (f.home === '租住' ? '目前租住' : f.home === '自有住房' ? '目前自住在' : '目前居住在') +
    loc +
    '，' +
    (own
      ? '已在' + short(f.area) + '有房。'
      : buying
        ? '考虑在' + target + '购房。'
        : '暂无购房计划。') +
    (registered
      ? '宝宝已在' + short(f.child) + '落户，接下来关注' + short(schoolArea) + '的入学安排。'
      : unknown
        ? '先核实父母的户口类型，再确认宝宝的落户路径。'
        : both
          ? '双方均为社区公共户，优先核对实际居住地的申报手续。'
          : '下一步向派出所核对宝宝的落户地址和申报材料。');
  const tasks: Task[] = [];
  const add = (
    id: string,
    title: string,
    group: string,
    detail: string,
    docs: string[],
    question: string,
    source: number[],
    date = '',
  ) => tasks.push({ id, title, group, detail, docs, question, source, date });
  const pid = [f.mom, f.mt, f.momHint, f.dad, f.dt, f.dadHint].join('/'),
    rid = pid + address + f.station + f.choice + f.reg;
  const parentChecks = (
    [
      ['父亲', f.dad, f.dadHint, f.dt],
      ['母亲', f.mom, f.momHint, f.mt],
    ] as const
  )
    .filter((item) => item[3] === '待核实')
    .map(
      ([who, district, hint]) =>
        who +
        '在' +
        district +
        (hint ? '（' + hint + '）' : '') +
        '。请核对户口簿或个人户口卡上的户别、完整门牌及所属派出所。',
    );
  const possiblePublic = !own && (unknown || [f.mt, f.dt].includes('社区公共户'));
  const birthDocs = [
    '宝宝的出生医学证明',
    '父母双方身份证、户籍凭证',
    '父母一方的结婚证（婚内生育）',
    ...(possiblePublic
      ? [
          '如落社区公共户，核对父母双方在沪无房产证明',
          '如落社区公共户，核对双方实住凭证。租赁备案证明、居住核查表或符合条件的实有人口登记信息可择一核实。',
        ]
      : []),
    ...([f.mt, f.dt].includes('单位集体户')
      ? ['如落单位集体户，核对集体户个人信息页及单位同意入户意见书']
      : []),
  ];
  const inquiry =
    '您好，宝宝刚出生。父亲户籍在' +
    f.dad +
    '（' +
    (f.dt === '待核实' ? '户别待核实' : f.dt) +
    '），母亲户籍在' +
    f.mom +
    '（' +
    (f.mt === '待核实' ? '户别待核实' : f.mt) +
    '）。我们目前' +
    (rent ? '租住' : '住') +
    '在' +
    address +
    (own ? '，在' + f.area + '有房。' : '，双方在沪无房。') +
    '请问应该去哪个窗口申报？父母是否要先迁户？需要哪些原件或电子证明，办理时限是多久？';
  if (unknown)
    add(
      'parents' + pid,
      '核实父母的户口类型',
      '户口办理',
      parentChecks.join('\n\n'),
      ['父母户口簿或个人户口卡', '父母身份证'],
      '户籍凭证上的地址和户别如何核实？各自的户籍归哪个派出所管辖？',
      [0, 2],
    );
  if (!registered) {
    add(
      'reg' + rid,
      '确认出生登记的受理地点',
      '户口办理',
      registration +
        (f.station
          ? '\n已记录居住地管辖单位为' + f.station + '。'
          : '\n先核对' + address + '所属派出所，确认是否与父母的户籍地一致。'),
      ['父母户籍凭证', '实际居住证明', '出生医学证明'],
      inquiry,
      [0, 10, 2],
      f.regDate,
    );
    add(
      'papers' + f.birth + pid + f.property,
      '准备宝宝落户材料',
      '户口办理',
      '先向窗口确认适用的办理方式，再按实际户别准备。',
      birthDocs,
      '需要哪些原件或电子证照？能否通过「出生一件事」办理？',
      [10, 1, 0],
    );
  }
  if (rent && f.lease !== '已备案')
    add(
      'lease' + address + f.until,
      '核对租赁合同备案情况',
      '居住信息',
      '向' + address + '所在街道社区事务受理服务中心咨询租赁备案与居住登记。',
      ['住房租赁合同', '租赁备案通知书（如有）'],
      '当前地址的备案是否有效，办理或续期还需哪些资料？',
      [2, 5],
      f.until,
    );
  if (registered)
    add(
      'child' + f.child + f.ct + address,
      '核对宝宝户籍与居住地址',
      '户口办理',
      regInfo,
      ['宝宝户籍凭证', '实际居住证明'],
      '户别、街道和现住地址是否匹配？跨街道或跨区有何迁移要求？',
      [0, 2],
    );
  if (buying)
    add(
      'buy' + f.target + f.estate + f.buyDate,
      '核查' + target + '意向房源的招生地段',
      '购房计划',
      '签约前查' + f.target + (f.estate || '具体房源') + '的门牌。' + districtTip(f.target),
      ['房源门牌和产权信息', '当年地段表、学校招生简章', '原户口迁出及对口使用记录（按需核验）'],
      '门牌属于哪个招生地段？近年对口机会是否使用过？户口迁出如何约定？',
      f.target === '杨浦区' ? [6] : f.target === '浦东新区' ? [3] : [7],
      f.buyDate,
    );
  if (own)
    add(
      'cert' + f.area + f.address + f.owner + f.cert + f.move,
      '确认购房后的迁户手续',
      '购房计划',
      buyInfo,
      ['不动产权证', '户籍凭证', '亲属关系及居住证明（按需）'],
      '产权人和户主条件是否满足？宝宝与父母能否同时迁入？',
      [0, 2],
      f.move,
    );
  if (rent && f.lease === '已备案' && f.until)
    add(
      'renew' + address + f.until,
      '复查租约与备案有效期',
      '居住信息',
      '租约到期前确认续租或搬家安排。',
      ['租赁合同', '备案通知书'],
      '续租或搬家后何时更新居住信息？',
      [2],
      f.until,
    );
  const key = schoolArea + child + f.ct + address + f.property + f.address + f.lease;
  add(
    'garden' + key + kinder,
    '查看' + short(schoolArea) + '幼儿园招生简章',
    '入学准备',
    '按 ' + kinder.slice(0, 4) + ' 年入园计划，春季查看所在区适龄幼儿信息登记和验证安排。',
    ['户籍凭证', '出生医学证明', '居住或产权证明'],
    '本区入园年龄、报名方式及材料截止日期是什么？',
    gardenSources,
    kinder.slice(0, 4) + '-03',
  );
  add(
    'school' + key + primary,
    '复核小学入学政策与材料',
    '入学准备',
    schoolInfo,
    [
      '户籍凭证',
      '入学信息登记表',
      rent ? '租赁备案及居住登记材料（按需）' : '房产及实际居住证明（按需）',
    ],
    '按户籍地申请还是按居住地登记？是否统筹，如何排序？',
    [7, ...(schoolArea === '杨浦区' ? [5, 6] : schoolArea === '浦东新区' ? [3, 4] : [])],
    primary.slice(0, 4) + '-03',
  );
  plan.extra.forEach((e) => add(e.id, e.title, '自定义', e.body, [], '', [], e.date));
  const steps: Step[] = [];
  function step(
    key: string,
    title: string,
    raw: string,
    date: string,
    status: string,
    desc: string,
    img: number,
    body: string,
    tab: number,
  ) {
    steps.push({ key, title, raw, date, status, desc, img, body, tab });
  }
  step(
    'birth',
    '宝宝出生',
    f.birth,
    fmt(f.birth),
    '已完成',
    f.nick + '来到了我们身边',
    0,
    '出生日期用于估算入园、小学入学年份。按当年 8 月 31 日（含）已满 3 岁和 6 岁估算，具体以当年政策为准。',
    0,
  );
  step(
    'reg',
    '办理宝宝户口',
    f.regDate || f.birth,
    f.regDate ? fmt(f.regDate) : registered ? '日期待补充' : '近期',
    registered ? '已完成' : f.reg === '待办理' ? '待办理' : '进行中',
    registered
      ? f.child + ' · ' + f.ct
      : unknown
        ? '核实户口类型，确定落户路径'
        : both
          ? '核实实际居住地申报要求'
          : '向派出所确认申报条件',
    1,
    regInfo,
    0,
  );
  if (own)
    step(
      'property',
      '房产登记',
      f.cert || f.birth,
      f.cert ? fmt(f.cert) : '日期待补充',
      '已完成',
      f.area + (f.address || ' · 已有房产'),
      2,
      buyInfo + districtTip(f.area),
      1,
    );
  if (buying)
    step(
      'buy',
      target + '购房计划',
      f.buyDate || f.regDate || f.birth,
      fmt(f.buyDate),
      '规划中',
      f.estate || '评估意向房源和学区影响',
      2,
      '当前阶段为' +
        f.buy +
        '。' +
        (f.budget ? '预算 ' + f.budget + ' 万元。' : '') +
        districtTip(f.target),
      1,
    );
  if (f.until && rent)
    step(
      'lease',
      '租约到期',
      f.until,
      fmt(f.until),
      '待核实',
      '确认续租或搬迁安排',
      5,
      '更新租约、备案以及实际居住信息。',
      1,
    );
  if (f.move)
    step(
      'move',
      '计划搬家',
      f.move,
      fmt(f.move),
      '规划中',
      '核对实住地址和迁户条件',
      2,
      '搬家后请更新实际居住地和户口信息。' + buyInfo,
      1,
    );
  step(
    'kind',
    '幼儿园入园',
    kinder + '-01',
    timeDesc(kinder),
    f.kind ? '规划中' : '预计',
    '关注' + short(schoolArea) + '幼儿园招生政策',
    3,
    '参考入园当年的区级招生简章，核实幼儿年龄、登记渠道和验证要求。幼儿园与小学的招生范围需分开查。',
    2,
  );
  step(
    'school',
    '小学入学',
    primary + '-01',
    timeDesc(primary),
    f.school ? '规划中' : '预计',
    '确认入学路径与招生地段',
    4,
    schoolInfo + districtTip(schoolArea),
    2,
  );
  plan.events.forEach((e) =>
    step(e.id, e.title, e.date, fmt(e.date), e.status, e.body || '个人节点', 5, e.body, -1),
  );
  steps.sort((a, b) => a.raw.localeCompare(b.raw));
  if (publicReminder && f.move && !own)
    add(
      'move' + f.move + pid,
      '核实搬家后的公共户迁移要求',
      '户口办理',
      publicReminder,
      ['户籍凭证', '新住址证明', '原迁户承诺（如有）'],
      '变更居住地址后，何时、在哪里办理户口迁移？',
      [2],
      f.move,
    );
  const facts = [
    '宝宝出生于 ' + fmt(f.birth),
    '母亲户籍在' + f.mom + (f.mt !== '待核实' ? '（' + f.mt + '）' : ''),
    '父亲户籍在' + f.dad + (f.dt !== '待核实' ? '（' + f.dt + '）' : ''),
    address + ' · ' + f.home + (rent && f.lease !== '待核实' ? '（' + f.lease + '）' : ''),
    own ? f.area + '已有房产' : '双方暂无房产',
    f.station ? '居住地所属派出所为' + f.station : '',
    registered ? '宝宝户籍在' + f.child : '',
  ].filter(Boolean);
  const questions = [
    !registered && !f.station ? '现住址（' + address + '）归哪个派出所管辖？是否需先迁父母户口？' : '',
    f.mt === '待核实' ? '母亲是否为社区公共户？' : '',
    f.dt === '待核实' ? '父亲是否为社区公共户？' : '',
    !registered
      ? '宝宝出生登记的受理地址和材料有哪些？'
      : f.ct === '待核实'
        ? '宝宝是什么户口类型？'
        : '',
    rent && f.lease !== '已备案' ? '租赁备案是否需要办理或更新？' : '',
    own && f.owner === '待核实' ? '产权人及共有情况如何？' : '',
    buying ? f.target + '意向房源的招生地段和入户年限要求是什么？' : '',
    short(schoolArea) + '入学当年的户籍与居住要求是什么？',
  ].filter(Boolean);
  const warnings = [
    buying &&
    f.buyDate &&
    f.buyDate.slice(0, 7) < primary &&
    f.buyDate.slice(0, 4) === primary.slice(0, 4)
      ? '购房和小学入学在同一年，报名、验证可能早于取证或迁户，请提前咨询当年截止日期。'
      : '',
    buying && f.buyDate && f.buyDate.slice(0, 7) >= primary
      ? '计划购房时间已到或晚于预计小学入学月，请先准备现住址的入学方案。'
      : '',
    f.move && f.move.slice(0, 7) >= primary
      ? '计划搬家时间已到或晚于小学入学月，请另核报名时的实际住址。'
      : '',
    rent && f.until && f.until.slice(0, 7) < kinder
      ? '现有租约未覆盖计划入园月，请提前确认续租或搬迁安排。'
      : '',
  ].filter(Boolean);
  return {
    tasks,
    steps,
    parentChecks,
    birthDocs,
    gardenSources,
    summary,
    registration,
    regInfo,
    schoolInfo,
    buyInfo,
    publicReminder,
    facts,
    questions,
    warnings,
    registered,
    own,
    buying,
    child,
    districtTip,
    primary,
    kinder,
    both,
    unknown,
    house,
  };
}
