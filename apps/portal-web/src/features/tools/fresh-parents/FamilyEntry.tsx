'use client';

import Link from 'next/link';
import { useOwner } from '@/features/owner/OwnerSession';
import { messages } from '@/messages/zh-CN';

export function FamilyEntry({ timeline = false }: { timeline?: boolean }) {
  const owner = useOwner();
  if (!owner) return null;
  const { family: title, familyHref } = messages.account.menu;
  if (timeline) {
    return (
      <div className="on-life-row">
        <span>仅自己</span>
        <ul className="on-life-tools">
          <li>
            <Link href={familyHref} prefetch={false}>
              {title}
            </Link>
          </li>
          <li>
            <Link href={familyHref + '#expenses'} prefetch={false}>
              住院账本
            </Link>
          </li>
        </ul>
      </div>
    );
  }
  return (
    <Link className="on-family-entry" href={familyHref} prefetch={false}>
      <strong>{title}</strong>
      <span>家庭规划、住院账本与出院手册</span>
      <span>仅站长可见 →</span>
    </Link>
  );
}
