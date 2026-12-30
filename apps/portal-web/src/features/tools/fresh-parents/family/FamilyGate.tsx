'use client';

import { useEffect, useState } from 'react';
import { readFamily, OwnerApiError } from '@/features/owner/api';
import { handbookSchema, validateFamily, type Backup, type Handbook } from './data';
import Planner from './Planner';

export type Session = { data: Backup; handbook: Handbook; version: number };

export default function FamilyGate() {
  const [session, open] = useState<Session>();
  const [error, notify] = useState('');

  useEffect(() => {
    let alive = true;
    readFamily()
      .then(({ data, version, handbook }) => {
        if (!alive) return;
        if (!Number.isSafeInteger(version) || version < 0) throw Error();
        const record = validateFamily(data);
        open({ data: record, version, handbook: record.handbook ?? handbookSchema.parse(handbook) });
      })
      .catch((err) => {
        if (!alive) return;
        notify(
          err instanceof OwnerApiError && err.status === 401
            ? '站长登录已过期，请重新登录。'
            : '暂时无法读取家庭资料，请检查网络和服务端资料后重试。',
        );
      });
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', resume);
    return () => {
      alive = false;
      window.removeEventListener('pageshow', resume);
    };
  }, []);

  if (session) return <Planner session={session} />;
  if (!error) return <p role="status">正在读取小家计划…</p>;
  return (
    <section className="panel" role="alert">
      <p>{error}</p>
      <button className="link" onClick={() => window.location.reload()}>
        重新加载
      </button>
    </section>
  );
}
