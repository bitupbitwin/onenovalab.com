import { OwnerSession } from '@/features/owner/OwnerSession';
import { SiteShell } from '@/features/shared/SiteShell';
import { DemoProvider } from '@/features/demo/DemoProvider';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <OwnerSession><DemoProvider><SiteShell>{children}</SiteShell></DemoProvider></OwnerSession>;
}
