import LeaderboardView from './LeaderboardView';

export const dynamic = 'force-dynamic';

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; location?: string }>;
}) {
  return <LeaderboardView searchParams={await searchParams} />;
}
