import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { getLeaderboard } from '../api/riot';
import { toUrlRegion } from '../utils/regionUtils';
import {
  enrichLeaderboardEntries,
  getMockLeaderboard,
  type EnrichedLeaderboardEntry,
  type LeaderboardApiEntry,
} from '../data/mockLeaderboard';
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

  const indexed = useMemo(
    () => entries.map((player, idx) => ({ player, rank: idx + 1 })),
    [entries]
  );

  const bands = useMemo(() => {
    const apex = indexed.filter((x) => x.player.leaguePoints >= 2000);
    const elite = indexed.filter((x) => x.player.leaguePoints >= 1700 && x.player.leaguePoints < 2000);
    const challenger = indexed.filter((x) => x.player.leaguePoints < 1700);
    return [
      { id: 'apex', title: 'Apex Tier · 2,000+ LP', accent: 'border-amber-400/50 text-amber-500 dark:text-amber-300', items: apex },
      { id: 'elite', title: 'Grand Elite · 1,700–1,999 LP', accent: 'border-kraken-purple/50 text-kraken-purple-text', items: elite },
      { id: 'challenger', title: 'Challenger Contenders', accent: 'border-kraken-border text-kraken-muted', items: challenger },
    ].filter((b) => b.items.length > 0);
  }, [indexed]);

  const movers = useMemo(() => {
    return [...indexed]
      .sort((a, b) => Math.abs(b.player.lpDelta24h) - Math.abs(a.player.lpDelta24h))
      .slice(0, 5);
  }, [indexed]);

  const spotlight = indexed[0] || null;

  return (
    <div className="flex-1 w-full bg-kraken-bg text-kraken-text">
      <SEO title="Challenger Leaderboard · Arena | Summoner Searcher" description="Tier-banded Challenger arena with live movers and rank #1 spotlight." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* Header + Region Switch */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-kraken-text">
                Challenger Arena
              </h1>
              {usingMock && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-kraken-purple-subtle text-kraken-purple-text border border-kraken-purple-border">
                  Mock Feed Preview
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-kraken-muted mt-0.5">
              {region.replace(/[0-9]/g, '')} LP Tier Bands · Live movers &amp; Rank #1 Spotlight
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

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5">
            <div className="h-72 kraken-card animate-pulse" />
            <div className="h-72 kraken-card animate-pulse" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
            {/* Left Main Arena: Tier Bands + Card Grid */}
            <div className="space-y-6 min-w-0 order-2 lg:order-1">
              {bands.map((band) => (
                <section key={band.id} aria-label={band.title} className="space-y-3">
                  <div className={`flex items-center justify-between pb-1.5 border-b ${band.accent}`}>
                    <h2 className="text-xs font-extrabold uppercase tracking-wider">{band.title}</h2>
                    <span className="text-[11px] font-bold text-kraken-muted telemetry-nums">
                      {band.items.length} players
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 telemetry-nums">
                    {band.items.map(({ player, rank }) => {
                      const total = player.wins + player.losses;
                      const wr = total > 0 ? ((player.wins / total) * 100).toFixed(1) : '0.0';
                      const positive = player.lpDelta24h >= 0;
                      return (
                        <button
                          key={`${player.gameName}-${player.tagLine}-${rank}`}
                          type="button"
                          onClick={() => handlePlayerClick(player.gameName, player.tagLine)}
                          className="kraken-card p-3.5 text-left hover:border-kraken-purple transition-all cursor-pointer flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                              <span className="text-xs font-extrabold px-2 py-0.5 rounded-md bg-kraken-elevated border border-kraken-border text-kraken-text">
                                #{rank}
                              </span>
                              <span className="text-sm font-bold text-kraken-text break-words">
                                {player.gameName}
                                <span className="text-xs font-normal text-kraken-muted ml-1">#{player.tagLine}</span>
                              </span>
                              <LivePill />
                            </div>
                            <span
                              className={`text-[11px] font-extrabold shrink-0 ${
                                positive ? 'text-kraken-green' : 'text-rose-400'
                              }`}
                            >
                              {positive ? `▲ +${player.lpDelta24h}` : `▼ ${player.lpDelta24h}`}
                            </span>
                          </div>

                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-lg font-black text-kraken-purple-text">
                              {player.leaguePoints.toLocaleString()} LP
                            </span>
                            <span className="text-xs font-semibold text-kraken-muted">
                              {player.role} · {player.wins}W / {player.losses}L ({wr}%)
                            </span>
                          </div>

                          <div className="w-full h-1.5 rounded-full bg-kraken-elevated overflow-hidden">
                            <div className="h-full rounded-full bg-kraken-green" style={{ width: `${wr}%` }} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            {/* Right Spotlight & Movers Rail */}
            <aside className="space-y-4 order-1 lg:order-2 lg:sticky lg:top-18 telemetry-nums">
              {spotlight && (
                <div className="kraken-card p-4 border-amber-400/50 bg-gradient-to-br from-amber-500/10 via-transparent to-kraken-purple/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-500 dark:text-amber-300">
                      Rank #1 Spotlight
                    </span>
                    <LivePill />
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-kraken-text break-words">
                      {spotlight.player.gameName}{' '}
                      <span className="text-xs font-normal text-kraken-muted">#{spotlight.player.tagLine}</span>
                    </div>
                    <div className="text-2xl font-black text-kraken-purple-text mt-0.5">
                      {spotlight.player.leaguePoints.toLocaleString()} LP
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-kraken-muted">
                    <span>
                      {spotlight.player.wins}W / {spotlight.player.losses}L
                    </span>
                    <span className="font-bold text-kraken-green">
                      {(
                        (spotlight.player.wins / Math.max(1, spotlight.player.wins + spotlight.player.losses)) *
                        100
                      ).toFixed(1)}
                      % WR
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePlayerClick(spotlight.player.gameName, spotlight.player.tagLine)}
                    className="w-full py-2 rounded-xl text-xs font-bold bg-kraken-purple hover:bg-kraken-purple-hover text-white transition-colors"
                  >
                    Inspect #1 Profile
                  </button>
                </div>
              )}

              <div className="kraken-card p-4 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-kraken-muted">
                  24h LP Movers
                </h3>
                <div className="divide-y divide-kraken-border">
                  {movers.map(({ player, rank }) => {
                    const positive = player.lpDelta24h >= 0;
                    return (
                      <button
                        key={`${player.gameName}-${player.tagLine}-mover`}
                        type="button"
                        onClick={() => handlePlayerClick(player.gameName, player.tagLine)}
                        className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:text-kraken-purple-text transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-kraken-muted">#{rank}</span>
                            <span className="text-xs font-bold text-kraken-text break-words">
                              {player.gameName}
                            </span>
                            <LivePill />
                          </div>
                          <div className="text-[11px] text-kraken-muted">{player.leaguePoints.toLocaleString()} LP</div>
                        </div>
                        <span
                          className={`text-xs font-extrabold shrink-0 ${
                            positive ? 'text-kraken-green' : 'text-rose-400'
                          }`}
                        >
                          {positive ? `▲ +${player.lpDelta24h}` : `▼ ${player.lpDelta24h}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        )}

        <Footer />
      </div>
    </div>
  );
};

export default DashboardPage;