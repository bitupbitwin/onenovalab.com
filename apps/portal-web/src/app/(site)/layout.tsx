import { OwnerSession } from '@/features/owner/OwnerSession';
import { SiteShell } from '@/features/shared/SiteShell';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <OwnerSession>
      <SiteShell>{children}</SiteShell>
    </OwnerSession>
  );
}
