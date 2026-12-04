import React, { useMemo } from 'react';
import type { MatchDto } from '../types/match';
import { camelCaseToTitleCase } from '../utils/formatters';
import { calculateConsistency } from '../utils/statsCalculator';

interface ConsistencyStatsProps {
  matches: MatchDto[];
  puuid: string;
}

const ConsistencyStats: React.FC<ConsistencyStatsProps> = ({ matches, puuid }) => {
  const consistentStats = useMemo(() => {
    return calculateConsistency(matches, puuid);
  }, [matches, puuid]);

  if (!consistentStats || (consistentStats.bestStats.length === 0 && consistentStats.worstStats.length === 0)) {
      return null; 
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 telemetry-nums">
        {consistentStats.bestStats.length > 0 && (
            <div className="bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 rounded-xl p-3.5 text-center md:text-left">
                <h3 className="text-[11px] font-bold text-[#149e61] dark:text-[#34d399] uppercase tracking-wider mb-2">Top Strengths</h3>
                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {consistentStats.bestStats.slice(0, 3).map(stat => {
                        const displayName = camelCaseToTitleCase(stat.key);
                        const pct = Math.min(100, Math.max(0, Number(stat.consistency)));
                        return (
                            <li key={stat.key} className="relative overflow-hidden text-xs text-[#101114] dark:text-[#f4f5f8] bg-[#f6f6fa] dark:bg-[#101114] px-2.5 py-1.5 rounded-lg border border-[#dedee5] dark:border-[#686b82]/20">
                                <div
                                    className="pointer-events-none absolute inset-y-0 left-0 bg-[#149e61]/14"
                                    style={{ width: `${pct}%` }}
                                />
                                <div className="relative flex justify-between items-center gap-1">
                                    <span className="flex-1 min-w-0 truncate font-sans font-medium" title={displayName}>{displayName}</span>
                                    <span className="font-bold text-[#149e61] dark:text-[#34d399] whitespace-nowrap">{pct.toFixed(0)}%</span>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        )}

        {consistentStats.worstStats.length > 0 && (
            <div className="bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 rounded-xl p-3.5 text-center md:text-left">
                <h3 className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider mb-2">Top Weaknesses</h3>
                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {consistentStats.worstStats.slice(0, 3).map(stat => {
                        const displayName = camelCaseToTitleCase(stat.key);
                        const pct = Math.min(100, Math.max(0, Number(stat.lossConsistency)));
                        return (
                            <li key={stat.key} className="relative overflow-hidden text-xs text-[#101114] dark:text-[#f4f5f8] bg-[#f6f6fa] dark:bg-[#101114] px-2.5 py-1.5 rounded-lg border border-[#dedee5] dark:border-[#686b82]/20">
                                <div
                                    className="pointer-events-none absolute inset-y-0 left-0 bg-rose-500/14"
                                    style={{ width: `${pct}%` }}
                                />
                                <div className="relative flex justify-between items-center gap-1">
                                    <span className="flex-1 min-w-0 truncate font-sans font-medium" title={displayName}>{displayName}</span>
                                    <span className="font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">{pct.toFixed(0)}%</span>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        )}
    </div>
  );
};

export default ConsistencyStats;

