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
              <div class="text-sm font-bold ${getKdaColorClass(kda)} mt-1">${Number.isFinite(kda) ? `${kda.toFixed(2)} KDA` : '—'}</div>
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
      
      <div className="text-xs border-t border-slate-200 dark:border-slate-800 pt-2.5 space-y-2.5">
        <div className="grid grid-cols-2 gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800/70">
          <div className="flex items-center justify-between gap-1 bg-slate-100/70 dark:bg-[#101114] px-2 py-1 rounded-md">
            <span className="text-sky-600 dark:text-sky-400 font-bold">Blue</span>
            <span className="telemetry-nums">
              <span className="text-slate-600 dark:text-slate-400 font-medium">{overallStats.blueSide.games}G</span>{' '}
              <span className={`font-bold ${getWinRateColorClass(Number(overallStats.blueSide.winRate))}`}>
                ({Number(overallStats.blueSide.winRate).toFixed(0)}%)
              </span>
            </span>
          </div>
          <div className="flex items-center justify-between gap-1 bg-slate-100/70 dark:bg-[#101114] px-2 py-1 rounded-md">
            <span className="text-rose-600 dark:text-rose-400 font-bold">Red</span>
            <span className="telemetry-nums">
              <span className="text-slate-600 dark:text-slate-400 font-medium">{overallStats.redSide.games}G</span>{' '}
              <span className={`font-bold ${getWinRateColorClass(Number(overallStats.redSide.winRate))}`}>
                ({Number(overallStats.redSide.winRate).toFixed(0)}%)
              </span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_44px_62px] gap-x-2 gap-y-1.5 items-center text-slate-500 dark:text-slate-400 telemetry-nums">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Metric</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 text-right">You</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 text-right">Opp</span>

          <span>KDA</span>
          <span className={`text-right font-bold ${Number(overallStats.kda) >= Number(overallStats.oppAvgKda) ? 'text-sky-600 dark:text-cyan-400' : getKdaColorClass(Number(overallStats.kda))}`}>
            {Number.isFinite(Number(overallStats.kda)) ? Number(overallStats.kda).toFixed(2) : '—'}
          </span>
          <span className={`text-right text-[11px] ${Number(overallStats.oppAvgKda) > Number(overallStats.kda) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
            {Number.isFinite(Number(overallStats.oppAvgKda)) ? Number(overallStats.oppAvgKda).toFixed(2) : '—'}
          </span>

          <span>KP</span>
          <span className={`text-right font-semibold ${Number(overallStats.avgKillParticipation) >= Number(overallStats.oppAvgKillParticipation) ? 'text-sky-600 dark:text-cyan-400' : 'text-slate-700 dark:text-slate-300'}`}>
            {Number(overallStats.avgKillParticipation).toFixed(0)}%
          </span>
          <span className={`text-right text-[11px] ${Number(overallStats.oppAvgKillParticipation) > Number(overallStats.avgKillParticipation) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
            {Number(overallStats.oppAvgKillParticipation).toFixed(0)}%
          </span>

          <span>CS/m</span>
          <span className={`text-right font-semibold ${Number(overallStats.avgCsPerMinute) >= Number(overallStats.oppAvgCsPerMinute) ? 'text-sky-600 dark:text-cyan-400' : 'text-slate-700 dark:text-slate-300'}`}>
            {Number(overallStats.avgCsPerMinute).toFixed(1)}
          </span>
          <span className={`text-right text-[11px] ${Number(overallStats.oppAvgCsPerMinute) > Number(overallStats.avgCsPerMinute) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
            {Number(overallStats.oppAvgCsPerMinute).toFixed(1)}
          </span>

          <span>Avg Solokills</span>
          <span className={`text-right font-semibold ${Number(overallStats.avgSoloKills) >= Number(overallStats.oppAvgSoloKills) ? 'text-sky-600 dark:text-cyan-400' : 'text-slate-700 dark:text-slate-300'}`}>
            {Number(overallStats.avgSoloKills).toFixed(1)}
          </span>
          <span className={`text-right text-[11px] ${Number(overallStats.oppAvgSoloKills) > Number(overallStats.avgSoloKills) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
            {Number(overallStats.oppAvgSoloKills).toFixed(1)}
          </span>

          <span>Avg Tower Plates:</span>
          <span className={`text-right font-semibold ${Number(overallStats.avgTurretPlates) >= Number(overallStats.oppAvgTurretPlates) ? 'text-sky-600 dark:text-cyan-400' : 'text-slate-700 dark:text-slate-300'}`}>
            {Number(overallStats.avgTurretPlates).toFixed(1)}
          </span>
          <span className={`text-right text-[11px] ${Number(overallStats.oppAvgTurretPlates) > Number(overallStats.avgTurretPlates) ? 'text-sky-600 dark:text-cyan-400 font-semibold' : 'text-slate-500'}`}>
            {Number(overallStats.oppAvgTurretPlates).toFixed(1)}
          </span>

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
                className="col-span-3 grid grid-cols-[minmax(0,1fr)_44px_62px] gap-x-2 items-center text-[11px]"
                data-testid="avg-lane-cs-10"
                title={tooltipText}
                data-tooltip-id="item-tooltip"
                data-tooltip-content={tooltipText}
              >
                <span>Avg CS@10 ({laneCs10.matchCount}G):</span>
                <span className="text-right font-semibold text-[#7132f5] dark:text-[#a78bfa]">
                  {Number(laneCs10.avgActual).toFixed(1)}
                </span>
                <span className="text-right text-[10px] text-[#686b82] dark:text-[#9497a9] whitespace-nowrap">
                  {showTarget ? `/ ${laneCs10.avgTarget} target` : ''}
                </span>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default RecentChampionStats;