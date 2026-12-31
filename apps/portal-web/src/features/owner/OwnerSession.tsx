'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSession } from './api';

// 主站头像和站长专用入口共用一次会话查询。实际页面和 API 独立鉴权。
const Owner = createContext<boolean | null>(null);

export function OwnerSession({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<boolean | null>(null);
  useEffect(() => {
    let mounted = true;
    getSession()
      .then((s) => {
        if (mounted) setActive(s.configured && s.authenticated);
      })
      .catch(() => {
        if (mounted) setActive(false);
      });
    return () => {
      mounted = false;
    };
  }, []);
  return <Owner.Provider value={active}>{children}</Owner.Provider>;
}

export function useOwner() {
  return useContext(Owner) === true;
}

// Do not write guest preferences while the session check is still pending.
export function useAudience() {
  return useContext(Owner);
}
