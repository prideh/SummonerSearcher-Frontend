import React, { useMemo } from 'react';
import type { LeagueEntryDto, SummonerData } from '../types/summoner';
import type { MatchDto } from '../types/match';
import ConsistencyStats from './ConsistencyStats';
import RecentChampionStats from './RecentChampionStats';
import PlaystyleRadar from './ui/PlaystyleRadar';
import { useDataDragonStore } from '../store/dataDragonStore';
import { calculateStatsFromMatches } from '../utils/statsCalculator';
import { getWinRateColorClass } from '../utils/colorUtils';
import { getCorrectChampionName } from '../utils/championNameHelper';

/**
 * Props for the RankedInfo component.
 */
interface RankedInfoProps {
  /** The ranked data for the summoner (tier, rank, LP, etc.). */
  rankedData: LeagueEntryDto;
  /** The full summoner data object. */
  summonerData: SummonerData;
  /** The subset of matches currently visible in the match history. */
  matches: MatchDto[];
  /** Currently selected champion filter, if any. */
  selectedChampion?: string | null;
  /** Callback when a champion card is clicked to filter matches. */
  onSelectChampion?: (championName: string) => void;
  /** Callback when a recent game mini-card is clicked to inspect that match. */
  onSelectMatch?: (matchId: string) => void;
  /** Layout mode: 'grid' (default) or 'sidebar' (vertical OP.GG left rail). */
  layout?: 'grid' | 'sidebar';
}

/**
 * Displays a summoner's ranked information, including their tier emblem, rank, LP, and win/loss record.
 * It also includes the `RecentChampionStats`, `ConsistencyStats`, and 5-Axis `PlaystyleRadar`.
 */
