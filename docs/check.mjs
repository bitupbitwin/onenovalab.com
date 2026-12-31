// Run from a Git worktree with Node.js. No dependencies or network access.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(join(cwd, path), 'utf8');
const files = execFileSync('git', ['ls-files', '-c', '-o', '--exclude-standard', '-z'], { cwd })
  .toString().split('\0').filter(Boolean);
const known = new Set(files);
for (const name of files) {
  for (let parent = posix.dirname(name); parent !== '.'; parent = posix.dirname(parent)) {
    known.add(parent);
  }
}
const errors = [];
const check = (ok, message) => { if (!ok) errors.push(message); };
const docs = files.filter(name => name === 'services/stock-worker/README.md' || /^(?:[^/]+|(?:docs|\.github)\/.+)\.md$/i.test(name));
const required = ['README.md', 'AGENTS.md', 'docs/README.md', 'docs/DEVELOPMENT.md',
  'docs/HANDOFF.md', 'docs/PROGRESS.md', 'docs/prd/family.md', 'docs/templates/handoff.md'];
for (const name of required) check(known.has(name), 'Missing entry document: ' + name);

// Local inline links only. Ignore fenced examples, external URLs and fragment IDs.
let links = 0;
for (const name of docs) {
  let fence;
  const lines = read(name).split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker.startsWith(fence)) fence = undefined;
      continue;
    }
    if (fence) continue;
    for (const match of line.matchAll(/\]\(([^\s)]+)(?:\s+"[^"]*")?\)/g)) {
      const target = match[1].split(/[?#]/)[0];
      if (!target || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(target)) continue;
      const location = name + ':' + (index + 1);
      try {
        const url = decodeURIComponent(target);
        const dest = posix.join(url.startsWith('/') ? '.' : posix.dirname(name), url).replace(/\/$/, '');
        check(known.has(dest), location + ' broken link: ' + target);
        links++;
      } catch {
        errors.push(location + ' invalid URL: ' + target);
      }
    }
  }
}

const adr = read('docs/adr/README.md');
const records = files.filter(name => /^docs\/adr\/\d{4}-.*\.md$/.test(name)).sort();
records.forEach((file, i) => {
  const name = posix.basename(file);
  check(Number(name.slice(0, 4)) === i + 1, 'ADR numbering: ' + name);
  check(adr.includes('(./' + name + ')') || adr.includes('(' + name + ')'), 'ADR index: ' + name);
});

const root = JSON.parse(read('package.json'));
const web = JSON.parse(read('apps/portal-web/package.json'));
const node = read('.node-version').trim();
check(node === read('.nvmrc').trim() && node === root.engines.node, 'Node version files disagree');
check(read('apps/portal-web/Dockerfile').includes('ARG NODE_VERSION=' + node + '-alpine'), 'Node image mismatch');
check(root.packageManager === 'pnpm@' + root.engines.pnpm, 'pnpm version mismatch');
const matrix = read('docs/technology-version-matrix.md');
const entries = [
  ['Node.js（真源）', node], ['pnpm', root.engines.pnpm], ['.NET SDK', JSON.parse(read('global.json')).sdk.version],
  ['Next.js', web.dependencies.next], ['React / React DOM', web.dependencies.react],
  ['TypeScript', web.devDependencies.typescript], ['Tailwind CSS', web.devDependencies.tailwindcss],
  ['lucide-react', web.dependencies['lucide-react']], ['marked', web.dependencies.marked],
];
for (const [label, version] of entries) {
  check(version && matrix.includes('| ' + label + ' | **' + version + '** |'), 'Version matrix: ' + label);
}
// Compare literal directory entries without running or importing application code.
const registry = read('docs/product-registry.md').split('## 8. 人生场景')[1] ?? '';
const rows = new Map();
for (const row of registry.split('\n')) {
  if (!/^\| `[a-z0-9-]+` \|/.test(row)) continue;
  const [id, name, subtitle] = row.split('|').slice(1, 4).map(s => s.trim());
  const code = id.slice(1, -1);
  check(!rows.has(code), 'Repeated topic in registry: ' + code);
  rows.set(code, { name, subtitle });
}
const topics = new Set();
for (const [path, start] of [
  ['messages/zh-CN.ts', 'scenes: ['],
  ['features/space/catalog.ts', 'export const topics = ['],
]) {
  const source = read('apps/portal-web/src/' + path);
  const block = source.split(start, 2)[1]?.split(/^\s*\]/m, 1)[0] ?? '';
  const fields = /\bcode:\s*['"]([a-z0-9-]+)['"],\s*name:\s*['"]([^'"]+)['"],\s*subtitle:\s*['"]([^'"]+)['"]/g;
  const definitions = [...block.matchAll(fields)];
  check(definitions.length > 0 && definitions.length === (block.match(/\bcode:/g) ?? []).length,
    'Check topic declaration format in ' + path);
  for (const [, code, name, subtitle] of definitions) {
    check(!topics.has(code), 'Repeated topic in source: ' + code);
    topics.add(code);
    const row = rows.get(code);
    check(row?.name === name && row?.subtitle === subtitle, 'Topic registry mismatch: ' + code);
  }
}
for (const code of rows.keys()) check(topics.has(code), 'Topic missing from code: ' + code);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('OK: ' + docs.length + ' documents, ' + links + ' local links, ' +
    records.length + ' ADRs, ' + topics.size + ' topics, ' + entries.length + ' version rows.');
}
