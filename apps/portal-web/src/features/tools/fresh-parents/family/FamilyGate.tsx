'use client';

import Link from 'next/link';
import { useEffect, useState, useRef } from 'react';
import { ArrowLeft, LockKeyhole, FileUp, ShieldCheck } from 'lucide-react';
import { readFamily, saveFamily, OwnerApiError } from '@/features/owner/api';
import { derive, parseBackup, seal, unlock, type Backup, type VaultKey } from './vault';
import { classify, totals, money } from './ledger';
import Planner from './Planner';
import { Ledger } from './ledger-view';
import { initial } from './model';
import { readStatementLink } from './open-statement';
import { reconcile } from './statement-update';
import type { StatementUpdate } from './vault';

type Stored = Awaited<ReturnType<typeof readFamily>>;
export type Session = { data: Backup; vault: VaultKey; version: number };

export default function FamilyGate() {
  const [update, setUpdate] = useState<StatementUpdate>();
  const [preview, setPreview] = useState(false);
  const link = useRef<Promise<StatementUpdate | undefined> | null>(null);
  const [saved, show] = useState<Stored>();
  const [session, open] = useState<Session>();
  const [pending, choose] = useState<Backup>();
  const [error, notify] = useState('');
  const [busy, wait] = useState(false);
  useEffect(() => {
    let alive = true;
    readFamily()
      .then(async (row) => {
        if (!Number.isSafeInteger(row.version) || row.version < 0 || (row.version === 0 ? row.box !== null : !row.box))
          throw Error();
        if (!alive) return;
        if (location.hash.startsWith('#expenses.')) {
          link.current ??= readStatementLink(location.hash);
          history.replaceState(history.state, '', location.pathname + location.search + '#expenses');
        }
        if (link.current) {
          try {
            const result = await link.current;
            if (!result) throw Error();
            if (alive) {
              setUpdate(result);
              setPreview(true);
            }
          } catch {
            if (alive) notify('未接收到本机账单，请保持原文件窗口开启，或使用 JSON 备份。');
          }
        }
        if (alive) show(row);
      })
      .catch(() => {
        if (alive) notify('暂时无法读取小家计划。请检查站长登录状态后重试。');
      });
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', resume);
    return () => {
      alive = false;
      window.removeEventListener('pageshow', resume);
    };
  }, []);
  if (session) return <Planner session={session} />;
  const first = saved?.version === 0;
  function togglePreview(value: boolean) {
    setPreview(value);
    window.scrollTo(0, 0);
  }
  if (preview && update) {
    return (
      <div className="wrap planner-body">
        <div className="statement-intro">
          <p>
            {first
              ? '已在本机打开账单，可直接查看和导出。设置家庭口令后即可编辑并跨设备同步。'
              : '当前展示的是本机文件中的账单。解锁后可合并到已有账本，保留家庭规划和手动修改。'}
          </p>
          <button className="link" onClick={() => togglePreview(false)}>
            {first ? '保存到小家计划' : '解锁小家计划'}
          </button>
        </div>
        <Ledger data={update.after} disabled={false} activate={() => togglePreview(false)} />
      </div>
    );
  }
  async function pick(file?: File) {
    choose(undefined);
    notify('');
    if (!file) return;
    wait(true);
    try {
      if (file.size > 1024 * 1024) throw Error();
      const data = parseBackup(await file.text());
      choose({ ...data, statement: reconcile(data.statement, update) });
    } catch {
      notify('文件无法导入，请选择完整的「小家计划」JSON 备份。');
    } finally {
      wait(false);
    }
  }
  async function enter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!saved || busy) return;
    const fields = new FormData(e.currentTarget);
    const secret = String(fields.get('secret') || '');
    let draft = pending;
    if (first && update && !draft) {
      const nick = String(fields.get('nick') || '').trim();
      const birth = String(fields.get('birth') || '');
      if (!nick || birth.length !== 10) {
        notify('请填写称呼和出生日期，或选择已有的家庭备份。');
        return;
      }
      draft = {
        format: 1,
        statement: update.after,
        plan: { family: { ...initial, nick, birth }, notes: [], checks: {}, extra: [], events: [] },
      };
    }
    if (first && (!draft || secret.trim().length < 12 || secret !== fields.get('repeat'))) {
      notify('请准备好家庭资料并输入两次相同的口令，至少 12 个字符。');
      return;
    }
    wait(true);
    notify('');
    try {
      if (!window.crypto?.subtle) {
        notify('请通过 HTTPS 打开网站。');
        return;
      }
      if (saved.box) {
        const result = await unlock(saved.box, secret);
        const previous = result.data.statement;
        const statement = reconcile(previous, update);
        if (update && statement === previous && !previous.edition) {
          notify('原账本与文件记录不匹配，已停止合并。可返回普通入口解锁后再上传文件。');
          return;
        }
        if (statement !== previous) {
          const data = { ...result.data, statement };
          const version = (await saveFamily(await seal(data, result.vault), saved.version)).version;
          open({ data, vault: result.vault, version });
        } else open({ ...result, version: saved.version });
      } else if (first && draft) {
        const vault = await derive(secret);
        const { version } = await saveFamily(await seal(draft, vault), 0);
        choose(undefined);
        open({ vault, data: draft, version });
      }
    } catch (error) {
      notify(
        error instanceof OwnerApiError && error.status === 409
          ? '其他设备已更新，请重新打开本机文件后解锁。'
          : error instanceof OwnerApiError
            ? '同步未确认，请检查站长登录状态和网络后重试。'
            : first
              ? '保存未确认，请刷新后检查。原文件仍可使用。'
              : '解锁失败，请检查口令及备份完整性。',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="vault">
      <section className="vault-sheet">
        <Link className="link" href="/tools/fresh-parents">
          <ArrowLeft />
          新手父母
        </Link>
        <div className="vault-image" role="presentation" />
        <h1>小家计划</h1>
        {update && (
          <button className="link" disabled={busy} onClick={() => togglePreview(true)}>
            返回查看账单
          </button>
        )}
        {!saved ? (
          !error && <p role="status">正在读取…</p>
        ) : (
          <form onSubmit={enter}>
            {first ? (
              <>
                <p>
                  {update
                    ? '已载入本机文件中的费用。可选用原家庭备份合并，或填写下方资料新建规划。'
                    : '首次使用，请导入家庭规划与住院账本。浏览器会先加密，再同步到站长服务器。'}
                </p>
                <label className="pick">
                  <FileUp />
                  上传文件 · 小家计划 JSON 备份
                  <input
                    type="file"
                    accept=".json,application/json"
                    disabled={busy}
                    onChange={(e) => pick(e.target.files?.[0])}
                  />
                </label>
                {update && !pending && (
                  <>
                    <label>
                      宝宝称呼
                      <input required name="nick" maxLength={100} />
                    </label>
                    <label>
                      出生日期
                      <input required name="birth" type="date" max="9999-12-31" />
                    </label>
                  </>
                )}
                {pending && (
                  <p className="hint" role="status">
                    已读取家庭规划、{pending.statement.charges.length} 条住院清单和 {pending.statement.orders.length}{' '}
                    笔交易。计入合计 ¥{money(totals(classify(pending.statement, pending.plan.mealChoices)).total)}。
                  </p>
                )}
              </>
            ) : (
              <p>
                {update
                  ? '输入家庭口令，合并新清单并加密同步。已合并过的版本不会重复追加。解锁后也可上传 JSON 账本。'
                  : '输入家庭口令，在这台设备上打开规划和住院账本。'}
              </p>
            )}
            <label>
              {first ? '设置家庭口令' : '家庭口令'}
              <input
                name="secret"
                type="password"
                autoComplete={first ? 'new-password' : 'current-password'}
                placeholder={first ? '至少 12 个字符' : '请输入口令'}
                required
                maxLength={256}
              />
            </label>
            {first && (
              <>
                <label>
                  再次输入家庭口令
                  <input type="password" name="repeat" autoComplete="new-password" required maxLength={256} />
                </label>
                <p className="hint">
                  请使用与站长密码不同的口令并妥善保存。口令无法找回。原备份含明文，请勿上传到公开仓库。
                </p>
              </>
            )}
            <button className="primary" disabled={busy || (first && !pending && !update)}>
              {first ? <ShieldCheck /> : <LockKeyhole />}
              {busy ? '处理中…' : first ? '加密并导入' : update ? '解锁并合并账单' : '解锁小家计划'}
            </button>
          </form>
        )}
        {error && (
          <div role="alert">
            <p>{error}</p>
            <button className="link" onClick={() => window.location.reload()}>
              刷新页面
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
