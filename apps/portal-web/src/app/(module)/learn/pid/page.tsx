import { ownerLearnPage } from '@/features/learn/owner-learn-page';

export const dynamic = 'force-dynamic';

const route = ownerLearnPage('pid');
export const generateMetadata = route.generateMetadata;
export default route.Page;
