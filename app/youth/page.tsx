import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { getLiveSignupLeagues } from '@/lib/flagmag';
import { YOUTH_CATEGORY, isYouthSignupLeague, scopeHref } from '@/lib/youth';
import { getYouthScope } from '@/lib/youthScope';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'XFlag Youth Football',
  description: 'Youth flag football leagues from XFlag Football: upcoming leagues, schedules and registration.',
};

interface YouthLeague {
  _id: string;
  name: string;
  location?: string;
  locations?: string[];
  showOnSignup?: boolean;
  leagueType?: string;
}

function leagueLocationLabel(league: YouthLeague): string {
  if (typeof league.location === 'string' && league.location.trim()) return league.location.trim();
  if (Array.isArray(league.locations)) return league.locations.filter(Boolean).join(', ');
  return '';
}

export default async function YouthHome() {
  const [scope, leagues] = await Promise.all([
    getYouthScope(),
    getLiveSignupLeagues(YOUTH_CATEGORY),
  ]);
  const scoped = (path: string) => scopeHref(path, scope);
  const openLeagues: YouthLeague[] = leagues.filter(isYouthSignupLeague);

  return (
    <div className="wrapper">
      <Header scope={scope} />

      <section className="inner-banner-section youth-hero">
        <div className="container">
          <p className="text-uppercase mb-2">XFlag Youth</p>
          <h1>Play. Learn. Compete.</h1>
          <p className="mb-4">Youth flag football leagues run by XFlag Football. Register your child, follow the schedule and track the stat leaders.</p>
          <div className="d-flex flex-wrap gap-3">
            <Link href={scoped('/signup')} className="btn btn-primary book-btn">Register now</Link>
            <Link href={scoped('/schedules')} className="btn btn-info-primary">View schedules</Link>
            <Link href={scoped('/xstats/leaderboard')} className="btn btn-info-primary">Statistical leaders</Link>
          </div>
        </div>
      </section>

      <section className="team-point-section section-padding">
        <div className="container">
          <h2 className="mb-4">Upcoming <span>youth leagues</span></h2>
          {openLeagues.length === 0 ? (
            <div className="youth-empty">
              <p>No youth leagues are open for signup right now. Check back soon, or see this season&apos;s games on the schedules page.</p>
              <Link href={scoped('/schedules')} className="btn btn-info-primary">View youth schedules</Link>
            </div>
          ) : (
            <ul className="youth-league-list">
              {openLeagues.map((league) => (
                <li key={league._id}>
                  <h3>{league.name}</h3>
                  {leagueLocationLabel(league) && <p>{leagueLocationLabel(league)}</p>}
                  <Link href={scoped('/signup')} className="youth-league-link">Register</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <Footer scope={scope} />
    </div>
  );
}
