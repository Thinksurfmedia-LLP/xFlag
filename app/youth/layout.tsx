import type { Metadata } from 'next';
import { YouthScopeProvider } from '@/components/youth/YouthScopeContext';
import { getYouthScope } from '@/lib/youthScope';

export const metadata: Metadata = {
  title: 'Youth | XFlag Football',
  description: 'XFlag Football youth leagues: schedules, statistical leaders and registration.',
};

export default async function YouthLayout({ children }: { children: React.ReactNode }) {
  const scope = await getYouthScope();
  return <YouthScopeProvider scope={scope}>{children}</YouthScopeProvider>;
}
