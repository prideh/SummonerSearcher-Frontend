import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { getLeaderboard } from '../api/riot';
import { toUrlRegion } from '../utils/regionUtils';
import axios from 'axios';
import SEO from '../components/SEO';
import Footer from '../components/Footer';
import { useLiveStatuses, buildLiveStatusKey } from '../hooks/useLiveStatuses';
import { LiveBadge } from '../components/LiveBadge';

interface LeaderboardEntry {
  gameName: string;
  tagLine: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  rank: string;
}

/**
 * The DashboardPage displays the Challenger leaderboard for a selected region.
 * It features a "Midnight Purple" aesthetic with glassmorphism and responsive design.
 * Optimized with progressive loading for better performance.
 */
const DashboardPage = () => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Performance optimization: Progressive loading
  const [visibleCount, setVisibleCount] = useState(25);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const mobileScrollContainerRef = useRef<HTMLDivElement>(null);

  const region = useAuthStore((state) => state.region);
  const setRegion = useAuthStore((state) => state.setRegion);
  const navigate = useNavigate();

  const top20LiveQueries = useMemo(
    () =>
      leaderboard.slice(0, 20).map((p) => ({
        region,
        gameName: p.gameName,
        tagLine: p.tagLine,
      })),
    [leaderboard, region]
  );
  const liveStatuses = useLiveStatuses(top20LiveQueries, leaderboard.length > 0);

  /**
   * Effect to fetch the leaderboard data whenever the selected region changes.
   */
  useEffect(() => {
    const controller = new AbortController();

    const fetchLeaderboard = async () => {
      setLoading(true);
      setError(null);
      setVisibleCount(50); // Reset visible count on new fetch
      try {
        const response = await getLeaderboard(region, controller.signal);
        const leaderboardData = response.entries;
        if (!Array.isArray(leaderboardData)) {
          throw new TypeError('Invalid leaderboard data format.');
        }
        leaderboardData.sort((a, b) => b.leaguePoints - a.leaguePoints);
        setLeaderboard(leaderboardData);
      } catch (err) {
        if (axios.isCancel(err) || (err instanceof Error && err.name === 'CanceledError')) {
           return;
        }
        if (axios.isAxiosError(err)) {
          setError('Failed to fetch leaderboard data.');
        } else if (err instanceof TypeError) {
          setError('Failed to process leaderboard data.');
        } else if (err instanceof Error) {
          setError('An unexpected error occurred.');
        } else {
          setError('An unexpected error occurred.');
        }
      } finally {
        if (!controller.signal.aborted) {
            setLoading(false);
        }
      }
    };

    fetchLeaderboard();

    return () => {
      controller.abort();
    };
  }, [region]);

  /**
   * Handles infinite scroll behavior
   */
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    // Load more when user is near the bottom (within 200px)
    if (scrollHeight - scrollTop - clientHeight < 200) {
      setVisibleCount(prev => Math.min(prev + 50, leaderboard.length));
    }
  }, [leaderboard.length]);

  /**
   * Handles clicks on a leaderboard row/card, navigating to the search page for that player.
   */
  const handleRowClick = useCallback((gameName: string, tagLine: string) => {
    if (gameName && tagLine) {
      navigate(`/profile/${toUrlRegion(region)}/${encodeURIComponent(gameName)}-${encodeURIComponent(tagLine)}`);
    }
  }, [navigate, region]);

  /**
   * Helper to determine rank color styling
   */
  const getRankStyle = (index: number) => {
    switch (index) {
      case 0: return "text-yellow-500 dark:text-yellow-400 drop-shadow-[0_0_8px_rgba(234,179,8,0.5)] dark:drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]"; // Gold
      case 1: return "text-slate-500 dark:text-slate-300 drop-shadow-[0_0_8px_rgba(148,163,184,0.5)] dark:drop-shadow-[0_0_8px_rgba(203,213,225,0.5)]"; // Silver
      case 2: return "text-amber-700 dark:text-amber-600 drop-shadow-[0_0_8px_rgba(180,83,9,0.5)] dark:drop-shadow-[0_0_8px_rgba(217,119,6,0.5)]"; // Bronze
      default: return "text-slate-600 dark:text-slate-400";
    }
  };

  /**
   * Renders the leaderboard content
   */
  const renderLeaderboard = () => {
    if (loading) {
      return (
        <div className="w-full max-w-6xl mt-4 space-y-3 flex-1 overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 kraken-card animate-pulse" />
            ))}
          </div>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-16 w-full kraken-card animate-pulse" />
          ))}
        </div>
      );
    }

    if (error) {
      return (
        <div className="mt-8 p-5 kraken-card border-rose-500/35 max-w-lg w-full text-center">
          <p className="text-rose-400 font-semibold text-sm">{error}</p>
        </div>
      );
    }

    const visibleLeaderboard = leaderboard.slice(0, visibleCount);
    const topLp = leaderboard.length > 0 ? leaderboard[0].leaguePoints : 0;
    const avgWr = leaderboard.length > 0
      ? (
          leaderboard.reduce((acc, p) => {
            const g = p.wins + p.losses;
            return acc + (g > 0 ? (p.wins / g) * 100 : 0);
          }, 0) / leaderboard.length
        ).toFixed(1)
      : '0.0';

    return (
      <div className="w-full max-w-6xl mt-3 flex-1 min-h-0 flex flex-col gap-3">
        {/* OP.GG-style Ladder Telemetry KPI Cards */}
        {leaderboard.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 flex-shrink-0 telemetry-nums">
            <div className="kraken-card p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Rank #1 LP</div>
              <div className="text-lg font-bold text-kraken-purple-text mt-0.5">{topLp.toLocaleString()} LP</div>
              <div className="text-[11px] text-kraken-muted truncate" title={leaderboard[0]?.gameName}>{leaderboard[0]?.gameName}</div>
            </div>
            <div className="kraken-card p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Ladder Avg WR</div>
              <div className="text-lg font-bold text-kraken-green mt-0.5">{avgWr}%</div>
              <div className="text-[11px] text-kraken-muted">Across Challenger</div>
            </div>
            <div className="kraken-card p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Tracked Players</div>
              <div className="text-lg font-bold text-kraken-text mt-0.5">{leaderboard.length}</div>
              <div className="text-[11px] text-kraken-muted">Showing top {visibleLeaderboard.length}</div>
            </div>
            <div className="kraken-card p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-kraken-muted">Active Shard</div>
              <div className="text-lg font-bold text-kraken-text mt-0.5">{region.replace(/[0-9]/g, '')}</div>
              <div className="text-[11px] text-kraken-muted">Solo/Duo Queue</div>
            </div>
          </div>
        )}

        {/* Mobile View: Scrollable Cards */}
        <div 
          ref={mobileScrollContainerRef}
          onScroll={handleScroll}
          className="md:hidden space-y-2.5 overflow-y-auto pr-1 flex-1"
        >
          {visibleLeaderboard.map((player, index) => {
            const totalGames = player.wins + player.losses;
            const winRate = totalGames > 0 ? ((player.wins / totalGames) * 100).toFixed(1) : '0.0';
            
            return (
              <div
                key={`${player.gameName}-${player.tagLine}-${index}`}
                onClick={() => handleRowClick(player.gameName, player.tagLine)}
                className="relative overflow-hidden kraken-card p-3.5 active:scale-[0.99] transition-all cursor-pointer hover:border-kraken-purple/60 telemetry-nums"
              >
                {index < 3 && (
                  <div className={`absolute top-0 left-0 w-1 h-full ${
                    index === 0 ? 'bg-amber-400' : 
                    index === 1 ? 'bg-slate-300' : 
                    'bg-amber-600'
                  }`} />
                )}
                
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-3 min-w-0">
                    <span className={`text-lg font-bold w-7 text-center shrink-0 ${getRankStyle(index)}`}>
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-kraken-text font-bold text-sm flex items-center gap-1.5 min-w-0">
                        <span className="truncate">
                          {player.gameName}
                          <span className="text-kraken-muted font-normal text-xs ml-1">#{player.tagLine}</span>
                        </span>
                        {liveStatuses[
                          buildLiveStatusKey({
                            region,
                            gameName: player.gameName,
                            tagLine: player.tagLine,
                          })
                        ]?.status === 'live' && <LiveBadge compact />}
                      </h3>
                      <p className="text-kraken-purple-text font-bold text-xs">{player.leaguePoints.toLocaleString()} LP</p>
                    </div>
                  </div>
                  
                  <div className="text-right shrink-0">
                    <div className={`text-sm font-bold ${Number(winRate) >= 50 ? 'text-kraken-green' : 'text-kraken-muted'}`}>{winRate}% WR</div>
                    <div className="text-[11px] text-kraken-muted">{player.wins}W - {player.losses}L</div>
                  </div>
                </div>
              </div>
            );
          })}
          {visibleCount < leaderboard.length && (
            <div className="py-4 text-center text-kraken-muted text-xs animate-pulse">
              Loading more...
            </div>
          )}
        </div>

        {/* Desktop View: Scrollable Table */}
        <div className="hidden md:flex flex-col flex-1 overflow-hidden kraken-card rounded-2xl">
          <div className="overflow-x-auto flex-shrink-0">
            <table className="w-full text-left border-collapse">
              <thead className="bg-kraken-elevated text-kraken-muted text-[11px] uppercase tracking-wider font-bold sticky top-0 z-10 border-b border-kraken-border">
                <tr>
                  <th className="px-6 py-3.5 text-center w-20">Rank</th>
                  <th className="px-6 py-3.5">Summoner</th>
                  <th className="px-6 py-3.5 text-right">LP</th>
                  <th className="px-6 py-3.5 text-center">Win Rate</th>
                  <th className="px-6 py-3.5 text-right">Games</th>
                </tr>
              </thead>
            </table>
          </div>
          
          {/* Scrollable Body */}
          <div 
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto"
          >
            <table className="w-full text-left border-collapse telemetry-nums">
              <tbody className="divide-y divide-kraken-border">
                {visibleLeaderboard.map((player, index) => {
                  const totalGames = player.wins + player.losses;
                  const winRate = totalGames > 0 ? ((player.wins / totalGames) * 100).toFixed(1) : '0.0';
                  
                  return (
                    <tr 
                      key={`${player.gameName}-${player.tagLine}-${index}`}
                      onClick={() => handleRowClick(player.gameName, player.tagLine)}
                      className="hover:bg-kraken-hover transition-colors cursor-pointer group"
                    >
                      <td className="px-6 py-3.5 text-center w-20">
                        <span className={`font-bold text-base ${getRankStyle(index)}`}>
                          {index + 1}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-sans">
                        <div className="flex items-center gap-2">
                          <span className="text-kraken-text font-semibold text-sm group-hover:text-kraken-purple-text transition-colors">
                            {player.gameName}
                          </span>
                          <span className="text-kraken-muted text-xs telemetry-nums">#{player.tagLine}</span>
                          {liveStatuses[
                            buildLiveStatusKey({
                              region,
                              gameName: player.gameName,
                              tagLine: player.tagLine,
                            })
                          ]?.status === 'live' && <LiveBadge compact />}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-right font-bold text-kraken-purple-text text-sm">
                        {player.leaguePoints.toLocaleString()} LP
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className={`text-xs font-bold ${Number(winRate) >= 50 ? 'text-kraken-green' : 'text-kraken-muted'}`}>
                            {winRate}%
                          </span>
                          <div className="w-16 h-1.5 bg-kraken-elevated rounded-full mt-1 overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${Number(winRate) >= 50 ? 'bg-kraken-green' : 'bg-kraken-muted'}`} 
                              style={{ width: `${winRate}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-right text-xs font-semibold text-kraken-muted">
                        <span className="text-kraken-green">{player.wins}W</span>
                        <span className="mx-1">/</span>
                        <span className="text-rose-400">{player.losses}L</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {visibleCount < leaderboard.length && (
              <div className="py-4 text-center text-kraken-muted text-xs animate-pulse">
                Loading more...
              </div>
            )}
            <Footer />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 h-full overflow-hidden w-full bg-kraken-bg text-kraken-text">
      <SEO title="Challenger Leaderboard | Summoner Searcher" description="View the League of Legends Challenger leaderboards, top players, and rankings across all regions." />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col items-center h-full">
        
        {/* Header Section + Region Selector */}
        <div className="w-full max-w-6xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-shrink-0">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-kraken-text tracking-tight">
              Challenger Leaderboard
            </h1>
            <p className="text-kraken-muted text-xs sm:text-sm">
              Top performing summoners in {region.replace(/[0-9]/g, '')} · Click any row to open profile
            </p>
          </div>

          <div className="flex items-center gap-2">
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
                    region === r.id
                      ? 'bg-kraken-purple text-white shadow-xs'
                      : 'text-kraken-muted hover:text-kraken-text'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <select
              id="region-select"
              aria-label="Select Region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="sr-only"
            >
              <option value="EUW1">EUW</option>
              <option value="NA1">NA</option>
              <option value="KR">KR</option>
            </select>
          </div>
        </div>

        {renderLeaderboard()}
      </div>
    </div>
  );
};

export default DashboardPage;