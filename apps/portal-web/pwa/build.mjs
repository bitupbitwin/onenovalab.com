import { checkCommunity } from './check-community.mjs';
import { readFile, writeFile } from 'node:fs/promises';

// Build from static public pages only. Never include the whole Next output or RSC payloads.
const pages = ['/', '/my', '/life/new-home', '/life/model-y', '/tools/fresh-parents', '/tools/mealie'];
const paths = new Set([
  ...pages, '/manifest.webmanifest', '/pwa/offline.html', '/favicon.svg', '/images/beian-psb.png',
  '/pwa/icon-192.png', '/pwa/icon-512.png', '/pwa/maskable.png', '/pwa/apple.png',
  ...['sunday', 'welcome', 'nest', 'drive', 'parents'].map(name => '/images/home/' + name + '.svg'),
  ...['lake', 'hills', 'baby', 'house', 'run', 'car', 'washer', 'laptop', 'tools', 'downloads',
    'model-y', 'kitchen', 'runner', 'desk', 'chat', 'diary'].map(name => '/images/home/' + name + '.webp'),
  '/tools-static/local-tools.css',
  ...['index.html', 'app.js', 'model.js', 'recipes.js', 'menu.css'].map(name => '/tools-static/mealie/' + name),
]);
for (const path of pages) {
  const html = await readFile('.next/server/app' + (path === '/' ? '/index' : path) + '.html', 'utf8');
  const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)];
  if (!assets.length) throw Error('Missing Next assets for ' + path);
  for (const [, url] of assets) paths.add(url);
}
if (process.env.NEXT_PUBLIC_SITE_ENV === 'production') await checkCommunity(paths);
const version = (await readFile('.next/BUILD_ID', 'utf8')).trim();
const template = await readFile('pwa/worker.js', 'utf8');
await writeFile('public/sw.js', template.replace('/* BUILD */null', JSON.stringify({ version, paths: [...paths] })));
console.log('Offline kit:', paths.size, 'public files');
