import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { useDataDragonStore } from '../store/dataDragonStore';
import { useNavigate } from 'react-router-dom';
import { getLeaderboard } from '../api/riot';
import { toUrlRegion } from '../utils/regionUtils';
import { getCorrectChampionName } from '../utils/championNameHelper';
import {
  enrichLeaderboardEntries,
  getMockLeaderboard,
  type EnrichedLeaderboardEntry,
  type LeaderboardApiEntry,
} from '../data/mockLeaderboard';
import SEO from '../components/SEO';
import Footer from '../components/Footer';

type SortField = 'rank' | 'lp' | 'wr' | 'games' | 'delta';
type RoleFilter = 'ALL' | 'TOP' | 'JGL' | 'MID' | 'ADC' | 'SUP';

const LivePill = () => (
  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-[10px] font-extrabold uppercase tracking-wider text-rose-500 dark:text-rose-400 shrink-0">
    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
    LIVE
  </span>
);

const Sparkline = ({ points, positive }: { points: number[]; positive: boolean }) => {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);
  const w = 64;
  const h = 20;
  const coords = points
    .map((val, i) => {
      const x = (i / Math.max(1, points.length - 1)) * w;
      const y = h - ((val - min) / span) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={positive ? '#10b981' : '#f43f5e'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
};

const DashboardPage = () => {
  const [entries, setEntries] = useState<EnrichedLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [usingMock, setUsingMock] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [sortBy, setSortBy] = useState<{ field: SortField; desc: boolean }>({ field: 'lp', desc: true });

  const region = useAuthStore((state) => state.region);
  const setRegion = useAuthStore((state) => state.setRegion);
  const cdnUrl = useDataDragonStore((state) => state.cdnUrl);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const res = await getLeaderboard(region, controller.signal);
        const list: LeaderboardApiEntry[] =
          Array.isArray(res?.entries) && res.entries.length > 0 ? [...res.entries] : getMockLeaderboard(region);
        setUsingMock(!Array.isArray(res?.entries) || res.entries.length === 0);
        list.sort((a: LeaderboardApiEntry, b: LeaderboardApiEntry) => b.leaguePoints - a.leaguePoints);
        setEntries(enrichLeaderboardEntries(list));
      } catch {
        if (controller.signal.aborted) return;
        const mock = getMockLeaderboard(region).sort((a, b) => b.leaguePoints - a.leaguePoints);
        setUsingMock(true);
        setEntries(enrichLeaderboardEntries(mock));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [region]);

  const handlePlayerClick = useCallback(
    (gameName: string, tagLine: string) => {
      if (gameName && tagLine) {
        navigate(`/profile/${toUrlRegion(region)}/${encodeURIComponent(gameName)}-${encodeURIComponent(tagLine)}`);
      }
    },
    [navigate, region]
  );

  const toggleSort = (field: SortField) => {
    setSortBy((prev) => (prev.field === field ? { field, desc: !prev.desc } : { field, desc: field !== 'rank' }));
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const indexed = entries.map((entry, idx) => ({ entry, baseRank: idx + 1 }));
    const filtered = indexed.filter(({ entry }) => {
      if (roleFilter !== 'ALL' && entry.role !== roleFilter) return false;
      if (q && !`${entry.gameName}#${entry.tagLine}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const getVal = (item: { entry: EnrichedLeaderboardEntry; baseRank: number }, f: SortField) => {
      if (f === 'rank') return item.baseRank;
      if (f === 'lp') return item.entry.leaguePoints;
      if (f === 'delta') return item.entry.lpDelta24h;
      if (f === 'games') return item.entry.wins + item.entry.losses;
      const g = item.entry.wins + item.entry.losses;
      return g > 0 ? item.entry.wins / g : 0;
    };
    return [...filtered].sort((a, b) => {
      const diff = getVal(b, sortBy.field) - getVal(a, sortBy.field);
      return sortBy.desc ? diff : -diff;
    });
  }, [entries, query, roleFilter, sortBy]);

  const sortArrow = (f: SortField) => (sortBy.field === f ? (sortBy.desc ? ' ↓' : ' ↑') : '');

  return (
    <div className="flex-1 w-full bg-kraken-bg text-kraken-text">
      <SEO title="Challenger Leaderboard · Pro Scoreboard | Summoner Searcher" description="Sortable Challenger pro-scoreboard with role chips, champion pools, and LP trends." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
        {/* Header + Region Switch */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-kraken-text">
                Pro Ladder Scoreboard
              </h1>
              {usingMock && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-kraken-purple-subtle text-kraken-purple-text border border-kraken-purple-border">
                  Mock Feed Preview
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-kraken-muted mt-0.5">
              Sortable {region.replace(/[0-9]/g, '')} Challenger telemetry · Role chips, champion pool &amp; LP trend
            </p>
          </div>

          <div className="inline-flex items-center rounded-xl bg-kraken-surface p-1 border border-kraken-border self-start md:self-auto">
            {[
              { id: 'EUW1', label: 'EUW' },
              { id: 'NA1', label: 'NA' },
              { id: 'KR', label: 'KR' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRegion(r.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  region === r.id ? 'bg-kraken-purple text-white shadow-xs' : 'text-kraken-muted hover:text-kraken-text'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="kraken-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'TOP', 'JGL', 'MID', 'ADC', 'SUP'] as RoleFilter[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors ${
                  roleFilter === role
                    ? 'bg-kraken-purple text-white'
                    : 'bg-kraken-elevated text-kraken-muted hover:text-kraken-text border border-kraken-border'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search summoner..."
              aria-label="Search summoner"
              className="kraken-input px-3 py-1.5 text-xs w-full sm:w-56"
            />
            <span className="text-[11px] font-bold text-kraken-muted whitespace-nowrap telemetry-nums">
              {rows.length} shown
            </span>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-14 kraken-card animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Desktop Pro Table */}
            <div className="hidden md:block kraken-card overflow-hidden">
              <table className="w-full text-left border-collapse telemetry-nums">
                <thead className="bg-kraken-elevated border-b border-kraken-border text-[11px] font-bold uppercase tracking-wider text-kraken-muted">
                  <tr>
                    <th className="px-4 py-3 w-16 text-center">
                      <button type="button" onClick={() => toggleSort('rank')} className="hover:text-kraken-text">
                        Rank{sortArrow('rank')}
                      </button>
                    </th>
                    <th className="px-4 py-3">Summoner</th>
                    <th className="px-4 py-3">Role &amp; Pool</th>
                    <th className="px-4 py-3 text-right">
                      <button type="button" onClick={() => toggleSort('lp')} className="hover:text-kraken-text">
                        LP{sortArrow('lp')}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-center">
                      <button type="button" onClick={() => toggleSort('delta')} className="hover:text-kraken-text">
                        24h Trend{sortArrow('delta')}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-center">
                      <button type="button" onClick={() => toggleSort('wr')} className="hover:text-kraken-text">
                        Win Rate{sortArrow('wr')}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <button type="button" onClick={() => toggleSort('games')} className="hover:text-kraken-text">
                        Games{sortArrow('games')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kraken-border text-sm">
                  {rows.map(({ entry, baseRank }) => {
                    const total = entry.wins + entry.losses;
                    const wr = total > 0 ? ((entry.wins / total) * 100).toFixed(1) : '0.0';
                    const positive = entry.lpDelta24h >= 0;
                    return (
                      <tr
                        key={`${entry.gameName}-${entry.tagLine}-${baseRank}`}
                        onClick={() => handlePlayerClick(entry.gameName, entry.tagLine)}
                        className="hover:bg-kraken-hover cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3 text-center font-extrabold text-kraken-muted">#{baseRank}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-bold text-kraken-text break-words">
                              {entry.gameName}
                              <span className="text-xs font-normal text-kraken-muted ml-1">#{entry.tagLine}</span>
                            </span>
                            <LivePill />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-kraken-elevated border border-kraken-border text-kraken-muted">
                              {entry.role}
                            </span>
                            <div className="flex items-center gap-1">
                              {entry.champions.map((c) => (
                                <img
                                  key={c}
                                  src={`${cdnUrl}/img/champion/${getCorrectChampionName(c)}.png`}
                                  alt={c}
                                  title={c}
                                  className="w-6 h-6 rounded-md border border-kraken-border object-cover shrink-0"
                                />
                              ))}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-kraken-purple-text whitespace-nowrap">
                          {entry.leaguePoints.toLocaleString()} LP
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-2">
                            <Sparkline points={entry.lpHistory} positive={positive} />
                            <span className={`text-xs font-bold ${positive ? 'text-kraken-green' : 'text-rose-400'}`}>
                              {positive ? `+${entry.lpDelta24h}` : entry.lpDelta24h}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-center">
                            <span className={`text-xs font-bold ${Number(wr) >= 55 ? 'text-kraken-green' : 'text-kraken-text'}`}>
                              {wr}%
                            </span>
                            <div className="w-20 h-1.5 rounded-full bg-kraken-elevated mt-1 overflow-hidden">
                              <div className="h-full rounded-full bg-kraken-green" style={{ width: `${wr}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold whitespace-nowrap">
                          <span className="text-kraken-green">{entry.wins}W</span>
                          <span className="text-kraken-muted mx-1">/</span>
                          <span className="text-rose-400">{entry.losses}L</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Pro Cards (390px) */}
            <div className="md:hidden space-y-2.5 telemetry-nums">
              {rows.map(({ entry, baseRank }) => {
                const total = entry.wins + entry.losses;
                const wr = total > 0 ? ((entry.wins / total) * 100).toFixed(1) : '0.0';
                const positive = entry.lpDelta24h >= 0;
                return (
                  <button
                    key={`${entry.gameName}-${entry.tagLine}-${baseRank}`}
                    type="button"
                    onClick={() => handlePlayerClick(entry.gameName, entry.tagLine)}
                    className="w-full kraken-card p-3.5 text-left space-y-2.5 hover:border-kraken-purple transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                        <span className="text-sm font-extrabold text-kraken-muted">#{baseRank}</span>
                        <span className="font-bold text-sm text-kraken-text break-words">
                          {entry.gameName}
                          <span className="text-xs font-normal text-kraken-muted ml-1">#{entry.tagLine}</span>
                        </span>
                        <LivePill />
                      </div>
                      <span className="text-sm font-extrabold text-kraken-purple-text shrink-0">
                        {entry.leaguePoints.toLocaleString()} LP
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-kraken-elevated border border-kraken-border text-kraken-muted">
                          {entry.role}
                        </span>
                        {entry.champions.map((c) => (
                          <img
                            key={c}
                            src={`${cdnUrl}/img/champion/${getCorrectChampionName(c)}.png`}
                            alt={c}
                            className="w-6 h-6 rounded-md border border-kraken-border object-cover shrink-0"
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <Sparkline points={entry.lpHistory} positive={positive} />
                        <span className={`text-xs font-bold ${positive ? 'text-kraken-green' : 'text-rose-400'}`}>
                          {positive ? `+${entry.lpDelta24h}` : entry.lpDelta24h}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-kraken-border">
                      <span className="font-bold text-kraken-green">{wr}% WR</span>
                      <span className="text-kraken-muted">
                        {entry.wins}W / {entry.losses}L ({total}G)
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <Footer />
      </div>
    </div>
  );
};

export default DashboardPage;