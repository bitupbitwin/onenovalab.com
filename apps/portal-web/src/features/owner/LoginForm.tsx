'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { getSession, login, logout, OwnerApiError } from './api';

const text = messages.account;

type State = 'checking' | 'signed-out' | 'signed-in';

function describe(error: unknown): string {
  const code = error instanceof OwnerApiError ? error.code : 'network';
  return code in text.errors ? text.errors[code as keyof typeof text.errors] : text.errors.network;
}

/** 站长登录（ADR-0019）：只有一个密码框，没有用户名，也没有注册入口。 */
export function LoginForm() {
  const [state, setState] = useState<State>('checking');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getSession()
      .then((s) => setState(s.authenticated ? 'signed-in' : 'signed-out'))
      .catch(() => setState('signed-out'));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(password);
      setPassword('');
      setState('signed-in');
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await logout();
    } catch {
      // 会话已失效也算退出成功
    }
    setBusy(false);
    setState('signed-out');
  }

  if (state === 'checking') {
    return <p className="text-muted mt-8 text-sm">{text.checking}</p>;
  }

  if (state === 'signed-in') {
    return (
      <div className="border-line mt-8 flex flex-col gap-4 rounded-[var(--radius-lg)] border p-6">
        <p className="text-sm">{text.signedIn}</p>
        <div className="flex items-center gap-4">
          <Link
            href="/learn"
            className="bg-impact text-impact-contrast inline-flex h-10 items-center rounded-[var(--radius-md)] px-5 text-sm font-semibold"
          >
            {text.goLearn}
          </Link>
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            className="text-brand cursor-pointer text-sm disabled:opacity-60"
          >
            {text.logout}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 flex flex-col gap-3">
      <label htmlFor="owner-password" className="text-sm font-medium">
        {text.passwordLabel}
      </label>
      <input
        id="owner-password"
        type="password"
        autoComplete="current-password"
        required
        minLength={6}
        maxLength={256}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="border-line-strong bg-surface h-11 rounded-[var(--radius-sm)] border px-3"
      />
      {error && (
        <p role="alert" className="text-sm" style={{ color: 'var(--on-color-danger, #b3261e)' }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="bg-impact text-impact-contrast h-11 cursor-pointer rounded-[var(--radius-md)] text-sm font-semibold disabled:opacity-60"
      >
        {busy ? text.submitting : text.submit}
      </button>
    </form>
  );
}
