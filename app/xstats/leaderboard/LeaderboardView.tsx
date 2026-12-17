import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { scopeHref, type YouthScope } from '@/lib/youth';
import {
  getLiveSeasonLeaderboard,
  getLiveSeasonLocations,
  getLiveSeasons,
  type SeasonLeaderboardFilters,
} from '@/lib/flagmag';
import LeaderboardClient from './LeaderboardClient';
import LocationPicker from './LocationPicker';
import { seasonUrlParts, xstatsHref } from '@/lib/xstatsNav';

const STAT_TYPES = ['passing', 'receiving', 'rushing', 'defensive'] as const;

// Fires the four stat-type fetches for one season in parallel.
async function fetchSeasonStats(seasonId: string, filters: SeasonLeaderboardFilters) {
  const [passing, receiving, rushing, defensive] = await Promise.all(
    STAT_TYPES.map(statType => getLiveSeasonLeaderboard(seasonId, statType, filters))
  );
  return { passing, receiving, rushing, defensive };
}

// Shared by /xstats/leaderboard and the youth site (category + scope set there).
export default async function LeaderboardView({
  searchParams: sParams,
  category,
  scope,
}: {
  searchParams: { season?: string; location?: string };
  category?: string;
  scope?: YouthScope;
}) {
  const urlSeasonId = sParams.season || '';
  const location = (sParams.location || '').trim();

  // When the season is already in the URL, fire all fetches simultaneously.
  // When it isn't, we need seasons first to resolve the default, then fetch stats.
  let seasons: any[];
  let seasonId: string;
  let stats: Awaited<ReturnType<typeof fetchSeasonStats>>;
  let locations: string[];

  if (urlSeasonId) {
    [seasons, stats, locations] = await Promise.all([
      getLiveSeasons(),
      fetchSeasonStats(urlSeasonId, { location, category }),
      getLiveSeasonLocations(urlSeasonId),
    ]);
    seasonId = urlSeasonId;
  } else {
    seasons = await getLiveSeasons();
    const defaultSeason = seasons.find((s: any) => s.isDefault) || seasons[0];
    seasonId = defaultSeason?._id || '';
    [stats, locations] = await Promise.all([
      fetchSeasonStats(seasonId, { location, category }),
      getLiveSeasonLocations(seasonId),
    ]);
  }

  const { passing: passingStats, receiving: receivingStats, rushing: rushingStats, defensive: defenseStats } = stats;

  const resolvedSeasonId = seasonId || seasons.find((s: any) => s.isDefault)?._id || seasons[0]?._id || '';
  const seasonObj = seasons.find((s: any) => s._id === resolvedSeasonId || String(s._id) === resolvedSeasonId);
  const seasonName = seasonObj?.name || 'Season';
  // Back to the picker with this season still selected.
  const backToXstats = xstatsHref(seasonUrlParts(seasonObj?.name));

  // Do NOT pre-sort/truncate here: each table lets the viewer re-sort by any
  // column (INT, SCK, DTD, ...), and a player who ranks outside the top 50 by
  // the default column (yards/flagPulls) may well be top-50 by another one.
  // Truncating to one fixed key here would permanently drop them before the
  // client ever gets a chance to sort by the column that matters. The
  // top-50 cutoff is instead applied client-side, after sorting by whichever
  // column is currently active (see LeaderboardClient's useSorted).

  return (
    <div className="wrapper">
      <Header scope={scope} />

      <div className="breadcrumb-section">
        <div className="container">
          <ul>
            <li><Link href={scopeHref('/', scope)}>Home</Link></li>
            <li><Link href={scopeHref(backToXstats, scope)}>Xstats</Link></li>
            <li>Statistical Leaders</li>
          </ul>
        </div>
      </div>

      <section className="inner-banner-section">
        <div className="image-area">
          <img src="/assets/images/about-banner.jpg" alt="" />
        </div>
        <div className="container">
          <h1>Xstats</h1>
        </div>
      </section>

      <section className="team-point-section section-padding">
        <div className="container-fluid">
          <div className="text-center">
            <h2 className='mb-3'><span>{seasonName}</span> Statistical Leaders</h2>
          </div>

          <div className='text-center mb-3 w-100'>
            <Link
              href={scopeHref(backToXstats, scope)}
              aria-label={`Back to ${seasonName} leagues`}
              style={{ margin: 'auto', display: 'inline-block' }}
            >
              <img style={{ maxWidth: '40px' }} src="/assets/images/back-icon.png" alt="" />
            </Link>
          </div>

          {locations.length > 0 && (
            <LocationPicker
              seasonId={resolvedSeasonId}
              locations={locations}
              selected={location}
            />
          )}

          <LeaderboardClient
            passingStats={passingStats}
            receivingStats={receivingStats}
            rushingStats={rushingStats}
            defenseStats={defenseStats}
            showLeague
            location={location}
          />
        </div>
      </section>

      <Footer scope={scope} />
    </div>
  );
}
