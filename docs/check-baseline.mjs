// Read-only preflight. Run at the root of the working copy to be checked.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const origin = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)bitupbitwin\/onenovalab\.com(?:\.git)?\/?$/i;

function git(...args) {
  return execFileSync('git', args, {
    encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1' },
  }).trim();
}

export function checkBaseline(run = git, log = console.log) {
  let stage = '本地仓库或 origin';
  try {
    const url = run('remote', 'get-url', 'origin');
    if (!origin.test(url)) {
      log('未核实。origin 与 bitupbitwin/onenovalab.com 的标准 GitHub 地址不匹配，请人工核对。');
      return 2;
    }
    const head = run('rev-parse', '--verify', 'HEAD');
    const branch = run('branch', '--show-current') || '(detached HEAD)';
    const dirty = !!run('status', '--porcelain=v1', '--untracked-files=normal', '--ignore-submodules=none');
    log(`本地 ${branch}  HEAD ${head}  工作区${dirty ? '有改动，请保留' : '干净'}`);

    stage = 'GitHub main，检查网络、凭据或证书';
    const result = run('ls-remote', '--exit-code', '--refs', 'origin', 'refs/heads/main');
    const main = /^([0-9a-f]{40})\trefs\/heads\/main$/.exec(result)?.[1];
    if (!main) throw new Error();
    log('GitHub bitupbitwin/onenovalab.com main ' + main);
    if (head === main) {
      log(dirty ? '提交相同，工作区有差异。' : '当前工作副本与 GitHub main 一致。');
      return dirty ? 1 : 0;
    }

    // Remote objects can be absent in a stale or shallow clone. Never use cached refs as fallback.
    stage = '提交关系，请在授权范围内 fetch 后重试，浅克隆需补齐历史';
    run('merge-base', head, main);
    const counts = run('rev-list', '--left-right', '--count', head + '...' + main);
    const [ahead, behind] = counts.split(/\s+/).map(Number);
    if (run('rev-parse', '--is-shallow-repository') === 'true' && ahead && behind) {
      log('浅克隆且两端都有独有提交。请通过 GitHub 比较完整历史。');
      return 2;
    }
    log(`本地独有 ${ahead}，main 独有 ${behind}。`);
    if (!behind) {
      log('已包含当前 main，另有本地提交。');
      return dirty || branch === 'main' ? 1 : 0;
    }
    log(ahead ? '历史已分叉，保留双方工作。' : '当前版本落后，请先读取 main 上的规则。');
    return 1;
  } catch {
    // Git errors may contain credentials, remote URLs, or private filenames.
    log('未核实。请核对 ' + stage + '。参见 docs/HANDOFF.md。');
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = checkBaseline();
}
