import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { getLeaderboard } from '../api/riot';
import { toUrlRegion } from '../utils/regionUtils';
import { enrichLeaderboardEntries, getMockLeaderboard, type EnrichedLeaderboardEntry, type LeaderboardApiEntry } from '../data/mockLeaderboard';
import SEO from '../components/SEO';
import Footer from '../components/Footer';

const LivePill = () => (
  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-[10px] font-extrabold uppercase tracking-wider text-rose-500 dark:text-rose-400 shrink-0">
    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
    LIVE
  </span>
);

const DashboardPage = () => {
  const [entries, setEntries] = useState<EnrichedLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [usingMock, setUsingMock] = useState(false);

  const region = useAuthStore((state) => state.region);
  const setRegion = useAuthStore((state) => state.setRegion);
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((p) => `${p.gameName}#${p.tagLine}`.toLowerCase().includes(q));
  }, [entries, query]);

  const podium = filtered.slice(0, 3);
  const rest = filtered.slice(3);
  const avgWr = useMemo(() => {
    if (entries.length === 0) return '0.0';
    return (
      entries.reduce((acc, p) => {
        const g = p.wins + p.losses;
        return acc + (g > 0 ? (p.wins / g) * 100 : 0);
      }, 0) / entries.length
    ).toFixed(1);
  }, [entries]);

  // Desktop podium visual order: #2 (left), #1 (center elevated), #3 (right)
  const podiumDisplayOrder =
    podium.length === 3
      ? [
          { player: podium[1], rank: 2 },
          { player: podium[0], rank: 1 },
          { player: podium[2], rank: 3 },
        ]
      : podium.map((player, i) => ({ player, rank: i + 1 }));

  return (
    <div className="flex-1 w-full bg-kraken-bg text-kraken-text">
      <SEO title="Challenger Leaderboard · Podium | Summoner Searcher" description="Top Challenger players with podium showcase and ranked ladder." />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header + Region Switch */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-kraken-text">
                Challenger Podium
              </h1>
              {usingMock && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-kraken-purple-subtle text-kraken-purple-text border border-kraken-purple-border">
                  Mock Feed Preview
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-kraken-muted mt-0.5">
              {region.replace(/[0-9]/g, '')} Solo/Duo · {entries.length} tracked · {avgWr}% ladder avg WR
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter Riot ID..."
              aria-label="Filter Riot ID"
              className="kraken-input px-3 py-1.5 text-xs w-full sm:w-48"
            />
            <div className="inline-flex items-center rounded-xl bg-kraken-surface p-1 border border-kraken-border">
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
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-44 kraken-card animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Top-3 Podium Cards */}
            {podiumDisplayOrder.length > 0 && (
              <section aria-label="Top 3 Podium" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                {podiumDisplayOrder.map(({ player, rank }) => {
                  const total = player.wins + player.losses;
                  const wr = total > 0 ? ((player.wins / total) * 100).toFixed(1) : '0.0';
                  const isFirst = rank === 1;
                  const accent =
                    rank === 1
                      ? 'border-amber-400/70 ring-1 ring-amber-400/30 md:-translate-y-2 bg-gradient-to-b from-amber-500/10 to-transparent'
                      : rank === 2
                      ? 'border-slate-400/50 bg-gradient-to-b from-slate-400/10 to-transparent'
                      : 'border-amber-700/50 bg-gradient-to-b from-amber-700/10 to-transparent';
                  const rankBadge =
                    rank === 1
                      ? 'bg-amber-400 text-slate-950'
                      : rank === 2
                      ? 'bg-slate-300 text-slate-950'
                      : 'bg-amber-700 text-white';

                  return (
                    <button
                      key={`${player.gameName}-${player.tagLine}-${rank}`}
                      type="button"
                      onClick={() => handlePlayerClick(player.gameName, player.tagLine)}
                      className={`kraken-card p-4 sm:p-5 text-left transition-all hover:border-kraken-purple cursor-pointer flex flex-col justify-between gap-3 telemetry-nums ${accent} ${
                        isFirst ? 'order-first md:order-none md:min-h-[196px]' : 'md:min-h-[172px]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold ${rankBadge}`}>
                          #{rank} {isFirst ? '· Rank 1' : ''}
                        </span>
                        <LivePill />
                      </div>

                      <div className="min-w-0">
                        <div className="text-lg font-extrabold text-kraken-text break-words leading-snug">
                          {player.gameName}{' '}
                          <span className="text-xs font-semibold text-kraken-muted whitespace-nowrap">#{player.tagLine}</span>
                        </div>
                        <div className="text-2xl font-black text-kraken-purple-text mt-1">
                          {player.leaguePoints.toLocaleString()} <span className="text-xs font-bold">LP</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-kraken-green">{wr}% WR</span>
                          <span className="text-kraken-muted">
                            {player.wins}W / {player.losses}L
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-kraken-elevated overflow-hidden">
                          <div className="h-full rounded-full bg-kraken-green" style={{ width: `${wr}%` }} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </section>
            )}

            {/* Compact Ranked List (#4+) */}
            <section aria-label="Ranked Ladder" className="kraken-card overflow-hidden">
              <div className="px-4 py-3 border-b border-kraken-border bg-kraken-elevated flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-kraken-muted">
                <span>Contenders (#{podium.length + 1} – #{filtered.length})</span>
                <span>LP · Win Rate</span>
              </div>
              <div className="divide-y divide-kraken-border telemetry-nums">
                {rest.map((player, idx) => {
                  const rank = idx + 4;
                  const total = player.wins + player.losses;
                  const wr = total > 0 ? ((player.wins / total) * 100).toFixed(1) : '0.0';
                  return (
                    <button
                      key={`${player.gameName}-${player.tagLine}-${rank}`}
                      type="button"
                      onClick={() => handlePlayerClick(player.gameName, player.tagLine)}
                      className="w-full px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-2 text-left hover:bg-kraken-hover transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 text-center text-sm font-extrabold text-kraken-muted shrink-0">#{rank}</span>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                          <span className="font-bold text-sm text-kraken-text break-words">
                            {player.gameName}
                            <span className="text-kraken-muted font-normal text-xs ml-1">#{player.tagLine}</span>
                          </span>
                          <LivePill />
                        </div>
                      </div>

                      <div className="flex items-center gap-4 sm:gap-6 ml-auto shrink-0">
                        <div className="text-right">
                          <div className="text-sm font-bold text-kraken-purple-text">{player.leaguePoints.toLocaleString()} LP</div>
                          <div className="text-[11px] text-kraken-muted">
                            {player.wins}W / {player.losses}L
                          </div>
                        </div>
                        <div className="w-16 text-right">
                          <div className={`text-xs font-bold ${Number(wr) >= 55 ? 'text-kraken-green' : 'text-kraken-text'}`}>{wr}%</div>
                          <div className="w-full h-1.5 rounded-full bg-kraken-elevated mt-1 overflow-hidden">
                            <div className="h-full rounded-full bg-kraken-green" style={{ width: `${wr}%` }} />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        <Footer />
      </div>
    </div>
  );
};

export default DashboardPage;