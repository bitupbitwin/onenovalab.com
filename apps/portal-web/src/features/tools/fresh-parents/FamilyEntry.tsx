'use client';

import Link from 'next/link';
import { useOwner } from '@/features/owner/OwnerSession';
import { familyModules } from '@/features/space/catalog';

export function FamilyEntry() {
  const owner = useOwner();
  return (
    <div className="on-life-row">
      <span>相关模块</span>
      <ul className="on-life-tools">
        {familyModules.filter(m => m.id === 'welcome' || (owner && m.id === 'plan')).map(m =>
          <li key={m.id}><Link href={m.href} prefetch={false}>{m.title}{m.id === 'plan' && ' · 仅自己'}</Link></li>
        )}
      </ul>
    </div>
  );
}