const RankedInfo: React.FC<RankedInfoProps> = ({
  rankedData,
  summonerData,
  matches,
  selectedChampion,
  onSelectChampion,
  onSelectMatch,
  layout = 'grid',
}) => {
  const communityDragonUrl = useDataDragonStore(state => state.communityDragonUrl);
  const CDN_URL = useDataDragonStore(state => state.cdnUrl);

  // Calculate recent stats based on visible matches
  const { championStats: recentChampionStats, overallStats: recentOverallStats } = useMemo(() => {
    return calculateStatsFromMatches(matches, summonerData.puuid);
  }, [matches, summonerData.puuid]);

  // Top champions list (prefer season championStats, fallback to recentChampionStats)
  const topChampions = useMemo(() => {
    const source =
      summonerData.championStats && summonerData.championStats.length > 0
        ? summonerData.championStats
        : recentChampionStats;
    return (source || []).slice(0, 4);
  }, [summonerData.championStats, recentChampionStats]);

  // Recent mini-game pills (up to 8)
  const recentMiniGames = useMemo(() => {
    return (matches || []).slice(0, 8).map((m, idx) => {
      const p = m.info?.participants?.find(part => part.puuid === summonerData.puuid);
      const matchId = m.metadata?.matchId ?? String(m.info?.gameId ?? idx);
      return p
        ? {
            matchId,
            championName: p.championName,
            win: Boolean(p.win),
            kda: `${p.kills ?? 0}/${p.deaths ?? 0}/${p.assists ?? 0}`,
          }
        : null;
    }).filter((x): x is NonNullable<typeof x> => x !== null);
  }, [matches, summonerData.puuid]);

  // Calculate the win rate, handling the case of zero total games.
  const wins = Number(rankedData.wins || 0);
  const losses = Number(rankedData.losses || 0);
  const totalGames = wins + losses;
  const winRate = totalGames > 0 ? ((wins / totalGames) * 100).toFixed(1) : 'N/A';

  return (
    <div className={layout === 'sidebar' ? 'space-y-3.5' : 'mt-4 space-y-3'}>
      {/* Stat Cards */}
      <div className={layout === 'sidebar' ? 'grid grid-cols-1 gap-3.5' : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5'}>
        {/* Card 1: Ranked Solo */}
        <div className="bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 rounded-xl p-4 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.22)]">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-[11px] font-bold text-[#686b82] dark:text-[#9497a9] uppercase tracking-wider">
              Ranked Solo
            </h3>
            {(() => {
              if (!matches || matches.length === 0) return null;

              const roleCounts: Record<string, number> = {};
              let totalRoleGames = 0;

              matches.forEach(match => {
                const participant = match.info?.participants.find(p => p.puuid === summonerData.puuid);
                if (participant && participant.teamPosition && participant.teamPosition !== 'NONE') {
                  roleCounts[participant.teamPosition] = (roleCounts[participant.teamPosition] || 0) + 1;
                  totalRoleGames++;
                }
              });

              if (totalRoleGames === 0) return null;

              const sortedRoles = Object.entries(roleCounts).sort((a, b) => b[1] - a[1]);
              if (sortedRoles.length === 0) return null;

              const [bestRole, count] = sortedRoles[0];

              if (sortedRoles.length > 1 && sortedRoles[1][1] === count) {
                return (
                  <p className="text-[10px] px-2 py-0.5 rounded-md bg-[#686b82]/12 text-[#484b5e] dark:text-[#9497a9] font-bold uppercase tracking-wider telemetry-nums">
                    Multirole
                  </p>
                );
              }

              const roleName =
                bestRole === 'UTILITY'
                  ? 'Support'
                  : bestRole === 'BOTTOM'
                  ? 'ADC'
                  : bestRole === 'MIDDLE'
                  ? 'Mid'
                  : bestRole.charAt(0) + bestRole.slice(1).toLowerCase();
              return (
                <p className="text-[10px] px-2 py-0.5 rounded-md bg-[#855bfb]/16 border border-[#5741d8]/30 text-[#7132f5] dark:text-[#a78bfa] font-bold uppercase tracking-wider telemetry-nums">
                  {roleName} Main
                </p>
              );
            })()}
          </div>

          <div className="flex items-center space-x-3.5 my-1">
            {rankedData.tier && (
              <div className="w-15 h-15 rounded-xl bg-[#f6f6fa] dark:bg-[#101114] border border-[#dedee5] dark:border-[#686b82]/25 flex items-center justify-center p-1.5 shrink-0">
                <img
                  src={`${communityDragonUrl}/rcp-fe-lol-shared-components/global/default/images/${rankedData.tier.toLowerCase()}.png`}
                  alt={rankedData.tier}
                  className="w-12 h-12 object-contain"
                />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xl font-bold capitalize text-[#101114] dark:text-white leading-tight tracking-tight">
                {rankedData.tier?.toLowerCase() || 'Unranked'} {rankedData.rank}
              </p>
              <div className="flex items-center text-sm text-[#101114] dark:text-[#f4f5f8] space-x-2 mt-1 telemetry-nums">
                <span className="font-bold text-[#7132f5] dark:text-[#a78bfa]">{rankedData.leaguePoints} LP</span>
                <span className="text-[#dedee5] dark:text-[#686b82]/40">|</span>
                <span className="text-xs text-[#686b82] dark:text-[#9497a9]">
                  {rankedData.wins}W / {rankedData.losses}L (
                  <span className={`${getWinRateColorClass(parseFloat(winRate))} font-bold`}>{winRate}%</span>)
                </span>
              </div>
              {totalGames > 0 && (
                <div className="w-full h-1.5 bg-rose-500/25 rounded-full overflow-hidden mt-2.5">
                  <div
                    className="h-full bg-[#149e61] rounded-l-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, (wins / totalGames) * 100))}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* OP.GG Dense Ranked Breakdown */}
          <div className="grid grid-cols-3 gap-1.5 mt-3 pt-2.5 border-t border-[#dedee5] dark:border-[#686b82]/20 text-center telemetry-nums">
            <div className="py-1.5 px-1 rounded-lg bg-[#f6f6fa] dark:bg-[#101114] border border-[#dedee5] dark:border-[#686b82]/20">
              <div className="text-[9px] text-[#686b82] dark:text-[#9497a9] uppercase">Games</div>
              <div className="text-xs font-bold text-[#101114] dark:text-white">{totalGames}</div>
            </div>
            <div className="py-1.5 px-1 rounded-lg bg-[#f6f6fa] dark:bg-[#101114] border border-[#dedee5] dark:border-[#686b82]/20">
              <div className="text-[9px] text-[#686b82] dark:text-[#9497a9] uppercase">Net W/L</div>
              <div className={`text-xs font-bold ${wins - losses >= 0 ? 'text-[#149e61] dark:text-[#34d399]' : 'text-rose-500'}`}>
                {wins - losses >= 0 ? `+${wins - losses}` : wins - losses}
              </div>
            </div>
            <div className="py-1.5 px-1 rounded-lg bg-[#f6f6fa] dark:bg-[#101114] border border-[#dedee5] dark:border-[#686b82]/20">
              <div className="text-[9px] text-[#686b82] dark:text-[#9497a9] uppercase">Queue</div>
              <div className="text-xs font-bold text-[#101114] dark:text-white">Solo</div>
            </div>
          </div>
        </div>

        {/* Card 2: Recent Form */}
        <div className="bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 rounded-xl p-4 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.22)]">
          {summonerData && (
            <RecentChampionStats
              championStats={recentChampionStats}
              overallStats={recentOverallStats}
              selectedChampion={selectedChampion}
              onSelectChampion={onSelectChampion}
            />
          )}

          {recentMiniGames.length > 0 && (
            <div className="mt-2.5 pt-2 border-t border-[#dedee5] dark:border-[#686b82]/20">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#686b82] dark:text-[#9497a9] mb-1.5">
                Recent Matches (Click to Expand)
              </div>
              <div className="grid grid-cols-8 gap-1">
                {recentMiniGames.map((g) => (
                  <button
                    key={g.matchId}
                    type="button"
                    onClick={() => onSelectMatch?.(g.matchId)}
                    title={`${g.championName} (${g.kda}) · ${g.win ? 'Victory' : 'Defeat'}`}
                    className={`group relative rounded-md overflow-hidden border transition-all hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[#7132f5] ${
                      g.win
                        ? 'border-[#149e61]/60 hover:border-[#149e61]'
                        : 'border-rose-500/50 hover:border-rose-500'
                    }`}
                  >
                    <img
                      src={`${CDN_URL}/img/champion/${getCorrectChampionName(g.championName)}.png`}
                      alt={g.championName}
                      loading="lazy"
                      className="w-full aspect-square object-cover"
                    />
                    <span
                      className={`block text-[8px] font-bold leading-tight text-center text-white ${
                        g.win ? 'bg-[#149e61]' : 'bg-rose-600'
                      }`}
                    >
                      {g.win ? 'W' : 'L'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Card 3: Top Champions (Clickable Filter Cards) */}
        <div className="bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 rounded-xl p-4 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.22)] telemetry-nums">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-bold text-[#686b82] dark:text-[#9497a9] uppercase tracking-wider">
              Top Champions
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#855bfb]/16 text-[#7132f5] dark:text-[#a78bfa]">
              {selectedChampion ? `Filter: ${selectedChampion}` : 'Click to Filter'}
            </span>
          </div>

          {topChampions.length > 0 ? (
            <div className="space-y-1.5 my-auto">
              {topChampions.map(champ => {
                const wr = champ.games > 0 ? Math.round((champ.wins / champ.games) * 100) : 0;
                const kda = champ.deaths > 0 ? (champ.kills + champ.assists) / champ.deaths : Infinity;
                const isSelected = selectedChampion === champ.championName;
                return (
                  <button
                    key={champ.championName}
                    type="button"
                    onClick={() => onSelectChampion?.(champ.championName)}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer focus:outline-none ${
                      isSelected
                        ? 'bg-[#7132f5]/16 border-[#7132f5] ring-1 ring-[#7132f5]/40'
                        : 'bg-[#f6f6fa] dark:bg-[#101114] border-[#dedee5] dark:border-[#686b82]/20 hover:border-[#7132f5]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        loading="lazy"
                        src={`${CDN_URL}/img/champion/${getCorrectChampionName(champ.championName)}.png`}
                        alt={champ.championName}
                        className="w-8 h-8 rounded-lg border border-[#dedee5] dark:border-[#686b82]/30 shrink-0 object-cover"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#101114] dark:text-white truncate font-sans">
                          {champ.championName}
                        </div>
                        <div className="text-[10px] text-[#686b82] dark:text-[#9497a9]">
                          {champ.games}G ({champ.wins}W {champ.losses}L) · {kda === Infinity ? 'Perf' : `${kda.toFixed(2)} KDA`}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${
                          wr >= 55
                            ? 'bg-[#149e61]/16 text-[#026b3f] dark:text-[#34d399]'
                            : wr < 45
                            ? 'bg-rose-500/14 text-rose-600 dark:text-rose-400'
                            : 'bg-[#686b82]/12 text-[#686b82] dark:text-[#9497a9]'
                        }`}
                      >
                        {wr}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#686b82] dark:text-[#9497a9] my-auto text-center">
              Play more games to populate top champions.
            </p>
          )}
        </div>

        {/* Card 4: Playstyle Radar */}
        <div className="bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 rounded-xl p-4 shadow-[0_4px_24px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.22)]">
          {summonerData && <PlaystyleRadar matches={matches} puuid={summonerData.puuid} />}
        </div>
      </div>

      {/* Consistency Strengths & Weaknesses Strip */}
      {summonerData && layout !== 'sidebar' && <ConsistencyStats matches={matches} puuid={summonerData.puuid} />}
    </div>
  );
};

export default RankedInfo;

