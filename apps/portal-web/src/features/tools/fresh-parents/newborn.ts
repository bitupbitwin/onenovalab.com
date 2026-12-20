const sources = {
  who: ['世界卫生组织 · 母乳喂养', 'https://www.who.int/zh/health-topics/breastfeeding'],
  formula: ['美国疾控中心 · 配方奶冲调与保存', 'https://www.cdc.gov/infant-toddler-nutrition/formula-feeding/preparation-and-storage.html'],
  mixing: ['美国疾控中心 · 奶具与混匀方法', 'https://www.cdc.gov/hygiene/faq/index.html'],
  reflux: ['英国 NHS · 婴儿反流', 'https://www.nhs.uk/conditions/reflux-in-babies/'],
  sleep: ['英国 NHS · 婴儿安全睡眠', 'https://www.nhs.uk/baby/caring-for-a-newborn/sudden-infant-death-syndrome-sids/'],
  meconium: ['切斯特伯爵医院 · 新生儿照护', 'https://coch.nhs.uk/all-services/maternity-services/after-your-baby-is-born/caring-for-your-baby.aspx'],
  nappy: ['英国 NHS · 换尿布', 'https://www.nhs.uk/baby/caring-for-a-newborn/how-to-change-your-babys-nappy/'],
  cord: ['美国儿科学会 · 脐带护理', 'https://www.healthychildren.org/english/ages-stages/baby/bathing-skin-care/pages/umbilical-cord-care.aspx'],
  vaccines: ['国家卫健委 · 国家免疫规划疫苗儿童免疫程序及说明（PDF）', 'https://www.nhc.gov.cn/cms-search/downFiles/7559f978e6be4ec585a9a1fe0d9224f6.pdf'],
  checkup: ['国家卫健委 · 孕产期保健工作规范', 'https://www.nhc.gov.cn/wjw/gfxwj/201107/fb7e4645f9bf4d39bb343c020354623c.shtml'],
  bags: ['北京市卫健委 · 临产准备', 'https://wjw.beijing.gov.cn/bmfw_20143/jkzs/jksh/202407/t20240701_3733742.html'],
} as const;

function question(group: string, title: string, answer: string, ref: keyof typeof sources) {
  return { group, title, answer, source: sources[ref] };
}

// 短视频仅提供选题。资料链接随每条回答展示，独立于需审核的计分题库。
export const newbornQuestions = [
  question('喂养', '出生后什么时候第一次喂奶？',
    '妈妈和宝宝情况允许时，争取在出生后一小时内开始母乳喂养。需要观察、治疗或暂时分开时，请产房团队一起安排首次喂养。', 'who'),
  question('喂养', '多久吃一次奶，需要卡着时间吗？',
    '母乳喂养通常按需进行，白天和夜间都回应宝宝的饥饿信号。早产、特别嗜睡或已有喂养计划的宝宝，请向儿科确认是否需要定时唤醒。', 'who'),
  question('喂养', '吃完奶要一直侧卧防吐奶吗？',
    '清醒且有人看护时，可以把宝宝竖抱一会儿。准备睡觉时要放回平坦的睡眠面，仰卧入睡。即使有反流，也不要用侧卧或垫高床头来防吐奶。', 'reflux'),
  question('喂养', '冲奶粉都用 45℃ 的水吗？',
    '不能把入口温度当成冲调水温。粉状配方奶并非无菌，未满两个月、早产或免疫力低下的宝宝需要额外防护。住院时请医护按产品说明和宝宝情况示范安全冲调，喂前确认奶液已冷却到温而不烫。', 'formula'),
  question('喂养', '冲好后只能搓奶瓶，不能摇吗？',
    '按说明量好水和奶粉，盖紧瓶盖后轻旋或摇动奶瓶，直到混匀。不要把手指伸进奶液搅拌，也不用拘泥于某个方向。', 'mixing'),
  question('喂养', '奶粉开罐后多久用完？',
    '在罐盖记下开封日期，按包装标注的开封期限使用，很多产品约为一个月。已经冲好的奶另算，宝宝喝剩的奶应丢弃。', 'formula'),
  question('日常照护', '怎么判断宝宝冷热？摸手脚准吗？',
    '可摸胸口或后颈，看看是否过热、出汗。手脚偏凉不能单独作为加衣依据。怀疑发热时应测体温，及时联系医护。', 'sleep'),
  question('日常照护', '新生儿睡觉要轮流左右侧睡吗？',
    '每次小睡和夜间睡觉都仰卧放下。用独立、坚实、平坦的婴儿床垫，睡眠区不放枕头、毛绒玩具或固定睡姿的垫子。', 'sleep'),
  question('日常照护', '出生后多久排胎便？',
    '记录第一次黑绿色胎便的时间。如果出生满 24 小时还没有排胎便，立即联系医护评估。有其他异常时随时求助，不必等到满一天。', 'meconium'),
  question('日常照护', '纸尿裤需要两三个小时才换一次吗？',
    '经常检查，发现尿湿或有大便就尽快更换，不必等到固定时间。换之前先把清洁用品放在伸手能拿到的地方。', 'nappy'),
  question('日常照护', '脐带残端多久脱落？',
    '保持清洁干燥，让它自然脱落。满三周仍未脱落要请儿科检查。出现周围皮肤发红、恶臭分泌物或持续出血，及时就医。', 'cord'),
  question('接种与复查', '出院前要核对哪两种疫苗？',
    '按中国国家免疫规划，核对首剂乙肝疫苗和卡介苗。乙肝疫苗首剂通常在出生后 24 小时内接种，卡介苗在出生时安排。具体时机由接种医生评估，如有暂缓，记下补种时间和地点。', 'vaccines'),
  question('接种与复查', '产后只要等到第 42 天复查吗？',
    '产后 42 天有母婴健康检查，之前还有产后访视。出院时先确认访视安排、复查地点和联系方式。出现不适要及时就医。', 'checkup'),
  question('分袋交接', '陪护人进产房前先拿哪几袋？',
    '证件随身带。先递妈妈产房袋，再按医护要求交宝宝第一套衣物和包被。住院用品和生活用品留在病房。医院如果统一提供衣物，就在清单上选「不用带」。', 'bags'),
  question('分袋交接', '担心拿错物品或认错宝宝，标签写在哪里？',
    '把标签贴在收纳袋上，按病区要求标注衣物。涉及宝宝身份，请医护当面核对院方标识。不要自行在新生儿皮肤上画记号。', 'bags'),
  question('分袋交接', '医院给的数量和网上不同，要买两份吗？',
    '先核对本院要求。比如总共要两套衣服、两条包被，可以各拿一份放产房袋，其余放住院袋。奶具、收腹带、冷敷用品也先问清是否需要和如何使用。', 'bags'),
];
