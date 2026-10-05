/**
 * 新手父母：待产包与婴幼儿前期准备清单。
 *
 * 由多份网友分享的待产包清单（实拍图与文字清单）逐项比对、合并去重整理而来，
 * 数量取各清单的常见区间。待产包按「证件 / 产房 / 住院 × 妈妈 / 宝宝」分组；
 * 前期准备只列回家后另外要备、待产包里没有的东西，两份清单之间不重复。
 *
 * 勾选状态以「分组 id + 物品名」为键存在浏览器里，改物品名会让旧勾选失效，
 * 调整顺序或新增物品不受影响。
 */

export type ItemTag = '剖腹产' | '顺产' | '按院所需' | '可选' | '夏季' | '慎买';

export interface ChecklistItem {
  name: string;
  qty?: string;
  note?: string;
  tags?: ItemTag[];
}

export interface ChecklistGroup {
  id: string;
  title: string;
  hint?: string;
  items: ChecklistItem[];
}

export interface Checklist {
  id: 'bag' | 'prep';
  title: string;
  intro: string;
  groups: ChecklistGroup[];
}

export const itemKey = (group: ChecklistGroup, item: ChecklistItem) => `${group.id}:${item.name}`;

export const HOSPITAL_BAG: Checklist = {
  id: 'bag',
  title: '待产包清单',
  intro:
    '按进产房和住院两个阶段分装，证件单独一袋。数量是多数清单的常见区间，住院天数、季节和医院要求不同，按实际增减；入院前先问清医院会提供哪些。',
  groups: [
    {
      id: 'docs',
      title: '证件与随身',
      hint: '单独装一个袋子，随身带',
      items: [
        { name: '夫妻双方身份证', note: '带原件，部分医院还要复印件' },
        { name: '结婚证', note: '原件，部分医院要复印件' },
        { name: '户口本' },
        { name: '母子健康手册', note: '各地名称不同，也叫孕产妇保健手册' },
        { name: '产检本和全部产检资料' },
        { name: '医保卡 / 社保卡' },
        { name: '生育登记凭证', note: '原准生证，按当地要求准备' },
        { name: '银行卡、少量现金' },
        { name: '手机、充电线、充电宝' },
        { name: '收纳袋', qty: '3–4 个', note: '按产房、住院、证件分袋，写上标签，家人好找' },
      ],
    },
    {
      id: 'mom-delivery',
      title: '妈妈 · 产房',
      hint: '进产房时一起带进去',
      items: [
        { name: '产褥垫', qty: '1 包', note: '常用 60×90 cm' },
        { name: '刀纸', qty: '1 包', tags: ['按院所需'] },
        { name: '安睡裤 / 裤型卫生巾', qty: '1–2 条' },
        { name: '一次性内裤', qty: '2–3 条' },
        { name: '计量型卫生巾', note: '部分医院用来估算产后出血量', tags: ['按院所需'] },
        { name: '胎心监护带', qty: '2 条' },
        { name: '吸管杯 / 吸管', qty: '1 个', note: '躺着也能喝水，保温款更好' },
        { name: '能量补给', note: '功能性饮料、巧克力、面包、蜂蜜露等，补充体力' },
        { name: '待产裙', qty: '1 套', note: '方便内检', tags: ['可选'] },
        { name: '纸巾 / 云柔巾 / 湿巾', qty: '各 1 包' },
        { name: '产后冷敷贴', qty: '1–2 片', tags: ['顺产'] },
      ],
    },
    {
      id: 'baby-delivery',
      title: '宝宝 · 产房',
      hint: '宝宝出生后马上要穿用',
      items: [
        { name: '包被', qty: '1 条', note: '四季款就够' },
        { name: '包单', qty: '1 条' },
        { name: '52 码半背衣', qty: '1 件' },
        { name: '胎帽', qty: '1 顶' },
        { name: '袜子', qty: '1 双' },
        { name: 'NB 码纸尿裤', qty: '2 片' },
        { name: '婴儿专用纸巾', qty: '1 包' },
      ],
    },
    {
      id: 'mom-stay',
      title: '妈妈 · 住院',
      hint: '顺产一般住 2–3 天，剖腹产 4–7 天，按天数准备',
      items: [
        { name: '月子服', qty: '2–3 套', note: '产后出汗多，勤换' },
        { name: '月子帽 / 发带', qty: '1 顶' },
        { name: '月子袜（长筒棉袜）', qty: '2–3 双' },
        { name: '包跟防滑拖鞋', qty: '1 双' },
        { name: '哺乳内衣', qty: '2–3 件' },
        { name: '出院衣物', qty: '1 套' },
        { name: '产褥垫', qty: '2 包', note: '生完垫在床上' },
        { name: '刀纸', qty: '1–2 包', note: '用不用分歧较大，先问医院', tags: ['按院所需'] },
        { name: '超长夜用卫生巾', qty: '2–3 包' },
        { name: '安睡裤', qty: '2–3 包', note: '选腰贴款，方便穿脱' },
        { name: '一次性内裤', qty: '约 10 条', note: '剖腹产选高腰款，避开伤口' },
        { name: '一次性马桶垫', qty: '1 包' },
        { name: '私处冲洗器', qty: '1 个', note: '产后用温开水冲洗' },
        { name: '冷敷贴', qty: '1–2 盒', note: '顺产会阴消肿；涨奶时也可冷敷' },
        { name: '收腹带', qty: '1–2 条', note: '按医嘱使用', tags: ['剖腹产'] },
        { name: '伤口防水贴', note: '按医生要求', tags: ['剖腹产', '可选'] },
        { name: '吸奶器', qty: '1 套', note: '电动款省力' },
        { name: '储奶袋', qty: '10–30 个' },
        { name: '防溢乳垫', qty: '1 包' },
        { name: '乳头膏 / 羊脂膏', qty: '1 支' },
        { name: '保温吸管杯', qty: '1 个' },
        { name: '牙刷、牙膏', qty: '各 1', note: '可加漱口水' },
        { name: '毛巾', qty: '2 条' },
        { name: '一次性洗脸巾', qty: '1 包' },
        { name: '护肤品', qty: '1 套' },
        { name: '梳子、皮筋' },
        { name: '抽纸 / 卷纸', qty: '3 包' },
        { name: '恒温水壶', tags: ['可选'] },
      ],
    },
    {
      id: 'baby-stay',
      title: '宝宝 · 住院',
      hint: '新生儿每天约用 10 片纸尿裤，换洗衣物多备几套',
      items: [
        { name: '52 码衣服', qty: '2–4 套' },
        { name: '59 码衣服', qty: '2–3 套', note: '长得快，备几套大一码的', tags: ['可选'] },
        { name: '胎帽', qty: '1–2 顶' },
        { name: '袜子', qty: '2–3 双', note: '夏季选网眼透气款' },
        { name: '包被', qty: '1–2 条' },
        { name: '包单', qty: '1–2 条', note: '纯棉' },
        { name: '纱布浴巾', qty: '1–2 条' },
        { name: '口水巾 / 纱布小方巾', qty: '3–5 条', note: '拍嗝吐奶时用' },
        { name: 'NB 码纸尿裤', qty: '1 包' },
        { name: '一次性隔尿垫', qty: '1–2 包' },
        { name: '云柔巾（保湿纸巾）', qty: '2 包', note: '出生就能用' },
        { name: '棉柔巾', qty: '1–2 包' },
        { name: '婴儿湿巾', qty: '1–2 包' },
        { name: '小罐奶粉', qty: '1 罐', note: '备用，母乳不足时用' },
        { name: '奶瓶', qty: '1 个', note: '160 ml 左右，玻璃或防胀气款' },
        { name: '奶瓶刷', qty: '1 套' },
        { name: '奶瓶清洗剂', qty: '1 瓶' },
        { name: '便携恒温壶', qty: '1 个', note: '随时有温水冲奶' },
        { name: '新生儿硅胶软勺 / 量碗', qty: '1 个' },
        { name: '安抚奶嘴', note: '母乳喂养的，建议等喂奶稳定后再用', tags: ['可选'] },
        { name: '护臀膏', qty: '1 支' },
        { name: '宝宝面霜', qty: '1 瓶' },
        { name: '抚触油 / 身体乳', qty: '1 瓶' },
        { name: '宝宝洗发沐浴二合一', qty: '1 瓶' },
        { name: '碘伏棉签', qty: '1 盒', note: '脐带护理，按医护指导使用' },
        { name: '婴儿细棉签', qty: '1 盒' },
        { name: '婴儿指甲剪', qty: '1 套' },
        { name: '折叠盆', qty: '2–3 个', note: '洗屁股、洗脸分开用' },
        { name: '衣架', qty: '5–10 个', note: '伸缩款大人小孩都能用' },
        { name: '袜子夹', tags: ['可选'] },
        { name: '洗衣液 / 洗衣皂', qty: '1 套', note: '宝宝衣物和大人分开洗' },
      ],
    },
  ],
};

