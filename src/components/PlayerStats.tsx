import React from 'react';
import type { ParticipantDto } from '../types/match';
import RoleIcon from './RoleIcon';
import SummonerSpellIcon from './SummonerSpellIcon';
import RuneIcon from './RuneIcon';
import { useDataDragonStore } from '../store/dataDragonStore';
import { getCorrectChampionName } from '../utils/championNameHelper';
import { getKdaColorClass } from '../utils/colorUtils';
import { calculateLaneCsAt10Comparison, isLanerPosition } from '../utils/statsCalculator';

/**
 * Props for the PlayerStats component.
 */
interface PlayerStatsProps {
  /** The participant data for the player whose stats are being displayed. */
  participant: ParticipantDto;
  /** Callback function to handle clicks on the player's name. */
  onPlayerClick?: (name: string, tag: string) => void;
  /** Flag to indicate if this player is the opponent, which alters the layout. */
  isOpponent?: boolean;
  /** An array of all participants on the same team as the player, used for calculating team-wide stats like KP. */
  teamParticipants: ParticipantDto[];
  /** Flag to show condensed view (hide KDA stats) when true. */
  condensed?: boolean;
  /** The match's gameVersion string (e.g. "16.5.1"), used to guard post-26.1 CS@10 ceiling display. */
  gameVersion?: string;
}

/**
 * Displays a detailed summary of a single player's performance in a match.
 * This includes champion, spells, runes, KDA, CS, and kill participation.
 * It has a different layout when displaying an opponent versus the main player.
 */
