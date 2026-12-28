'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, LockKeyhole, FileUp, ShieldCheck } from 'lucide-react';
import { readFamily, saveFamily, OwnerApiError } from '@/features/owner/api';
import { derive, parseBackup, seal, unlock, type Backup, type VaultKey } from './vault';
import { classify, totals, money } from './ledger';
import Planner from './Planner';

type Stored = Awaited<ReturnType<typeof readFamily>>;
export type Session = { data: Backup; vault: VaultKey; version: number };

export default function FamilyGate() {
  const [saved, show] = useState<Stored>();
  const [session, open] = useState<Session>();
  const [pending, choose] = useState<Backup>();
  const [error, notify] = useState('');
  const [busy, wait] = useState(false);
  useEffect(() => {
    let alive = true;
    readFamily()
      .then((row) => {
        if (
          !Number.isSafeInteger(row.version) ||
          row.version < 0 ||
          (row.version === 0 ? row.box !== null : !row.box)
        )
          throw Error();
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
  async function pick(file?: File) {
    choose(undefined);
    notify('');
    if (!file) return;
    wait(true);
    try {
      if (file.size > 1024 * 1024) throw Error();
      choose(parseBackup(await file.text()));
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
    if (first && (!pending || secret.trim().length < 12 || secret !== fields.get('repeat'))) {
      notify('请选择备份，输入两次相同的口令，至少 12 个字符。');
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
        open({ ...result, version: saved.version });
      } else if (first && pending) {
        const vault = await derive(secret);
        const { version } = await saveFamily(await seal(pending, vault), 0);
        choose(undefined);
        open({ vault, data: pending, version });
      }
    } catch (error) {
      notify(
        error instanceof OwnerApiError && error.status === 409
          ? '其他设备已导入，请刷新后解锁。'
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
        {!saved ? (
          !error && <p role="status">正在读取…</p>
        ) : (
          <form onSubmit={enter}>
            {first ? (
              <>
                <p>首次使用，请导入家庭规划与住院账本。浏览器会先加密，再同步到站长服务器。</p>
                <label className="pick">
                  <FileUp />
                  选择私人备份
                  <input
                    type="file"
                    accept=".json,application/json"
                    disabled={busy}
                    onChange={(e) => pick(e.target.files?.[0])}
                  />
                </label>
                {pending && (
                  <p className="hint" role="status">
                    已读取家庭规划、{pending.statement.charges.length} 条住院清单和{' '}
                    {pending.statement.orders.length} 笔交易。计入合计 ¥
                    {money(totals(classify(pending.statement, pending.plan.mealChoices)).total)}。
                  </p>
                )}
              </>
            ) : (
              <p>输入家庭口令，在这台设备上打开规划和住院账本。</p>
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
                  <input
                    type="password"
                    name="repeat"
                    autoComplete="new-password"
                    required
                    maxLength={256}
                  />
                </label>
                <p className="hint">
                  请使用与站长密码不同的口令并妥善保存。口令无法找回。原备份含明文，请勿上传到公开仓库。
                </p>
              </>
            )}
            <button className="primary" disabled={busy || (first && !pending)}>
              {first ? <ShieldCheck /> : <LockKeyhole />}
              {busy ? '处理中…' : first ? '加密并导入' : '解锁小家计划'}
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
