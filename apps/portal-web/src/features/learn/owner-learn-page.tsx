import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasOwnerSession } from '@/features/owner/server-session';
import { ModuleFrame } from './ModuleFrame';
import { ownerLearnModules } from './private-modules';

export function ownerLearnPage(slug: (typeof ownerLearnModules)[number]['slug']) {
  const lesson = ownerLearnModules.find((item) => item.slug === slug)!;

  async function generateMetadata(): Promise<Metadata> {
    if (!(await hasOwnerSession())) notFound();
    return { title: lesson.title, description: lesson.blurb, robots: { index: false, follow: false } };
  }

  async function Page() {
    if (!(await hasOwnerSession())) notFound();
    return <ModuleFrame module={lesson} />;
  }

  return { Page, generateMetadata };
}