export const BABY_PREP: Checklist = {
  id: 'prep',
  title: '婴幼儿前期准备',
  intro:
    '宝宝回家后的头几个月要用到、待产包里没有的东西。待产包里的护理用品回家继续用，这里不再重复列。不必一次买齐，标着「可选」的可以等用上再买。',
  groups: [
    {
      id: 'home-big',
      title: '大件',
      hint: '出院回家前装好',
      items: [
        { name: '儿童安全座椅', note: '出院坐车回家就要用，提前装好并调成后向' },
        { name: '婴儿床', note: '床垫硬、平，与床架贴合不留缝' },
        { name: '婴儿推车', tags: ['可选'] },
      ],
    },
    {
      id: 'home-bath',
      title: '洗澡洗护',
      items: [
        { name: '婴儿折叠浴盆', qty: '1 个' },
        { name: '浴架 / 悬浮浴垫', qty: '二选一', note: '让宝宝躺稳，大人腾出手' },
        { name: '洗屁盆、洗脸盆、洗脚盆', qty: '各 1 个', note: '分开用更卫生' },
        { name: '软毛洗头刷', qty: '1 个', tags: ['可选'] },
        { name: '桃叶水 / 痱子水', note: '夏天防痱', tags: ['夏季', '可选'] },
      ],
    },
    {
      id: 'home-feed',
      title: '喂养',
      items: [
        { name: '不同流速奶嘴', note: '随月龄更换，奶瓶也可再备 1–2 个' },
        { name: '奶瓶消毒器', note: '也可以用沸水煮或蒸汽消毒', tags: ['可选'] },
        { name: '集乳器', note: '喂一侧时收集另一侧漏出的母乳', tags: ['可选'] },
        { name: '大罐奶粉', note: '按喂养方式决定，先买小罐试喝', tags: ['可选'] },
      ],
    },
    {
      id: 'home-sleep',
      title: '睡眠与衣物',
      items: [
        { name: '夜灯', qty: '1 个', note: '夜里喂奶、换尿布不用开大灯' },
        { name: '防抓手套', qty: '2–3 双', note: '指甲没剪时防抓脸' },
        { name: '66 码衣服', qty: '2–3 套', note: '两三个月后就要换' },
        { name: '纸尿裤（S 码）', note: 'NB 码很快就小，S 码备 1 包' },
      ],
    },
    {
      id: 'home-play',
      title: '早教与安抚',
      hint: '视力和抓握在慢慢发展，按月龄逐步添',
      items: [
        { name: '黑白卡', note: '0–3 个月，宝宝先看清黑白对比' },
        { name: '彩色卡 / 彩色布书', note: '3 个月后' },
        { name: '黑白响纸书', note: '会发出沙沙声，锻炼抓握和听觉' },
        { name: '有声床铃 / 挂铃', note: '挂在宝宝够不到的高处', tags: ['可选'] },
        { name: '小摇铃、小沙锤', note: '能抓握后玩' },
        { name: '安抚巾', note: '醒着时陪玩，不要放进睡眠区', tags: ['可选'] },
        { name: '牙胶', note: '三四个月后口欲期、出牙期用', tags: ['可选'] },
      ],
    },
    {
      id: 'home-caution',
      title: '慎买',
      hint: '网上清单里常见，但不建议给小婴儿用',
      items: [
        {
          name: '爽身粉',
          note: '粉末可能被吸入，新生儿不建议用；防痱靠勤换衣、保持干爽',
          tags: ['慎买'],
        },
        {
          name: '婴儿枕头 / 云片枕 / 定型枕',
          note: '1 岁以内睡觉不用枕头，睡眠区保持平整、没有软物',
          tags: ['慎买'],
        },
        {
          name: '护脐贴 / 肚脐贴',
          note: '脐带残端保持干燥透气即可，贴住反而容易闷湿，按医护指导护理',
          tags: ['慎买'],
        },
      ],
    },
  ],
};

export const CHECKLISTS = [HOSPITAL_BAG, BABY_PREP] as const;