const PlayerStats: React.FC<PlayerStatsProps> = ({ participant, onPlayerClick, isOpponent = false, teamParticipants, condensed = false, gameVersion }) => {
  const CDN_URL = useDataDragonStore(state => state.cdnUrl);

  const {
    championName,
    kills,
    deaths,
    assists,
    summoner1Id,
    summoner2Id,
    totalMinionsKilled,
    neutralMinionsKilled,
    teamPosition,
    challenges = {},
    perks = { styles: [] },
    riotIdGameName,
    riotIdTagline,
  } = participant;

  // Calculate derived stats like KDA, total CS, and Kill Participation.
  const kda = ((kills ?? 0) + (assists ?? 0)) / (deaths === 0 ? 1 : (deaths ?? 1));
  const cs = (totalMinionsKilled ?? 0) + (neutralMinionsKilled ?? 0);
  const laneCsAt10 =
    isLanerPosition(teamPosition) &&
    typeof challenges?.laneMinionsFirst10Minutes === 'number' &&
    Number.isFinite(challenges.laneMinionsFirst10Minutes) &&
    challenges.laneMinionsFirst10Minutes >= 0
      ? calculateLaneCsAt10Comparison(challenges.laneMinionsFirst10Minutes, gameVersion, teamPosition)
      : null;

  const laneCsAt10TooltipText = laneCsAt10
    ? laneCsAt10.target !== null
      ? `Lane-only CS @ 10:00: ${laneCsAt10.actual} last-hit / ${laneCsAt10.target} target (${laneCsAt10.targetLabel})`
      : `Lane-only CS @ 10:00: ${laneCsAt10.actual} last-hit`
    : null;

  const csTooltipParts = [`Minions: ${totalMinionsKilled ?? 0}`, `Jungle: ${neutralMinionsKilled ?? 0}`];
  if (laneCsAt10) {
    csTooltipParts.push(
      laneCsAt10.target !== null
        ? `Lane CS @10: ${laneCsAt10.actual} / ${laneCsAt10.target} target (${laneCsAt10.targetLabel})`
        : `Lane CS @10: ${laneCsAt10.actual}`
    );
  } else if (teamPosition === 'JUNGLE' && typeof challenges?.jungleCsBefore10Minutes === 'number') {
    csTooltipParts.push(`Jungle CS @10: ${Math.round(challenges.jungleCsBefore10Minutes)}`);
  }
  const csTooltipContent = csTooltipParts.join(' | ');

  const playerStyles = perks?.styles || [];
  const primaryRune = playerStyles[0]?.selections?.[0]?.perk;
  const secondaryPath = playerStyles[1]?.style;

  // Calculate total kills for the player's team.
  const teamKills = teamParticipants.reduce((acc, p) => acc + (p.kills ?? 0), 0);
  // Calculate the player's kill participation percentage.
  const killParticipation = teamKills > 0 ? (((kills ?? 0) + (assists ?? 0)) / teamKills) * 100 : 0;

  // JSX for the core stats block, shared between main player and opponent views.
  const playerStatsContent = (
    <>
      {/* Champion & Spells */}
      <div className="flex items-center space-x-1.5 shrink-0">
        {!isOpponent && !condensed && (
          <div className="w-4 h-4 hidden lg:block shrink-0">
            <RoleIcon role={teamPosition} className="w-4 h-4" />
          </div>
        )}
        <img
          src={`${CDN_URL}/img/champion/${getCorrectChampionName(championName)}.png`}
          alt={`${championName} Champion Icon`}
          loading="lazy"
          className="w-12 h-12 sm:w-13 sm:h-13 aspect-square object-cover rounded-lg border border-slate-300 dark:border-slate-700 shadow-xs shrink-0"
          data-tooltip-id="player-name-tooltip"
          data-tooltip-content={championName}
        />
        {!condensed && (
          <>
            <div className="flex flex-col space-y-1 shrink-0">
              <SummonerSpellIcon spellId={summoner1Id} className="w-5 h-5 sm:w-6 sm:h-6" />
              <SummonerSpellIcon spellId={summoner2Id} className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="flex flex-col space-y-1 shrink-0">
              <RuneIcon runeId={primaryRune} isKeystone={true} className="w-5 h-5 sm:w-6 sm:h-6" />
              <RuneIcon runeId={secondaryPath} className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
          </>
        )}
      </div>
      {/* KDA */}
      {!condensed && (
        <div className="text-center min-w-0 flex-1 flex flex-col justify-center telemetry-nums leading-tight">
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 whitespace-nowrap tracking-tight">
            <span className="text-emerald-600 dark:text-emerald-400">{kills}</span>
            <span className="text-slate-400 dark:text-slate-500 mx-0.5">/</span>
            <span className="text-rose-600 dark:text-rose-400">{deaths}</span>
            <span className="text-slate-400 dark:text-slate-500 mx-0.5">/</span>
            <span className="text-amber-600 dark:text-amber-400">{assists}</span>
          </p>
          {deaths === 0 ? (
            <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400 mt-0.5 whitespace-nowrap">Perfect KDA</p>
          ) : (
            <p className={`text-xs font-extrabold ${getKdaColorClass(kda)} mt-0.5 whitespace-nowrap`}>{kda.toFixed(2)} KDA</p>
          )}
          <p
            className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5 whitespace-nowrap"
            data-tooltip-id="player-name-tooltip"
            data-tooltip-content={csTooltipContent}
          >
            CS: {cs}
          </p>
          {laneCsAt10 && laneCsAt10TooltipText && (
            <p
              className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-tight flex flex-wrap justify-center gap-x-1"
              data-testid="lane-cs-10"
              title={laneCsAt10TooltipText}
              data-tooltip-id="player-name-tooltip"
              data-tooltip-content={laneCsAt10TooltipText}
            >
              <span className="whitespace-nowrap">CS@10: {laneCsAt10.actual}</span>
              {laneCsAt10.target !== null && (
                <>
                  {' '}
                  <span className="text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    / {laneCsAt10.target} target
                  </span>
                </>
              )}
            </p>
          )}
          <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-0.5 whitespace-nowrap">KP: {killParticipation.toFixed(0)}%</p>
          {(challenges?.soloKills ?? 0) > 0 && (
            <div className="mt-1">
              <p className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 rounded inline-block whitespace-nowrap">Solo Kills: {challenges?.soloKills}</p>
            </div>
          )}
        </div>
      )}
    </>
  );

  // Render the opponent-specific layout, which is more compact and includes their name.
  if (isOpponent) {
    return (
      <div
        className="flex items-center gap-2.5 w-full min-w-0 cursor-pointer group telemetry-nums"
        onClick={(e) => {
          e.stopPropagation();
          if (onPlayerClick && riotIdGameName && riotIdTagline) {
            onPlayerClick(riotIdGameName, riotIdTagline);
          }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            if (onPlayerClick && riotIdGameName && riotIdTagline) {
              onPlayerClick(riotIdGameName, riotIdTagline);
            }
          }
        }}
        aria-label={`View profile for ${riotIdGameName}`}
      >
        <div className="flex items-center space-x-1.5 shrink-0">
          <img
            src={`${CDN_URL}/img/champion/${getCorrectChampionName(championName)}.png`}
            alt={`${championName} Champion Icon`}
            loading="lazy"
            className="w-12 h-12 sm:w-13 sm:h-13 aspect-square object-cover rounded-lg border border-slate-300 dark:border-slate-700 group-hover:border-sky-500 dark:group-hover:border-cyan-400 transition-colors shrink-0"
            data-tooltip-id="player-name-tooltip"
            data-tooltip-content={championName}
          />
          {!condensed && (
            <>
              <div className="flex flex-col space-y-1 shrink-0">
                <SummonerSpellIcon spellId={summoner1Id} className="w-5 h-5 sm:w-6 sm:h-6" />
                <SummonerSpellIcon spellId={summoner2Id} className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="flex flex-col space-y-1 shrink-0">
                <RuneIcon runeId={primaryRune} isKeystone={true} className="w-5 h-5 sm:w-6 sm:h-6" />
                <RuneIcon runeId={secondaryPath} className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
            </>
          )}
        </div>
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <div className="flex flex-wrap items-baseline gap-x-1 leading-snug text-xs" title={`${riotIdGameName}#${riotIdTagline}`}>
            <span className="font-bold text-slate-800 dark:text-slate-200 group-hover:text-sky-600 dark:group-hover:text-cyan-400 transition-colors break-words">
              {riotIdGameName}
            </span>
            <span className="text-slate-400 dark:text-slate-500 whitespace-nowrap">#{riotIdTagline}</span>
          </div>
          {!condensed && (
            <div className="mt-0.5 flex flex-col">
            <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 whitespace-nowrap tracking-tight">
              <span className="text-emerald-600 dark:text-emerald-400">{kills}</span>
              <span className="text-slate-400 dark:text-slate-500 mx-0.5">/</span>
              <span className="text-rose-600 dark:text-rose-400">{deaths}</span>
              <span className="text-slate-400 dark:text-slate-500 mx-0.5">/</span>
              <span className="text-amber-600 dark:text-amber-400">{assists}</span>
            </p>
            {deaths === 0 ? (
              <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400 mt-0.5 whitespace-nowrap">Perfect KDA</p>
            ) : (
              <p className={`text-xs font-extrabold ${getKdaColorClass(kda)} mt-0.5 whitespace-nowrap`}>{kda.toFixed(2)} KDA</p>
            )}
            <p
              className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5 whitespace-nowrap"
              data-tooltip-id="player-name-tooltip"
              data-tooltip-content={csTooltipContent}
            >
              CS: {cs}
            </p>
            {laneCsAt10 && laneCsAt10TooltipText && (
              <p
                className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-tight flex flex-wrap gap-x-1"
                data-testid="lane-cs-10"
                title={laneCsAt10TooltipText}
                data-tooltip-id="player-name-tooltip"
                data-tooltip-content={laneCsAt10TooltipText}
              >
                <span className="whitespace-nowrap">CS@10: {laneCsAt10.actual}</span>
                {laneCsAt10.target !== null && (
                  <>
                    {' '}
                    <span className="text-slate-400 dark:text-slate-500 whitespace-nowrap">
                      / {laneCsAt10.target} target
                    </span>
                  </>
                )}
              </p>
            )}
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-0.5 whitespace-nowrap">KP: {killParticipation.toFixed(0)}%</p>
            {(challenges?.soloKills ?? 0) > 0 && (
              <div className="mt-1">
                <p className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 rounded inline-block whitespace-nowrap">Solo Kills: {challenges?.soloKills}</p>
              </div>
            )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Render the default layout for the main searched player.
  return (
    <div className="flex items-center gap-2 min-w-0 w-full">
      {playerStatsContent}
    </div>
  );
};

export default PlayerStats;
