import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { getLeaderboard } from '../api/riot';
import { toUrlRegion } from '../utils/regionUtils';
import { useLiveStatuses, buildLiveStatusKey } from '../hooks/useLiveStatuses';
import { LiveBadge } from '../components/LiveBadge';
import SEO from '../components/SEO';
import Footer from '../components/Footer';

interface LeaderboardEntry {
  gameName: string;
  tagLine: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  rank: string;
}

type SortField = 'rank' | 'lp' | 'wr' | 'games';

const REGION_DISPLAY: Record<string, string> = {
  EUW1: 'EUW',
  NA1: 'NA',
  KR: 'KR',
};

const SOLOQ_QUEUE_ID = 420;

const DashboardPage = () => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<{ field: SortField; desc: boolean }>({ field: 'lp', desc: true });

  const region = useAuthStore((state) => state.region);
  const setRegion = useAuthStore((state) => state.setRegion);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getLeaderboard(region, controller.signal);
        if (!Array.isArray(res?.entries)) {
          throw new TypeError('Invalid leaderboard data format.');
        }
        const sorted = [...res.entries].sort(
          (a: LeaderboardEntry, b: LeaderboardEntry) => b.leaguePoints - a.leaguePoints
        );
        setEntries(sorted);
      } catch (err) {
        if (controller.signal.aborted) return;
        setEntries([]);
        setError(err instanceof TypeError ? 'Failed to process leaderboard data.' : 'Could not load Challenger leaderboard right now.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [region, reloadTick]);

  const top20LiveQueries = useMemo(
    () =>
      entries.slice(0, 20).map((p) => ({
        region,
        gameName: p.gameName,
        tagLine: p.tagLine,
      })),
    [entries, region]
  );
  const liveStatuses = useLiveStatuses(top20LiveQueries, entries.length > 0);

  const isPlayerLiveSoloQ = useCallback(
    (entry: LeaderboardEntry) => {
      const key = buildLiveStatusKey({
        region,
        gameName: entry.gameName,
        tagLine: entry.tagLine,
      });
      const liveEntry = liveStatuses[key];
      return liveEntry?.status === 'live' && liveEntry.queueId === SOLOQ_QUEUE_ID;
    },
    [liveStatuses, region]
  );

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
      if (q && !`${entry.gameName}#${entry.tagLine}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const getVal = (item: { entry: LeaderboardEntry; baseRank: number }, f: SortField) => {
      if (f === 'rank') return item.baseRank;
      if (f === 'lp') return item.entry.leaguePoints;
      if (f === 'games') return item.entry.wins + item.entry.losses;
      const g = item.entry.wins + item.entry.losses;
      return g > 0 ? item.entry.wins / g : 0;
    };
    return [...filtered].sort((a, b) => {
      const diff = getVal(b, sortBy.field) - getVal(a, sortBy.field);
      return sortBy.desc ? diff : -diff;
    });
  }, [entries, query, sortBy]);

  const sortArrow = (f: SortField) => (sortBy.field === f ? (sortBy.desc ? ' ↓' : ' ↑') : '');
  const regionLabel = REGION_DISPLAY[region.toUpperCase()] ?? region.replace(/[0-9]/g, '');

  return (
    <div className="flex-1 w-full bg-kraken-bg text-kraken-text">
      <SEO
        title="Challenger Leaderboard | Summoner Searcher"
        description="View the League of Legends Challenger Ranked Solo/Duo leaderboards, LP standings, and live SoloQ status."
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
        {/* Header + Region Switch */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-kraken-text">
              Challenger Leaderboard
            </h1>
            <p className="text-xs sm:text-sm text-kraken-muted mt-0.5">
              {regionLabel} Ranked Solo/Duo · Click any player to open their profile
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

        {/* Search & Count Toolbar */}
        <div className="kraken-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-kraken-muted font-medium">
            <span>Top {entries.length || 0} Challenger players</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Riot ID..."
              aria-label="Search Riot ID"
              className="kraken-input px-3 py-1.5 text-xs w-full sm:w-64"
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
        ) : error ? (
          <div className="kraken-card p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-kraken-text">{error}</p>
            <button
              type="button"
              onClick={() => setReloadTick((t) => t + 1)}
              className="px-4 py-2 rounded-lg bg-kraken-purple text-white text-xs font-bold hover:opacity-90 transition-opacity"
            >
              Retry
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="kraken-card p-8 text-center text-sm text-kraken-muted">
            {entries.length === 0 ? 'No Challenger entries available for this region right now.' : 'No summoners match your search.'}
          </div>
        ) : (
          <>
            {/* Desktop Pro Scoreboard Table with Sticky Header */}
            <div className="hidden md:block kraken-card overflow-hidden">
              <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-270px)]">
                <table className="w-full text-left border-collapse telemetry-nums">
                  <thead className="sticky top-0 z-10 bg-kraken-elevated border-b border-kraken-border text-[11px] font-bold uppercase tracking-wider text-kraken-muted">
                    <tr>
                      <th className="px-4 py-3 w-20 text-center">
                        <button type="button" onClick={() => toggleSort('rank')} className="hover:text-kraken-text">
                          Rank{sortArrow('rank')}
                        </button>
                      </th>
                      <th className="px-4 py-3">Summoner</th>
                      <th className="px-4 py-3 text-right">
                        <button type="button" onClick={() => toggleSort('lp')} className="hover:text-kraken-text">
                          LP{sortArrow('lp')}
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
                      const isLive = isPlayerLiveSoloQ(entry);
                      return (
                        <tr
                          key={`${entry.gameName}-${entry.tagLine}-${baseRank}`}
                          onClick={() => handlePlayerClick(entry.gameName, entry.tagLine)}
                          className="hover:bg-kraken-hover cursor-pointer transition-colors"
                        >
                          <td className="px-4 py-3 text-center font-extrabold text-kraken-muted">#{baseRank}</td>
                          <td className="px-4 py-3 font-sans">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-bold text-kraken-text break-words [overflow-wrap:anywhere]">
                                {entry.gameName}
                                <span className="text-xs font-normal text-kraken-muted ml-1 telemetry-nums">
                                  #{entry.tagLine}
                                </span>
                              </span>
                              {isLive && <LiveBadge compact />}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-extrabold text-kraken-purple-text whitespace-nowrap">
                            {entry.leaguePoints.toLocaleString()} LP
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
            </div>

            {/* Mobile Pro Cards (390px) */}
            <div className="md:hidden space-y-2.5 telemetry-nums">
              {rows.map(({ entry, baseRank }) => {
                const total = entry.wins + entry.losses;
                const wr = total > 0 ? ((entry.wins / total) * 100).toFixed(1) : '0.0';
                const isLive = isPlayerLiveSoloQ(entry);
                return (
                  <button
                    key={`${entry.gameName}-${entry.tagLine}-${baseRank}`}
                    type="button"
                    onClick={() => handlePlayerClick(entry.gameName, entry.tagLine)}
                    className="w-full kraken-card p-3.5 text-left space-y-2 hover:border-kraken-purple transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                        <span className="text-sm font-extrabold text-kraken-muted shrink-0">#{baseRank}</span>
                        <span className="font-bold text-sm text-kraken-text font-sans break-words [overflow-wrap:anywhere]">
                          {entry.gameName}
                          <span className="text-xs font-normal text-kraken-muted ml-1 telemetry-nums">
                            #{entry.tagLine}
                          </span>
                        </span>
                        {isLive && <LiveBadge compact />}
                      </div>
                      <span className="text-sm font-extrabold text-kraken-purple-text shrink-0 whitespace-nowrap">
                        {entry.leaguePoints.toLocaleString()} LP
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-kraken-border/60">
                      <span className={`font-bold ${Number(wr) >= 55 ? 'text-kraken-green' : 'text-kraken-text'}`}>
                        {wr}% Win Rate
                      </span>
                      <span className="font-semibold">
                        <span className="text-kraken-green">{entry.wins}W</span>
                        <span className="text-kraken-muted mx-1">/</span>
                        <span className="text-rose-400">{entry.losses}L</span>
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