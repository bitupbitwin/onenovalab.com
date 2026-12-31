import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkBaseline } from './check-baseline.mjs';

test('用独立仓库检查工作副本，只模拟 GitHub 的远端响应', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'main-check-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  git('remote', 'add', 'origin', 'git@github.com:bitupbitwin/onenovalab.com.git');
  const commit = name => {
    git('commit', '--no-gpg-sign', '--allow-empty', '-m', name);
    return git('rev-parse', 'HEAD');
  };
  const first = commit('first');
  const second = commit('second');
  const verify = (remote, code, pattern) => {
    const lines = [];
    const result = checkBaseline((...args) => {
      if (args[0] !== 'ls-remote') return git(...args);
      assert.deepEqual(args.slice(1), ['--exit-code', '--refs', 'origin', 'refs/heads/main']);
      if (!remote) throw new Error('private-value');
      return remote + '\trefs/heads/main';
    }, line => lines.push(line));
    assert.equal(result, code);
    assert.match(lines.join('\n'), pattern);
    assert.doesNotMatch(lines.join('\n'), /private-value/);
  };
  verify(second, 0, /一致/);
  verify(first, 1, /本地独有 1，main 独有 0/);
  git('switch', '-c', 'topic', first);
  git('update-ref', 'refs/remotes/origin/main', first);
  verify(second, 1, /落后/);
  verify(null, 2, /未核实/);
  verify('0'.repeat(40), 2, /提交关系/);
  assert.equal(git('rev-parse', 'origin/main'), first);
  const topic = commit('topic');
  verify(first, 0, /已包含/);
  verify(second, 1, /分叉/);
  writeFileSync(join(cwd, 'draft'), 'private-value');
  verify(topic, 1, /工作区有差异/);
  git('add', 'draft');
  verify(first, 1, /工作区有改动/);
  assert.equal(git('status', '--porcelain'), 'A  draft');
  assert.equal(readFileSync(join(cwd, 'draft'), 'utf8'), 'private-value');
  git('remote', 'set-url', 'origin', 'https://github.com/other/onenovalab.com.git');
  verify(topic, 2, /不匹配/);
});
