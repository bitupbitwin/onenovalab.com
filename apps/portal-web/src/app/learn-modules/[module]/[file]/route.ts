import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ownerLearnModules } from '@/features/learn/private-modules';
import { hasOwnerSession } from '@/features/owner/server-session';

export const dynamic = 'force-dynamic';

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};

export async function GET(_request: Request, { params }: { params: Promise<{ module: string; file: string }> }) {
  const { module: slug, file } = await params;
  const lesson = ownerLearnModules.find((item) => item.slug === slug);
  if (!lesson || !lesson.files.some((name) => name === file) || !(await hasOwnerSession())) {
    return new Response(null, { status: 404, headers });
  }

  const contents = await readFile(path.join(process.cwd(), 'private', 'learn-modules', lesson.slug, file), 'utf8');
  return new Response(contents, {
    headers: {
      ...headers,
      'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
    },
  });
}
