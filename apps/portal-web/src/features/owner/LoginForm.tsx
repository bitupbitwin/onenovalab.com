'use client';

import { useEffect, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { getSession, login, OwnerApiError } from './api';

const text = messages.account;

type State = 'checking' | 'signed-out';

function describe(error: unknown): string {
  const code = error instanceof OwnerApiError ? error.code : 'network';
  return code in text.errors ? text.errors[code as keyof typeof text.errors] : text.errors.network;
}

// 只允许固定的站内目的地，避免使用未经校验的跳转地址。
function afterLogin() {
  const target = new URLSearchParams(window.location.search).get('returnTo');
  if (target === '/resume') return window.location.replace('/resume');
  const family = target === text.menu.familyHref;
  window.location.replace(
    family
      ? text.menu.familyHref +
          (['#expenses', '#guide'].includes(window.location.hash) ? window.location.hash : '')
      : '/',
  );
}

export function LoginForm() {
  const [state, setState] = useState<State>('checking');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getSession()
      .then((s) => {
        if (s.authenticated) {
          afterLogin();
        } else {
          setState('signed-out');
        }
      })
      .catch(() => setState('signed-out'));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(password);
      setPassword('');
      afterLogin();
    } catch (e) {
      setError(describe(e));
      setBusy(false);
    }
  }

  if (state === 'checking') {
    return <p className="text-muted mt-8 text-sm">{text.checking}</p>;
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
