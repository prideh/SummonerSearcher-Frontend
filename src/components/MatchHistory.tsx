import React, { useMemo, useState } from 'react';
import type { MatchDto } from '../types/match';
import MatchHistoryItem from './MatchHistoryItem';
import MatchDetails from './MatchDetails';
import ItemList from './ItemList';
import SummonerSpellIcon from './SummonerSpellIcon';
import RuneIcon from './RuneIcon';
import { Skeleton } from './ui/Skeleton';
import { calculateAverageLaneCsAt10 } from '../utils/statsCalculator';
import { formatDuration, getQueueType } from '../utils/matchHistoryHelper';
import { getCorrectChampionName } from '../utils/championNameHelper';

/**
 * Props for the MatchHistory component.
 */
interface MatchHistoryProps {
  /** The PUUID of the searched summoner. */
  puuid: string;
  /** An array of the summoner's recent matches. */
  matches: MatchDto[];
  /** Callback function to handle clicks on player names within a match. */
  onPlayerClick: (name: string, tag: string) => void;
  /** Callback to load more matches. */
  onLoadMore: () => void;
  /** Whether there are more matches to load. */
  hasMore: boolean;
  /** Whether more matches are currently loading. */
  loadingMore: boolean;
  /** The server region, forwarded to the Details timeline tab. */
  region: string;
  /** Optional champion filter selected from Top Champions or Recent Form. */
  selectedChampionFilter?: string | null;
  /** Callback to clear champion filter. */
  onClearChampionFilter?: () => void;
  /** Optional match ID selected externally (e.g. from Recent Form mini-cards). */
  externalExpandedMatchId?: string | null;
}

type OutcomeFilter = 'all' | 'win' | 'loss';

const SHELF_COUNT = 3;

/**
 * Renders a horizontal shelf of recent champion-art game cards
 * followed by a compact list of earlier games below.
 */
