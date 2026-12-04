import React from 'react';
import { getCorrectChampionName } from '../utils/championNameHelper';
import { getKdaColorClass, getWinRateColorClass } from '../utils/colorUtils';
import { useDataDragonStore } from '../store/dataDragonStore';
import type { ChampionStats, OverallStats } from '../types/summoner';

/**
 * Props for the RecentChampionStats component.
 */
interface RecentChampionStatsProps {
  championStats: ChampionStats[];
  overallStats: OverallStats | null;
  selectedChampion?: string | null;
  onSelectChampion?: (championName: string) => void;
}

/**
 * Displays aggregated statistics for a summoner's most played champions
 * and overall performance metrics like win rate, KDA, and CS/min.
 */
const RecentChampionStats: React.FC<RecentChampionStatsProps> = ({
  championStats,
  overallStats,
  selectedChampion,
  onSelectChampion,
}) => {
  const CDN_URL = useDataDragonStore(state => state.cdnUrl);

  if (!overallStats || (championStats.length === 0 && overallStats.wins + overallStats.losses === 0)) {
    return <p className="text-sm text-[#686b82] dark:text-[#9497a9] mt-4">Not enough recent games to show champion stats.</p>;
  }

  return (
    <div className="text-center md:text-left telemetry-nums">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-[11px] font-bold text-[#686b82] dark:text-[#9497a9] uppercase tracking-wider">
          Recent Form · {overallStats.wins + overallStats.losses}G
        </h3>
        <div className="text-xs text-right">
          <span className={`font-bold ${getWinRateColorClass(Number(overallStats.winRate))}`}>
            {overallStats.wins}W {overallStats.losses}L ({Number(overallStats.winRate).toFixed(0)}%)
          </span>
        </div>
      </div>
      <div className="flex space-x-1.5 justify-center md:justify-start mb-2.5">
        {championStats.slice(0, 5).map(stat => {
          const winRate = stat.games > 0 ? ((stat.wins / stat.games) * 100).toFixed(0) : 0;
          const kda = stat.deaths > 0 ? ((stat.kills + stat.assists) / stat.deaths) : Infinity;
          const avgKda = `${(stat.kills / stat.games).toFixed(1)} / ${(stat.deaths / stat.games).toFixed(1)} / ${(stat.assists / stat.games).toFixed(1)}`;
          const isSelected = selectedChampion === stat.championName;

          // Tooltip content with detailed stats for each champion.
          const tooltipContent = `
            <div class="text-center">
              <div class="font-bold text-gray-100">${stat.championName}</div>
              <div class="text-sm font-bold ${getWinRateColorClass(Number(winRate))}">${winRate}% WR <span class="text-gray-500">(${stat.games} G)</span></div>
              <div class="text-sm font-bold ${getKdaColorClass(kda)} mt-1">${kda === Infinity ? 'Infinite' : kda.toFixed(2)} KDA</div>
              <div class="text-xs text-gray-500">${avgKda}</div>
              ${stat.soloKills > 0 ? `<div class="text-xs text-yellow-400 mt-1">Solo Kills: ${stat.soloKills}</div>` : ''}
            </div>
          `;

          return (
            <button
              key={stat.championName}
              type="button"
              onClick={() => onSelectChampion?.(stat.championName)}
              title={`Filter matches by ${stat.championName}`}
              className={`rounded-lg p-0.5 transition-all focus:outline-none ${
                isSelected
                  ? 'ring-2 ring-[#7132f5] bg-[#7132f5]/20'
                  : 'hover:scale-105'
              }`}
            >
              <img 
                loading="lazy"
                src={`${CDN_URL}/img/champion/${getCorrectChampionName(stat.championName)}.png`} 
                alt={stat.championName} 
                className="w-10 h-10 rounded-md border border-[#dedee5] dark:border-[#686b82]/35 hover:border-[#7132f5] object-cover"
                data-tooltip-id="item-tooltip"
                data-tooltip-content={tooltipContent}
              />
            </button>
          );
        })}
      </div>
      
      <div className="text-xs border-t border-slate-200 dark:border-slate-800 pt-2.5 flex justify-between items-start">
          <div className="flex flex-col space-y-1.5">
              <div className="flex items-center space-x-1">
                  <span className="text-sky-600 dark:text-sky-400 font-bold">Blue:</span>
                  <span className="text-slate-600 dark:text-slate-400 font-medium">{overallStats.blueSide.games}G</span>
                  <span className={`font-bold ${getWinRateColorClass(Number(overallStats.blueSide.winRate))}`}>({Number(overallStats.blueSide.winRate).toFixed(0)}%)</span>
              </div>
              <div className="flex items-center space-x-1">
                  <span className="text-rose-600 dark:text-rose-400 font-bold">Red:</span>
                  <span className="text-slate-600 dark:text-slate-400 font-medium">{overallStats.redSide.games}G</span>
                  <span className={`font-bold ${getWinRateColorClass(Number(overallStats.redSide.winRate))}`}>({Number(overallStats.redSide.winRate).toFixed(0)}%)</span>
              </div>
          </div>
          <div className="flex flex-col space-y-0.5 text-slate-500 dark:text-slate-400 text-right">
              <div className="text-[10px] text-slate-400 dark:text-slate-500 mb-0.5 font-bold uppercase tracking-wider">You <span className="text-slate-300 dark:text-slate-600">vs</span> Opp</div>
              <div className="flex items-center justify-end space-x-1">
                  <span>KDA:</span>
                  <div className="flex items-center space-x-1">
                    <span className={`font-bold ${Number(overallStats.kda) >= Number(overallStats.oppAvgKda) ? 'text-sky-600 dark:text-cyan-400' : getKdaColorClass(Number(overallStats.kda))}`}>
                      {Number(overallStats.kda) === Infinity ? 'Inf' : Number(overallStats.kda).toFixed(2)}
                    </span>
                    <span className={`text-[10px] ${Number(overallStats.oppAvgKda) > Number(overallStats.kda) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
                      ({Number(overallStats.oppAvgKda) === Infinity ? 'Inf' : Number(overallStats.oppAvgKda).toFixed(2)})
                    </span>
                  </div>
              </div>
              <div className="flex items-center justify-end space-x-1">
                  <span>KP:</span>
                  <div className="flex items-center space-x-1">
                    <span className={`font-semibold ${Number(overallStats.avgKillParticipation) >= Number(overallStats.oppAvgKillParticipation) ? 'text-sky-600 dark:text-cyan-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      {Number(overallStats.avgKillParticipation).toFixed(0)}%
                    </span>
                    <span className={`text-[10px] ${Number(overallStats.oppAvgKillParticipation) > Number(overallStats.avgKillParticipation) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
                      ({Number(overallStats.oppAvgKillParticipation).toFixed(0)}%)
                    </span>
                  </div>
              </div>
              <div className="flex items-center justify-end space-x-1">
                  <span>CS/m:</span>
                  <div className="flex items-center space-x-1">
                    <span className={`font-semibold ${Number(overallStats.avgCsPerMinute) >= Number(overallStats.oppAvgCsPerMinute) ? 'text-sky-600 dark:text-cyan-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      {Number(overallStats.avgCsPerMinute).toFixed(1)}
                    </span>
                    <span className={`text-[10px] ${Number(overallStats.oppAvgCsPerMinute) > Number(overallStats.avgCsPerMinute) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
                      ({Number(overallStats.oppAvgCsPerMinute).toFixed(1)})
                    </span>
                  </div>
              </div>
              <div className="flex items-center justify-end space-x-1">
                  <span>Avg Solokills:</span>
                  <div className="flex items-center space-x-1">
                    <span className={`font-semibold ${Number(overallStats.avgSoloKills) >= Number(overallStats.oppAvgSoloKills) ? 'text-sky-600 dark:text-cyan-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      {Number(overallStats.avgSoloKills).toFixed(1)}
                    </span>
                    <span className={`text-[10px] ${Number(overallStats.oppAvgSoloKills) > Number(overallStats.avgSoloKills) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
                      ({Number(overallStats.oppAvgSoloKills).toFixed(1)})
                    </span>
                  </div>
              </div>
              <div className="flex items-center justify-end space-x-1">
                  <span>Avg Tower Plates:</span>
                  <div className="flex items-center space-x-1">
                    <span className={`font-semibold ${Number(overallStats.avgTurretPlates) >= Number(overallStats.oppAvgTurretPlates) ? 'text-sky-600 dark:text-cyan-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      {Number(overallStats.avgTurretPlates).toFixed(1)}
                    </span>
                    <span className={`text-[10px] ${Number(overallStats.oppAvgTurretPlates) > Number(overallStats.avgTurretPlates) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
                      ({Number(overallStats.oppAvgTurretPlates).toFixed(1)})
                    </span>
                  </div>
              </div>
              {overallStats.avgLaneCsAt10 && overallStats.avgLaneCsAt10.matchCount > 0 && (() => {
                const laneCs10 = overallStats.avgLaneCsAt10;
                const showTarget =
                  laneCs10.avgTarget !== null &&
                  laneCs10.targetMatchCount === laneCs10.matchCount;
                const tooltipText = showTarget
                  ? `Average lane-only CS @ 10:00 across ${laneCs10.matchCount} laner ${laneCs10.matchCount === 1 ? 'game' : 'games'}: ${Number(laneCs10.avgActual).toFixed(1)} last-hit / ${laneCs10.avgTarget} target (${laneCs10.targetLabel}; Top/Bot 114, Mid 120)`
                  : `Average lane-only CS @ 10:00 across ${laneCs10.matchCount} laner ${laneCs10.matchCount === 1 ? 'game' : 'games'}: ${Number(laneCs10.avgActual).toFixed(1)} last-hit`;
                return (
                  <div
                    className="flex items-center justify-end space-x-1 whitespace-nowrap text-[11px]"
                    data-testid="avg-lane-cs-10"
                    title={tooltipText}
                    data-tooltip-id="item-tooltip"
                    data-tooltip-content={tooltipText}
                  >
                    <span>Avg CS@10 ({laneCs10.matchCount}G):</span>
                    <div className="flex items-center space-x-1">
                      <span className="font-semibold text-[#7132f5] dark:text-[#a78bfa]">
                        {Number(laneCs10.avgActual).toFixed(1)}
                      </span>
                      {showTarget && (
                        <span className="text-[10px] text-[#686b82] dark:text-[#9497a9]">
                          / {laneCs10.avgTarget} target
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}
          </div>
      </div>
    </div>
  );
};

export default RecentChampionStats;