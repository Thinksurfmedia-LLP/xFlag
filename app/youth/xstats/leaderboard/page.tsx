import type { Metadata } from 'next';
import LeaderboardView from '@/app/xstats/leaderboard/LeaderboardView';
import { YOUTH_CATEGORY } from '@/lib/youth';
import { getYouthScope } from '@/lib/youthScope';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Youth Statistical Leaders | XFlag Football',
  description: 'Youth league statistical leaders.',
};

export default async function YouthLeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; location?: string }>;
}) {
  const [params, scope] = await Promise.all([searchParams, getYouthScope()]);
  return <LeaderboardView searchParams={params} category={YOUTH_CATEGORY} scope={scope} />;
}