const MatchHistory: React.FC<MatchHistoryProps> = ({
  puuid,
  matches,
  onPlayerClick,
  onLoadMore,
  hasMore,
  loadingMore,
  region,
  selectedChampionFilter,
  onClearChampionFilter,
  externalExpandedMatchId,
}) => {
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all');
  const [expandedShelfMatchId, setExpandedShelfMatchId] = useState<string | null>(null);

  React.useEffect(() => {
    if (externalExpandedMatchId) {
      setExpandedShelfMatchId(externalExpandedMatchId);
    }
  }, [externalExpandedMatchId]);

  const avgLaneCsAt10 = useMemo(
    () => calculateAverageLaneCsAt10(matches, puuid),
    [matches, puuid]
  );

  const filteredMatches = useMemo(() => {
    if (!matches) return [];
    return matches.filter((m) => {
      const p = m.info?.participants?.find((part) => part.puuid === puuid);
      if (selectedChampionFilter) {
        if (!p || (p.championName ?? '').toLowerCase() !== selectedChampionFilter.toLowerCase()) {
          return false;
        }
      }
      if (outcomeFilter === 'all') return true;
      if (!p || p.gameEndedInEarlySurrender) return false;
      return outcomeFilter === 'win' ? Boolean(p.win) : !p.win;
    });
  }, [matches, outcomeFilter, puuid, selectedChampionFilter]);

  if (!matches || matches.length === 0) {
    return (
      <div
        data-testid="match-history-empty"
        className="mt-5 p-6 rounded-xl bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 text-center"
      >
        <p className="text-sm font-semibold text-[#101114] dark:text-white">
          No matches found for this player.
        </p>
        <p className="text-xs text-[#686b82] dark:text-[#9497a9] mt-1">
          This account has no recent match history available in this region.
        </p>
      </div>
    );
  }

  const shelfMatches = filteredMatches.slice(0, SHELF_COUNT);
  const earlierMatches = filteredMatches.slice(SHELF_COUNT);
  const expandedShelfMatch = shelfMatches.find(
    (m) => (m.metadata?.matchId ?? String(m.info?.gameId)) === expandedShelfMatchId
  );

  const showAvgLaneCsTarget = Boolean(
    avgLaneCsAt10 &&
      avgLaneCsAt10.avgTarget !== null &&
      avgLaneCsAt10.targetMatchCount === avgLaneCsAt10.matchCount
  );

  const avgLaneCsAt10Tooltip = avgLaneCsAt10
    ? showAvgLaneCsTarget
      ? `Average lane-only CS @ 10:00 across ${avgLaneCsAt10.matchCount} laner ${avgLaneCsAt10.matchCount === 1 ? 'game' : 'games'}: ${avgLaneCsAt10.avgActual.toFixed(1)} last-hit / ${avgLaneCsAt10.avgTarget} target (${avgLaneCsAt10.targetLabel}; Top/Bot 114, Mid 120)`
      : `Average lane-only CS @ 10:00 across ${avgLaneCsAt10.matchCount} laner ${avgLaneCsAt10.matchCount === 1 ? 'game' : 'games'}: ${avgLaneCsAt10.avgActual.toFixed(1)} last-hit`
    : undefined;

  return (
    <div className="mt-5 space-y-4 w-full min-w-0" data-testid="match-history">
      {/* Match Feed Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 shadow-[0_4px_24px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.22)]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-[#f6f6fa] dark:bg-[#101114] p-0.5 border border-[#dedee5] dark:border-[#686b82]/25">
            {(
              [
                { id: 'all', label: 'All Matches' },
                { id: 'win', label: 'Victories' },
                { id: 'loss', label: 'Defeats' },
              ] as { id: OutcomeFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOutcomeFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  outcomeFilter === tab.id
                    ? 'bg-[#7132f5] text-white shadow-xs'
                    : 'text-[#686b82] dark:text-[#9497a9] hover:text-[#101114] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {selectedChampionFilter && (
            <button
              type="button"
              onClick={onClearChampionFilter}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#855bfb]/16 border border-[#5741d8]/40 text-xs font-semibold text-[#7132f5] dark:text-[#a78bfa] hover:bg-[#855bfb]/25 transition-colors"
            >
              <span>Champion: {selectedChampionFilter}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>

        <span className="text-[11px] font-bold text-[#686b82] dark:text-[#9497a9] telemetry-nums">
          Showing {filteredMatches.length} of {matches.length} loaded games
        </span>
      </div>

      {avgLaneCsAt10 && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 text-xs telemetry-nums"
          data-testid="match-history-avg-lane-cs-10"
          title={avgLaneCsAt10Tooltip}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold uppercase tracking-wider text-[11px] text-[#686b82] dark:text-[#9497a9]">
              Avg Lane CS@10 ({avgLaneCsAt10.matchCount}{' '}
              {avgLaneCsAt10.matchCount === 1 ? 'game' : 'games'}):
            </span>
            <span className="font-bold text-[#7132f5] dark:text-[#a78bfa]">
              {avgLaneCsAt10.avgActual.toFixed(1)}
            </span>
            {showAvgLaneCsTarget && (
              <span className="text-[#686b82] dark:text-[#9497a9] font-medium">
                / {avgLaneCsAt10.avgTarget} target
              </span>
            )}
          </div>
          {showAvgLaneCsTarget && (
            <span className="text-[11px] text-[#686b82] dark:text-[#9497a9]">
              Lane target ({avgLaneCsAt10.targetLabel}; Top/Bot 114, Mid 120)
            </span>
          )}
        </div>
      )}

      {/* Horizontal Shelf of Champion-Art Game Cards */}
      {shelfMatches.length > 0 && (
        <section aria-label="Recent Games Shelf" data-testid="match-history-shelf">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 mb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#686b82] dark:text-[#9497a9] whitespace-nowrap">
              Recent Games
            </h3>
            <span className="text-[11px] text-[#686b82] dark:text-[#9497a9] telemetry-nums">
              Click any card to inspect match details
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {shelfMatches.map((match, idx) => {
              const p = match.info?.participants?.find((part) => part.puuid === puuid);
              if (!p) return null;
              const matchKey = match.metadata?.matchId ?? String(match.info?.gameId ?? idx);
              const isSelected = expandedShelfMatchId === matchKey;
              const isRemake = Boolean(p.gameEndedInEarlySurrender);
              const isWin = Boolean(p.win);
              const kda = ((p.kills ?? 0) + (p.assists ?? 0)) / Math.max(1, p.deaths ?? 1);
              const cs = (p.totalMinionsKilled ?? 0) + (p.neutralMinionsKilled ?? 0);
              const durMin = Math.max(1, (match.info?.gameDuration || 1800) / 60);
              const csm = (cs / durMin).toFixed(1);
              const teamKills =
                match.info?.participants
                  ?.filter((part) => part.teamId === p.teamId)
                  .reduce((acc, part) => acc + (part.kills ?? 0), 0) || 1;
              const kp = Math.round((((p.kills ?? 0) + (p.assists ?? 0)) / teamKills) * 100);
              const mainItems = [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5];
              const primaryRune = p.perks?.styles?.[0]?.selections?.[0]?.perk;
              const secondaryPath = p.perks?.styles?.[1]?.style;

              return (
                <div
                  key={matchKey}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setExpandedShelfMatchId(isSelected ? null : matchKey)
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedShelfMatchId(isSelected ? null : matchKey);
                    }
                  }}
                  className={`w-full min-w-0 rounded-xl overflow-hidden bg-white dark:bg-[#14151a] border transition-all cursor-pointer telemetry-nums shadow-[0_4px_24px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.25)] ${
                    isSelected
                      ? 'border-[#7132f5] ring-2 ring-[#7132f5]/30'
                      : 'border-[#dedee5] dark:border-[#686b82]/25 hover:border-[#7132f5]/60'
                  }`}
                >
                  {/* Champion Splash Art Header */}
                  <div className="relative h-24 w-full overflow-hidden bg-[#101114]">
                    <img
                      src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${getCorrectChampionName(
                        p.championName
                      )}_0.jpg`}
                      alt={p.championName}
                      loading="lazy"
                      className="w-full h-full object-cover object-top"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#14151a] via-[#14151a]/45 to-transparent" />

                    {/* Top badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
                          isRemake
                            ? 'bg-[#686b82]/80 text-white'
                            : isWin
                            ? 'bg-[#149e61]/90 text-white'
                            : 'bg-rose-600/90 text-white'
                        }`}
                      >
                        {isRemake ? 'Remake' : isWin ? 'Victory' : 'Defeat'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#101114]/80 text-[#f4f5f8] text-[10px] font-semibold backdrop-blur-sm">
                        {getQueueType(match.info?.queueId)} · {formatDuration(match.info?.gameDuration)}
                      </span>
                    </div>

                    {/* Champion Name + Spells/Runes at bottom of splash */}
                    <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between">
                      <div>
                        <div className="text-sm font-bold text-white leading-tight font-sans">
                          {p.championName}
                        </div>
                        <div className="text-[10px] text-[#9497a9] uppercase tracking-wider">
                          {p.teamPosition === 'UTILITY'
                            ? 'Support'
                            : p.teamPosition === 'BOTTOM'
                            ? 'ADC'
                            : p.teamPosition === 'MIDDLE'
                            ? 'Mid'
                            : p.teamPosition || 'Fill'}
                        </div>
                      </div>
                      {(p.summoner1Id || p.summoner2Id || primaryRune || secondaryPath) && (
                        <div className="flex items-center gap-1">
                          {p.summoner1Id ? <SummonerSpellIcon spellId={p.summoner1Id} className="w-5 h-5" /> : null}
                          {p.summoner2Id ? <SummonerSpellIcon spellId={p.summoner2Id} className="w-5 h-5" /> : null}
                          {primaryRune ? <RuneIcon runeId={primaryRune} isKeystone={true} className="w-5 h-5" /> : null}
                          {secondaryPath ? <RuneIcon runeId={secondaryPath} className="w-5 h-5" /> : null}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <div className="text-base font-bold text-[#101114] dark:text-white">
                        {p.kills} <span className="text-[#686b82]">/</span>{' '}
                        <span className="text-rose-500">{p.deaths}</span>{' '}
                        <span className="text-[#686b82]">/</span> {p.assists}
                      </div>
                      <span className="text-xs font-bold text-[#7132f5] dark:text-[#a78bfa]">
                        {p.deaths === 0 ? 'Perfect' : `${kda.toFixed(2)} KDA`}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center py-1.5 px-2 rounded-lg bg-[#f6f6fa] dark:bg-[#101114] border border-[#dedee5] dark:border-[#686b82]/20 text-[11px]">
                      <div>
                        <div className="text-[9px] text-[#686b82] dark:text-[#9497a9] uppercase">CS</div>
                        <div className="font-bold text-[#101114] dark:text-white">
                          {cs} ({csm})
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-[#686b82] dark:text-[#9497a9] uppercase">KP</div>
                        <div className="font-bold text-[#101114] dark:text-white">{kp}%</div>
                      </div>
                      <div>
                        <div className="text-[9px] text-[#686b82] dark:text-[#9497a9] uppercase">Gold</div>
                        <div className="font-bold text-[#101114] dark:text-white">
                          {((p.goldEarned || 0) / 1000).toFixed(1)}k
                        </div>
                      </div>
                    </div>

                    {mainItems.some(Boolean) && (
                      <div className="pt-0.5 flex justify-center">
                        <ItemList mainItems={mainItems} trinket={p.item6} />
                      </div>
                    )}

                    <div className="pt-1.5 border-t border-[#dedee5] dark:border-[#686b82]/20 flex items-center justify-between text-[10px] font-semibold">
                      <span className="text-[#686b82] dark:text-[#9497a9]">
                        {match.info?.gameDuration ? `${Math.round(match.info.gameDuration / 60)}m` : ''}
                      </span>
                      <span className={isSelected ? 'text-[#7132f5] dark:text-[#a78bfa]' : 'text-[#686b82] dark:text-[#9497a9]'}>
                        {isSelected ? 'Hide Scoreboard ▴' : 'Scoreboard ▾'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {expandedShelfMatch && (
            <div
              data-testid="expanded-shelf-scoreboard"
              className="mt-3 rounded-xl overflow-hidden border border-[#7132f5]/50 bg-white dark:bg-[#14151a] shadow-[0_6px_28px_rgba(113,50,245,0.12)]"
            >
              <div className="flex items-center justify-between px-4 py-2 bg-[#f6f6fa] dark:bg-[#101114] border-b border-[#dedee5] dark:border-[#686b82]/25">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7132f5] dark:text-[#a78bfa]">
                  Match Scoreboard &amp; Details
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedShelfMatchId(null)}
                  className="text-xs font-semibold text-[#686b82] dark:text-[#9497a9] hover:text-[#101114] dark:hover:text-white px-2 py-0.5 rounded-md hover:bg-[#855bfb]/10 transition-colors"
                >
                  Close ✕
                </button>
              </div>
              <MatchDetails
                match={expandedShelfMatch}
                puuid={puuid}
                onPlayerClick={onPlayerClick}
                id={`shelf-match-details-${expandedShelfMatch.info?.gameId}`}
                region={region}
              />
            </div>
          )}
        </section>
      )}

      {/* Compact List of Earlier Games Below */}
      {earlierMatches.length > 0 && (
        <section aria-label="Earlier Games" data-testid="match-history-earlier" className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#686b82] dark:text-[#9497a9]">
            Earlier Games
          </h3>
          <div className="space-y-2">
            {earlierMatches.map((match, index) => (
              <MatchHistoryItem
                key={match.metadata?.matchId ?? `earlier-${index}`}
                match={match}
                puuid={puuid}
                onPlayerClick={onPlayerClick}
                region={region}
              />
            ))}
          </div>
        </section>
      )}

      {loadingMore && (
        <div className="space-y-2.5 mt-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton
              key={`skeleton-${i}`}
              className="h-[116px] w-full rounded-xl bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25"
            />
          ))}
        </div>
      )}

      {hasMore && !loadingMore && (
        <div className="mt-5 text-center">
          <button
            onClick={onLoadMore}
            disabled={loadingMore}
            className="bg-white hover:bg-[#f6f6fa] dark:bg-[#14151a] dark:hover:bg-[#1a1c24] border border-[#dedee5] dark:border-[#686b82]/35 text-[#101114] dark:text-[#f4f5f8] text-xs font-bold uppercase tracking-wider py-2.5 px-8 rounded-xl shadow-xs focus:outline-none focus:ring-2 focus:ring-[#7132f5] transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Load More
          </button>
        </div>
      )}
    </div>
  );
};

export default MatchHistory;

