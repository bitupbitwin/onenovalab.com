'use client';

import { personas } from '@/features/community/rehearsal';
import { useDemo } from './DemoProvider';
import { Avatar } from '@/features/community/Avatar';

export function DemoSwitch() {
  const demo = useDemo();
  if (!demo.enabled) return null;
  return <section className="community-demo-bar" aria-label="虚拟用户彩排控制">
    <div className="community-demo-copy">
      <strong>虚拟用户彩排</strong>
      <span>人物与内容均为虚构；操作只保存在当前浏览器，不会发布。</span>
    </div>
    <div className="community-demo-actors" role="group" aria-label="切换演示身份">
      <button type="button" aria-pressed={demo.state.activePersonaId === 'visitor'} onClick={() => demo.switchPersona('visitor')} disabled={!demo.ready}>
        <span className="community-visitor-icon" aria-hidden="true">访</span>普通访客
      </button>
      {personas.map(persona => <button key={persona.id} type="button" aria-pressed={demo.state.activePersonaId === persona.id}
        onClick={() => demo.switchPersona(persona.id)} disabled={!demo.ready}>
        <Avatar authorId={persona.id} small />{persona.nickname}
      </button>)}
    </div>
    <button className="community-demo-reset" type="button" disabled={!demo.ready && !demo.error} onClick={() => {
      if (confirm('只恢复虚拟人物、演示内容和互动到初始状态？真实手记、真实收藏、常用模块和家庭资料不会改变。')) demo.reset();
    }}>恢复初始演示</button>
    {demo.error && <p role="alert">{demo.error}</p>}
  </section>;
}
