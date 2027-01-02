'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { House, Compass, MessageCircleMore, BriefcaseBusiness, UserRound } from 'lucide-react';
import { captureInstall, isStandalone, prepareOffline } from './install';

const links = [
  ['/', '首页', House], ['/community', '发现', Compass], ['/questions', '问答', MessageCircleMore],
  ['/products', '工具', BriefcaseBusiness], ['/my', '我的', UserRound],
] as const;

export function MobileDock() {
  const path = usePathname();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const refresh = () => setOffline(!navigator.onLine);
    refresh();
    if (isStandalone()) void prepareOffline().catch(() => {});
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    window.addEventListener('beforeinstallprompt', captureInstall);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
      window.removeEventListener('beforeinstallprompt', captureInstall);
    };
  }, []);
  const active = path === '/' || path === '/my' ? path :
    /^\/(community|life|people)(\/|$)/.test(path) ? '/community' :
    /^\/questions(\/|$)/.test(path) ? '/questions' :
    /^\/(products|tools|downloads)(\/|$)/.test(path) ? '/products' : '';
  return (
    <>
      {offline && <div className="pwa-offline" role="status">当前离线 · <a href="/my">查看本机记录和清单</a></div>}
      <nav className="pwa-dock" aria-label="手机导航">
        {links.map(([href, label, Icon]) =>
          // Document navigation lets the worker serve the complete page without a Next flight request.
          <a key={href} href={href} aria-current={active === href ? 'page' : undefined}>
            <Icon aria-hidden />{label}
          </a>
        )}
      </nav>
    </>
  );
}
