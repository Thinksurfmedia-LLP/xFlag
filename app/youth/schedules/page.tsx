import type { Metadata } from 'next';
import SchedulesView from '@/app/schedules/SchedulesView';
import { YOUTH_CATEGORY } from '@/lib/youth';
import { getYouthScope } from '@/lib/youthScope';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Youth Schedules | XFlag Football',
  description: 'Youth league schedules and results.',
};

export default async function YouthSchedulesPage({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const [{ season }, scope] = await Promise.all([searchParams, getYouthScope()]);
  return <SchedulesView season={season} category={YOUTH_CATEGORY} scope={scope} />;
}
