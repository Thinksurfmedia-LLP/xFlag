import type { Metadata } from 'next';
import { readPageData } from '@/lib/cms/pageStore';
import SchedulesView from './SchedulesView';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await readPageData('schedules');
  return { title: seo.metaTitle, description: seo.metaDescription };
}

export default async function Schedules({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const { season } = await searchParams;
  return <SchedulesView season={season} />;
}
