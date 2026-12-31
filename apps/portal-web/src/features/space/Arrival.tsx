'use client';

import Link from 'next/link';
import { arrivalStages, modulesFor, parentTabs, welcome, type ParentTab } from './catalog';
import { ModuleGrid, PinError, ShareLink } from './Modules';
import { usePins } from './usePins';

export function Arrival({ open }: { open: (id: ParentTab) => void }) {
  const pins = usePins();
  const saved = pins.items.some(m => m.id === welcome.id);
  return <div className="space-page arrival">
    <div className="space-crumb">
      <Link href="/topics/family">← 学做爸妈</Link>
      <span><ShareLink /><Link href="/my">我的常用</Link></span>
    </div>
    <header className="space-hero space-family">
      <div><h1>{welcome.title}</h1><p>从备好待产包到接宝宝回家</p></div>
      <button type="button" aria-pressed={saved} disabled={pins.disabled} onClick={() => pins.toggle(welcome.id)}>
        {saved ? '✓ 已加入我的常用' : '＋ 添加整个模块'}
      </button>
    </header>
    <PinError pins={pins} />
    <div className="arrival-stages">
      {arrivalStages.map((stage, i) => (
        <section key={stage.title}>
          <h2><span aria-hidden>0{i + 1}</span>{stage.title}</h2>
          <ModuleGrid items={modulesFor(stage.ids)} pins={pins} onOpen={m => {
            const tab = parentTabs.find(t => t.id === m.id);
            if (tab) open(tab.id);
            else window.location.assign(m.href);
          }} />
        </section>
      ))}
    </div>
    <p className="space-caption">清单勾选、住院记录和出院总结只存本机。{pins.owner && '带锁的账本和手册仅自己可见，随站长账号同步。'}</p>
    <div className="space-title"><h2>照护与学习</h2><Link href="/products?scene=family">更多工具 →</Link></div>
    <ModuleGrid items={modulesFor(['faq', 'quiz'])} pins={pins} onOpen={m => open(m.id === 'quiz' ? 'quiz' : 'faq')} />
  </div>;
}
