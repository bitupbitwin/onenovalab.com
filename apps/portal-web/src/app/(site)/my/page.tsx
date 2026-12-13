import { Notebook } from '@/features/pwa/Notebook';

export const metadata = {
  title: '我的生活手记',
  robots: { index: false, follow: false },
};

export default function MyPage() {
  return <Notebook />;
}
