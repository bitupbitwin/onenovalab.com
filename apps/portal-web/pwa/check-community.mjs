// Production-only check. Inspect the output, not just the rendered UI or route list.
import { join } from 'node:path';
import { readdir, readFile } from 'node:fs/promises';

export async function checkCommunity(paths) {
  const markers = ['sh-xiaohe', 'xu-laozhou', 'su-ayuan', 'hz-linxiaobei',
    '慢跑的老周', '林小北', 'story-hospital-six-days', 'question-appliance-budget'];
  for (const root of ['.next/static', '.next/server']) {
    for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const name = join(entry.parentPath, entry.name);
      if (!/\.(?:js|html|rsc|json|map|txt)$/.test(name)) continue;
      const text = await readFile(name, 'utf8');
      if (markers.some(marker => text.includes(marker))) {
        throw Error('Community demo fixture in production: ' + name);
      }
    }
  }
  if ([...paths].some(url => /^\/(?:people|questions|community)(?:\/|$)/.test(url))) {
    throw Error('Unexpected community route in offline kit');
  }
  const home = await readFile('.next/server/app/index.html', 'utf8');
  const manifest = JSON.parse(await readFile('.next/prerender-manifest.json', 'utf8'));
  if (!home.includes('href="/life/new-home"') || home.includes('href="/tools/appliances"') ||
      !manifest.routes['/life/new-home']) throw Error('Invalid appliance checklist link');
  console.log('Production community assets, offline paths and appliance link checked.');
}
