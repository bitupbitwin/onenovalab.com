import type { Metadata } from 'next';
import { messages } from '@/messages/zh-CN';
import { Resume } from '@/features/resume/Resume';
import './resume.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: messages.resume.title,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function ResumePage() {
  return <Resume />;
}
