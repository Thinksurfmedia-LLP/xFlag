'use client';

import { useState, useMemo } from 'react';
import { formatPlayerName } from '@/lib/playerName';
import FallbackImg from '@/components/FallbackImg';

type SortDir = 'asc' | 'desc';
interface SortState { key: string; dir: SortDir; }

function SortIcon({ active, dir }: { active: boolean; dir: SortDir }) {
  return (
    <span style={{ marginLeft: 4, opacity: active ? 1 : 0.35, fontSize: 10, userSelect: 'none' }}>
      {active ? (dir === 'desc' ? '▼' : '▲') : '⇅'}
    </span>
  );
}

function useSorted(rows: any[], defaultKey: string) {
  const [sort, setSort] = useState<SortState>({ key: defaultKey, dir: 'desc' });

  const toggle = (key: string) => {
    setSort(prev =>
      prev.key === key
        ? { key, dir: prev.dir === 'desc' ? 'asc' : 'desc' }
        : { key, dir: 'desc' }
    );
  };

  const sorted = useMemo(() => {
    return [...rows].sort((a, b) => {
      const av = a[sort.key] ?? -Infinity;
      const bv = b[sort.key] ?? -Infinity;
      const cmp = typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));
      return sort.dir === 'desc' ? -cmp : cmp;
    }).slice(0, 50);
  }, [rows, sort]);

  return { sorted, sort, toggle };
}

function Th({ label, sortKey, sort, toggle }: { label: string; sortKey: string; sort: SortState; toggle: (k: string) => void }) {
  return (
    <th
      onClick={() => toggle(sortKey)}
      style={{ cursor: 'pointer', whiteSpace: 'nowrap', userSelect: 'none' }}
    >
      {label}<SortIcon active={sort.key === sortKey} dir={sort.dir} />
    </th>
  );
}

const FLAGMAG_URL = (process.env.NEXT_PUBLIC_FLAGMAG_API_URL || 'https://flagmag.com').replace(/\/$/, '');

function PlayerCell({ p }: { p: any }) {
  const photo = !p.playerPhoto
    ? '/assets/images/player-placeholder.svg'
    : p.playerPhoto.startsWith('/api/')
      ? `${FLAGMAG_URL}${p.playerPhoto}`
      : p.playerPhoto;
  return (
    <td>
      <FallbackImg src={photo} fallback="/assets/images/player-placeholder.svg" alt={p.playerName} style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover', marginRight: 6, verticalAlign: 'middle' }} />
      {formatPlayerName(p.playerName, p.jerseyNumber)}
    </td>
  );
}

interface TableProps { rows: any[]; showLeague: boolean; }

