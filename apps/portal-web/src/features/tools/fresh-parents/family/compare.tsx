import Image from 'next/image';
import { useState } from 'react';
import { compute, type Plan, districts, short } from './model';
import { SlidersHorizontal, BookOpen, PencilLine } from 'lucide-react';
export default function Compare({
  plan,
  edit,
  refs,
}: {
  plan: Plan;
  edit: () => void;
  refs: () => void;
}) {
  const f = plan.family,
    m = compute(plan);
  const [target, pick] = useState(m.own && !m.buying ? f.area : f.target),
    [living, move] = useState(f.live);
  const [mode, select] = useState(0);
  const temp = { ...f, live: living, intent: living };
  const scenarios = (
    [
      ['随母 · ' + short(f.mom), f.mom, f.mt, '母亲'],
      ['随父 · ' + short(f.dad), f.dad, f.dt, '父亲'],
    ] as const
  ).map(([name, area, type, who]) => {
    const post = compute({ ...plan, family: { ...temp, reg: '已落户', ct: type, child: area } });
    const reg = m.registered
      ? '宝宝已落户，这是变更户籍的假设情景。需先向派出所确认迁入条件。'
      : m.both
        ? '双方均为社区公共户。需到实住地' + living + '核对随' + who + '申报的具体地址。'
        : who +
          '户别' +
          (type === '待核实'
            ? '待核实。若双方均为社区公共户，需按实际居住地核对申报地址。'
            : '为' + type + '。先向' + area + '派出所确认该户能否接受出生登记。');
    return [
      m.both ? name.split(' · ')[0] + '申报 · ' + short(living) : name,
      reg,
      m.both
        ? compute({ ...plan, family: { ...temp, reg: '已落户', ct: type, child: living } }).schoolInfo
        : post.schoolInfo,
      m.both
        ? '父母原户籍区仅供核对。两条路径都需看实住地址对应的社区公共户及统筹规则。'
        : area !== living
          ? '若实际落户在' + area + '，与' + living + '跨区。核对人户分离与居住登记要求。'
          : '同区仍需核查户口与住宅是否在同一地址，公共户另查统筹规则。',
      '父母户籍凭证、出生医学证明、居住证明。',
    ];
  });
  const now = [
    '购房前 · ' + short(living),
    '按' +
      living +
      '居住、未使用目标房产模拟。' +
      (living === f.live ? m.regInfo : '搬家时先核对社区公共户迁移要求。'),
    compute({ ...plan, family: temp }).schoolInfo,
    '具体入学途径取决于户别、门牌和当年招生安排。',
    '户籍凭证、居住证明、租赁备案材料（如适用）。',
  ];
  const beforeMove = [
    '已购房 · 未迁户',
    '假设房产在' +
      target +
      '，仍住' +
      living +
      '，保留现有户籍。购房和迁户需分别确认。' +
      m.publicReminder,
    target === living
      ? '有房且同区，仍需核对产权人、户主和实际门牌是否一致。'
      : '房产和实住跨区。先查目标区是否受理、现住区能否按居住地申请。',
    m.districtTip(target),
    '产权资料、实际居住证明、原户口迁出安排。',
  ];
  const after = [
    '迁居并落户 · ' + short(target),
    '假设已取得产权、全家搬入并完成迁户。先核对' + target + '迁入条件和手续。',
    '可按人户一致方向核对资格。满足门牌、户主和产权等条件后仍需看当年计划与排序。',
    m.districtTip(target),
    '不动产权证、更新后的户籍凭证、亲属关系及入住证明（按需）。',
  ];
  const cols = mode ? [now, beforeMove, after] : [...scenarios, after];
  const heads = ['', '户口办理', '入学路径', '学区与排序', '备查材料'];
  return (
    <>
      <section className="panel simul">
        <div className="sectionhead">
          <h2>
            <SlidersHorizontal />
            模拟条件
          </h2>
          <button className="link" onClick={edit}>
            <PencilLine />
            编辑家庭信息
          </button>
        </div>
        <div className="fields">
          {[living, target].map((v, i) => (
            <label key={i}>
              {i ? '模拟购房区' : '模拟居住区'}
              <select value={v} onChange={(e) => (i ? pick : move)(e.target.value)}>
                {districts.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p className="hint">模拟不会修改家庭资料。以下均为可能影响，需按实际门牌和办理当年规则复核。</p>
      </section>
      <div className="tabs standalone">
        {['随父或随母', '购房前后'].map((s, i) => (
          <button key={i} className={mode === i ? 'on' : ''} onClick={() => select(i)}>
            {s}
          </button>
        ))}
      </div>
      <div className="compare">
        {cols.map((col, i) => (
          <section className="panel" key={i}>
            <div className="sectionhead">
              <Image
                width={84}
                height={84}
                unoptimized
                src={'/family-assets/icon' + (mode || i === 2 ? 2 : 1) + '.webp'}
                alt=""
              />
              <h2>{col[0]}</h2>
            </div>
            {col.slice(1).map((val, j) => (
              <div className="block" key={j}>
                <h3>{heads[j + 1]}</h3>
                <p>{val}</p>
              </div>
            ))}
          </section>
        ))}
      </div>
      <button className="outlined" onClick={refs}>
        <BookOpen />
        查看政策依据
      </button>
    </>
  );
}
