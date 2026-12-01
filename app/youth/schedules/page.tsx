import type { Metadata } from 'next';
import SchedulesView from '@/app/schedules/SchedulesView';
import { YOUTH_CATEGORY } from '@/lib/youth';
import { getYouthScope } from '@/lib/youthScope';
import type { SchedulesCopy } from '@/app/schedules/SchedulesView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Youth Schedules | XFlag Football',
  description: 'Youth league schedules and results.',
};

// Youth-specific copy for the banner and intro (the CMS schedules page is
// the main site's, so the youth site never inherits its wording).
const YOUTH_SCHEDULES_COPY: SchedulesCopy = {
  banner: {
    enabled: true,
    title: 'Youth Schedules',
    breadcrumbLabel: 'Youth Schedules',
    image: '',
  },
  intro: {
    enabled: true,
    heading: 'Youth League Schedules',
    paragraphs: [
      'Game times, locations and results for XFlag youth leagues. Choose a season to see its schedule.',
    ],
  },
};

export default async function YouthSchedulesPage({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const [{ season }, scope] = await Promise.all([searchParams, getYouthScope()]);
  return (
    <SchedulesView season={season} category={YOUTH_CATEGORY} scope={scope} copy={YOUTH_SCHEDULES_COPY} />
  );
}