function PassingTable({ rows, showLeague }: TableProps) {
  const { sorted, sort, toggle } = useSorted(rows, 'yards');
  const T = (label: string, key: string) => <Th label={label} sortKey={key} sort={sort} toggle={toggle} />;
  return (
    <div className="table-wrap">
      <h4>Passing</h4>
      <table className="table states-table">
        <thead>
          <tr>
            <th>#</th>
            {T('Name', 'playerName')}
            {T('Team', 'teamName')}
            {showLeague && T('League', 'leagueName')}
            {T('ATT', 'atts')}
            {T('COMP', 'comp')}
            {T('%', 'pct')}
            {T('YDS', 'yards')}
            {T('TD', 'tds')}
            {T('PAT', 'pat')}
            {T('INT', 'ints')}
            {T('SCK', 'sacks')}
            {T('RATING', 'rate')}
          </tr>
        </thead>
        <tbody>
          {sorted.length > 0 ? sorted.map((p, i) => (
            <tr key={`${p.playerId || ''}_${p.teamName || ''}_${i}`}>
              <td>{i + 1}</td>
              <PlayerCell p={p} />
              <td>{p.teamName}</td>
              {showLeague && <td>{p.leagueName}</td>}
              <td>{p.atts}</td>
              <td>{p.comp}</td>
              <td>{p.pct}</td>
              <td>{p.yards}</td>
              <td>{p.tds}</td>
              <td>{p.pat}</td>
              <td>{p.ints}</td>
              <td>{p.sacks}</td>
              <td>{p.rate}</td>
            </tr>
          )) : <tr><td colSpan={showLeague ? 13 : 12} className="text-center">No passing stats available</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function ReceivingTable({ rows, showLeague }: TableProps) {
  const withPts = useMemo(() => rows.map(p => ({ ...p, pts: (p.tds * 6) + p.pat })), [rows]);
  const { sorted, sort, toggle } = useSorted(withPts, 'yards');
  const T = (label: string, key: string) => <Th label={label} sortKey={key} sort={sort} toggle={toggle} />;
  return (
    <div className="table-wrap">
      <h4>Receiving</h4>
      <table className="table states-table">
        <thead>
          <tr>
            <th>#</th>
            {T('Name', 'playerName')}
            {T('Team', 'teamName')}
            {showLeague && T('League', 'leagueName')}
            {T('REC', 'receptions')}
            {T('YDS', 'yards')}
            {T('TD', 'tds')}
            {T('PAT', 'pat')}
            {T('PTS', 'pts')}
            {T('Y/R', 'ypr')}
          </tr>
        </thead>
        <tbody>
          {sorted.length > 0 ? sorted.map((p, i) => (
            <tr key={`${p.playerId || ''}_${p.teamName || ''}_${i}`}>
              <td>{i + 1}</td>
              <PlayerCell p={p} />
              <td>{p.teamName}</td>
              {showLeague && <td>{p.leagueName}</td>}
              <td>{p.receptions}</td>
              <td>{p.yards}</td>
              <td>{p.tds}</td>
              <td>{p.pat}</td>
              <td>{(p.tds * 6) + p.pat}</td>
              <td>{p.ypr}</td>
            </tr>
          )) : <tr><td colSpan={showLeague ? 10 : 9} className="text-center">No receiving stats available</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function RushingTable({ rows, showLeague }: TableProps) {
  const { sorted, sort, toggle } = useSorted(rows, 'yards');
  const T = (label: string, key: string) => <Th label={label} sortKey={key} sort={sort} toggle={toggle} />;
  return (
    <div className="table-wrap">
      <h4>Rushing</h4>
      <table className="table states-table">
        <thead>
          <tr>
            <th>#</th>
            {T('Name', 'playerName')}
            {T('Team', 'teamName')}
            {showLeague && T('League', 'leagueName')}
            {T('ATT', 'atts')}
            {T('YDS', 'yards')}
            {T('TD', 'tds')}
            {T('PAT', 'pat')}
            {T('Y/C', 'ypc')}
            {T('GP', 'gamesPlayed')}
            {T('AVG/G', 'rushAvgPerGame')}
          </tr>
        </thead>
        <tbody>
          {sorted.length > 0 ? sorted.map((p, i) => (
            <tr key={`${p.playerId || ''}_${p.teamName || ''}_${i}`}>
              <td>{i + 1}</td>
              <PlayerCell p={p} />
              <td>{p.teamName}</td>
              {showLeague && <td>{p.leagueName}</td>}
              <td>{p.atts}</td>
              <td>{p.yards}</td>
              <td>{p.tds}</td>
              <td>{p.pat}</td>
              <td>{p.ypc}</td>
              <td>{p.gamesPlayed ?? 0}</td>
              <td>{p.rushAvgPerGame ?? 0}</td>
            </tr>
          )) : <tr><td colSpan={showLeague ? 11 : 10} className="text-center">No rushing stats available</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function DefensiveTable({ rows, showLeague }: TableProps) {
  const { sorted, sort, toggle } = useSorted(rows, 'flagPulls');
  const T = (label: string, key: string) => <Th label={label} sortKey={key} sort={sort} toggle={toggle} />;
  return (
    <div className="table-wrap">
      <h4>Defensive</h4>
      <table className="table states-table">
        <thead>
          <tr>
            <th>#</th>
            {T('Name', 'playerName')}
            {T('Team', 'teamName')}
            {showLeague && T('League', 'leagueName')}
            {T('FP', 'flagPulls')}
            {T('FP/G', 'flagPullsPerGame')}
            {T('INT', 'dint')}
            {T('DTD', 'dtd')}
            {T('DPAT', 'dpat')}
            {T('SCK', 'dsacks')}
            {T('SAF', 'dsafety')}
            {T('FMBL', 'fumbles')}
          </tr>
        </thead>
        <tbody>
          {sorted.length > 0 ? sorted.map((p, i) => (
            <tr key={`${p.playerId || ''}_${p.teamName || ''}_${i}`}>
              <td>{i + 1}</td>
              <PlayerCell p={p} />
              <td>{p.teamName}</td>
              {showLeague && <td>{p.leagueName}</td>}
              <td>{p.flagPulls}</td>
              <td>{p.flagPullsPerGame ?? 0}</td>
              <td>{p.dint}</td>
              <td>{p.dtd}</td>
              <td>{p.dpat}</td>
              <td>{p.dsacks}</td>
              <td>{p.dsafety}</td>
              <td>{p.fumbles ?? 0}</td>
            </tr>
          )) : <tr><td colSpan={showLeague ? 12 : 11} className="text-center">No defensive stats available</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default function LeaderboardClient({
  passingStats,
  receivingStats,
  rushingStats,
  defenseStats,
  showLeague = false,
  location = '',
}: {
  passingStats: any[];
  receivingStats: any[];
  rushingStats: any[];
  defenseStats: any[];
  // Only the cross-league season leaderboard needs it — on a league page
  // every row would repeat that league.
  showLeague?: boolean;
  // Active location filter, only used to word the empty state.
  location?: string;
}) {
  const hasAnyStats = passingStats.length + receivingStats.length + rushingStats.length + defenseStats.length > 0;
  if (!hasAnyStats) {
    // A div, not a <p>: the global `p` colour is near-white (dark-theme body
    // text) and vanishes on this white section.
    return (
      <div role="status" className="text-center py-5 text-muted">
        {location
          ? `No statistics recorded for ${location} this season yet.`
          : 'No statistics recorded for this season yet.'}
      </div>
    );
  }
  return (
    <div className="states-table-main">
      {passingStats.length > 0 && <PassingTable rows={passingStats} showLeague={showLeague} />}
      {receivingStats.length > 0 && <ReceivingTable rows={receivingStats} showLeague={showLeague} />}
      {rushingStats.length > 0 && <RushingTable rows={rushingStats} showLeague={showLeague} />}
      {defenseStats.length > 0 && <DefensiveTable rows={defenseStats} showLeague={showLeague} />}
    </div>
  );
}
