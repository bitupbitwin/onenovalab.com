import { compute, fmt, today, sources, type Plan } from './model';

export function projectBrief(plan: Plan, url: string, detailed = false, stamp = today()) {
  const f = plan.family,
    m = compute(plan);
  const base = detailed
    ? m
    : compute({
        ...plan,
        family: {
          ...f,
          street: '',
          station: '',
          dadHint: '',
          momHint: '',
          estate: '',
          address: '',
          budget: '',
        },
      });
  const lines: string[] = [];
  function section(title: string, items: string[]) {
    if (items.length) lines.push('', '## ' + title, '', ...items);
  }
  const item = (s: string) => '- ' + s;
  const clean = (s: string) =>
    s
      .replace(/[\r\n]+/g, ' ')
      .replace(/[<>]/g, (c) => (c === '<' ? '＜' : '＞'))
      .trim();
  lines.push(
    '# 小家计划 · ' + clean(f.nick) + '的成长规划',
    '',
    '上海家庭规划　｜　' + stamp + '　｜　[打开私人网站](' + url + ')',
    '',
    base.summary,
  );
  section(
    '已确认信息',
    base.facts.map((s) => item(clean(s))),
  );
  section('当前安排', [
    item(
      '出生登记' +
        (m.registered ? '已办妥' : f.reg) +
        (m.registered
          ? ''
          : f.choice === '尚未决定'
            ? '，随父或随母尚未决定'
            : '，考虑' + f.choice + '申报') +
        '。',
    ),
    item(
      f.intent === '未确定'
        ? '入学区尚未确定，暂按实际居住区查看招生信息。'
        : '意向入学区为' + f.intent + '。',
    ),
    item(
      m.buying
        ? '购房计划（' + f.buy + '）　·　' + f.target + (detailed ? clean(f.estate) : '')
        : '暂无购房计划。',
    ),
    ...(f.home === '租住' ? [item('租赁合同备案　·　' + f.lease)] : []),
  ]);
  section(
    '待核实信息',
    base.questions
      .filter((q) => detailed || !f.station || !q.includes('哪个派出所管辖'))
      .map((s) => item(clean(s))),
  );
  if (detailed && m.parentChecks.length)
    section(
      '户籍核实线索',
      m.parentChecks.map((s) => item(clean(s))),
    );
  section(
    '时间线',
    m.steps
      .filter((s) => detailed || s.tab !== -1)
      .map((s) => item([s.date, clean(s.title), s.status].join('　·　'))),
  );
  lines.push(
    '',
    '未手动指定的入园、入学月份按当年 8 月 31 日（含）满 3 周岁、6 周岁估算。实际以当年招生公告为准。',
  );
  section(
    '可能影响',
    [base.regInfo, base.buyInfo, base.schoolInfo, ...base.warnings].map((s) => item(clean(s))),
  );
  const visible = m.tasks.filter((t) => detailed || t.group !== '自定义');
  section(
    '行动清单',
    visible.map(
      (t) =>
        '- [' +
        (plan.checks[t.id] ? 'x' : ' ') +
        '] ' +
        clean(t.title) +
        (t.date ? '　·　' + fmt(t.date) : '') +
        (detailed && t.group === '自定义' && t.detail ? '　·　' + clean(t.detail) : ''),
    ),
  );
  if (!m.registered) section('出生登记备查材料', m.birthDocs.map(item));
  if (detailed)
    section(
      '家庭备注',
      plan.notes.map((n) =>
        item(
          [n.date, '〔' + n.status + '〕', n.title, n.group, n.body]
            .map(clean)
            .filter(Boolean)
            .join('　'),
        ),
      ),
    );
  const links = new Set([0, 10, 2, 7, ...m.gardenSources, ...m.tasks.flatMap((t) => t.source)]);
  section(
    '可查阅的官方资料',
    Array.from(links, (i) => item('[' + sources[i]![0] + '](' + sources[i]![2] + ')')),
  );
  section('后续更新', [
    '本文件是一份静态记录。更新家庭资料后，在网站的「我的家庭」中选择「导出项目摘要」，可重新生成一份。网站后续修改不会自动写入聊天。',
    '',
    '继续讨论时，请区分已确认信息、待核实信息和可能影响。地址线索不能单独证明户别，购房也不保证对口入学。具体办理要求请以公安窗口和当年教育部门公告为准。',
  ]);
  return lines.join('\n') + '\n';
}
