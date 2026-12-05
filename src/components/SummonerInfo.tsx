import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';
import type { SummonerData } from '../types/summoner';
import type { MatchDto } from '../types/match';
import RankedInfo from './RankedInfo';
import ConsistencyStats from './ConsistencyStats';
import { useTimeAgo } from '../hooks/useTimeAgo';
import { useDataDragonStore } from '../store/dataDragonStore';
import { useAuthStore, isSameStarredProfile } from '../store/authStore';
import AiAnalysisModal, { type AiContextData } from './AiAnalysisModal';
import { chatWithAi } from '../api/ai';
import { getLiveGame } from '../api/riot';
import LiveGameDisplay, { type CurrentGameInfo } from './LiveGameDisplay';
import {
  buildAiContext,
  buildCoachGreetingMessage,
  generatePersonalizedSuggestions,
  parseAiResponseWithSuggestions,
} from '../utils/aiContextBuilder';
import { analyzeTimelines, prepareCoachTimelines } from '../api/timeline';
import TimelineAnalysisModal from './TimelineAnalysisModal';
import {
  normalizeCoachTimelinePreparationResultDto,
  type CoachTimelineCoverageContext,
  type TimelineAnalysisDto,
} from '../types/timeline';
import { resolveImprovementStats } from '../utils/improvementStatsHelper';
import { getCorrectChampionName } from '../utils/championNameHelper';

const SUMMARY_PROMPT =
  'Give me a concise 2-3 sentence executive summary of my recent performance, key strength, and #1 focus area.';
const CHAT_EXPIRATION_TIME = 30 * 60 * 1000;
const MAX_COACH_PREP_MATCH_IDS = 20;
export const BACKEND_DEFAULT_COACH_PREP_DEADLINE_MS = 12_000;
export const DEFAULT_COACH_PREP_TRANSPORT_GRACE_MS = 3_000;
export const DEFAULT_COACH_PREP_AWAIT_TIMEOUT_MS =
  BACKEND_DEFAULT_COACH_PREP_DEADLINE_MS + DEFAULT_COACH_PREP_TRANSPORT_GRACE_MS;
const SYNTHETIC_FIXTURE_PUUID = 'fixture-puuid-coach-evidence';

type CoachPrepLifecycleStatus =
  | 'IDLE'
  | 'PREPARING'
  | 'COMPLETE'
  | 'PARTIAL'
  | 'BLOCKED'
  | 'TIMEOUT'
  | 'ERROR';

interface ScopedTimelineState {
  playerKey: string;
  profileStamp: string;
  status: CoachPrepLifecycleStatus;
  analysis: TimelineAnalysisDto | null;
  coverage: CoachTimelineCoverageContext | null;
}

interface InFlightCoachPrep {
  requestId: number;
  playerKey: string;
  profileStamp: string;
  controller: AbortController;
  promise: Promise<ScopedTimelineState | null>;
}

const isAbortLikeError = (err: unknown, signal: AbortSignal): boolean => {
  if (signal.aborted) return true;
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: unknown; code?: unknown };
  return (
    candidate.name === 'AbortError' ||
    candidate.name === 'CanceledError' ||
    candidate.code === 'ERR_CANCELED'
  );
};

const isTimeoutLikeError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { code?: unknown; message?: unknown };
  if (candidate.code === 'ECONNABORTED' || candidate.code === 'ETIMEDOUT') {
    return true;
  }
  return typeof candidate.message === 'string' && /timeout|timed out/i.test(candidate.message);
};

const collectCandidateMatchIds = (
  visibleMatches: MatchDto[],
  summonerData: SummonerData
): string[] => {
  const seen = new Set<string>();
  const pushId = (raw: string | undefined | null) => {
    if (typeof raw !== 'string') return;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed) || seen.size >= MAX_COACH_PREP_MATCH_IDS) return;
    seen.add(trimmed);
  };

  for (const m of visibleMatches || []) {
    pushId(m?.metadata?.matchId);
  }
  if (seen.size === 0) {
    for (const m of summonerData.recentMatches || []) {
      pushId(m?.metadata?.matchId);
    }
  }
  return Array.from(seen);
};

const buildFallbackAiSummary = (summoner: SummonerData, sigChamp: string | null): string => {
  const rank = summoner.soloQueueRank
    ? `${summoner.soloQueueRank.tier} ${summoner.soloQueueRank.rank} (${summoner.soloQueueRank.leaguePoints} LP)`
    : 'Unranked';
  const winRate =
    summoner.overallStats?.winRate !== undefined
      ? `${Math.round(summoner.overallStats.winRate)}% WR`
      : summoner.soloQueueRank
      ? `${Math.round(
          (summoner.soloQueueRank.wins /
            Math.max(1, summoner.soloQueueRank.wins + summoner.soloQueueRank.losses)) *
            100
        )}% WR`
      : null;
  const rawKda = Number(summoner.overallStats?.kda);
  const kda =
    summoner.overallStats?.kda !== undefined && Number.isFinite(rawKda)
      ? `${rawKda.toFixed(2)} KDA`
      : null;
  const statsBits = [rank, winRate, kda].filter(Boolean).join(' • ');
  const champBit = sigChamp ? ` with **${sigChamp}** as your signature pick` : '';
  return `**${summoner.gameName}#${summoner.tagLine}** is currently sitting at **${statsBits}**${champBit}. Click to continue this conversation in AI Coach for a full breakdown of your laning, macro, and #1 climb priority.`;
};

/**
 * Props for the SummonerInfo component.
 */
interface SummonerInfoProps {
  /** The data object for the searched summoner. */
  summonerData: SummonerData;
  /** Callback function to handle the refresh action. */
  handleRefresh: () => void;
  /** Boolean indicating if a refresh is currently in progress. */
  loading: boolean;
  /** Boolean indicating if a refresh operation is in progress (keeps data visible). */
  refreshing: boolean;
  /** The subset of matches currently visible in the match history. */
  visibleMatches: MatchDto[];
  /** Callback function to handle clicks on player names. */
  onPlayerClick: (name: string, tag: string) => void;
  /** Callback to open the full seasonal profile. */
  onViewProfile: () => void;
  /** Boolean indicating if the full profile is currently shown. */
  showFullProfile: boolean;
  /** Optional explicit override indicating whether this profile is starred. */
  isStarred?: boolean;
  /** Optional callback when toggling the star state. */
  onToggleStar?: () => void;
  /** Optional finite wait ceiling (ms) for in-flight timeline preparation before sending the first coach prompt. */
  coachPrepAwaitTimeoutMs?: number;
  /** Currently selected champion filter, if any. */
  selectedChampion?: string | null;
  /** Callback when a champion card is clicked to filter matches. */
  onSelectChampion?: (championName: string) => void;
  /** Callback when a recent match mini-card is clicked. */
  onSelectMatch?: (matchId: string) => void;
  /** Right-hand content (e.g. MatchHistory) rendered inside the OP.GG two-column layout. */
  children?: React.ReactNode;
}

type ProfileTab = 'overview' | 'champions' | 'matches';

/**
 * Displays the main profile card for a searched summoner.
 * It includes their profile icon, Riot ID, level, and a "Refresh" button.
 * It also contains the `RankedInfo` component to show ranked statistics.
 */
const SummonerInfo: React.FC<SummonerInfoProps> = ({
  summonerData,
  handleRefresh,
  loading,
  refreshing,
  visibleMatches,
  onPlayerClick,
  onViewProfile,
  showFullProfile,
  isStarred: isStarredProp,
  onToggleStar,
  coachPrepAwaitTimeoutMs = DEFAULT_COACH_PREP_AWAIT_TIMEOUT_MS,
  selectedChampion,
  onSelectChampion,
  onSelectMatch,
  children,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [timeAgo, ref] = useTimeAgo(new Date(summonerData.lastUpdated).getTime());
  const CDN_URL = useDataDragonStore(state => state.cdnUrl);
  const starredProfile = useAuthStore(state => state?.starredProfile ?? null);
  const toggleStarredProfile = useAuthStore(state => state?.toggleStarredProfile);
  const isStarred = isStarredProp !== undefined
    ? isStarredProp
    : isSameStarredProfile(starredProfile, summonerData);

  const handleStarClick = () => {
    if (onToggleStar) {
      onToggleStar();
      return;
    }
    if (toggleStarredProfile) {
      const nowStarred = toggleStarredProfile({
        puuid: summonerData.puuid,
        gameName: summonerData.gameName,
        tagLine: summonerData.tagLine,
        region: summonerData.region,
        profileIconId: summonerData.profileIconId,
        summonerLevel: summonerData.summonerLevel,
      });
      if (nowStarred) {
        toast.success(`Starred ${summonerData.gameName}#${summonerData.tagLine} as your landing page profile`);
      } else {
        toast.info(`Removed ${summonerData.gameName}#${summonerData.tagLine} as landing page profile`);
      }
    }
  };
  const [showAiModal, setShowAiModal] = useState(false);
  const [liveGameData, setLiveGameData] = useState<CurrentGameInfo | null>(null);
  const [loadingLiveGame, setLoadingLiveGame] = useState(false);
  const [showLiveGame, setShowLiveGame] = useState(false);
  const [liveGameError, setLiveGameError] = useState<string | null>(null);

  const normalizedRegion = (summonerData.region || '').trim().toLowerCase();
  const trimmedPuuid = (summonerData.puuid || '').trim();
  const playerKey = `${normalizedRegion}:${trimmedPuuid}`;
  const candidateMatchIds = useMemo(
    () => collectCandidateMatchIds(visibleMatches, summonerData),
    [visibleMatches, summonerData]
  );
  const hasAnyCandidateGames =
    candidateMatchIds.length > 0 ||
    (summonerData.totalMatches ?? 0) > 0 ||
    (summonerData.improvementStats?.totalGamesConsidered ?? 0) > 0;
  const profileStamp = `${playerKey}|${summonerData.lastUpdated || ''}|${candidateMatchIds.join(',')}|${summonerData.totalMatches ?? 0}|${summonerData.improvementStats?.totalGamesConsidered ?? 0}`;

  // Scoped timeline state — synchronously invalidated if playerKey or profileStamp changes
  const [scopedTimeline, setScopedTimeline] = useState<ScopedTimelineState>({
    playerKey,
    profileStamp,
    status: 'IDLE',
    analysis: null,
    coverage: null,
  });
  const [loadingManualTimeline, setLoadingManualTimeline] = useState(false);
  const [unavailableTimelineStamp, setUnavailableTimelineStamp] = useState<string | null>(null);
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [aiInitialMessage, setAiInitialMessage] = useState<string | undefined>(undefined);

  const scopedTimelineRef = useRef<ScopedTimelineState>(scopedTimeline);
  const inFlightPrepRef = useRef<InFlightCoachPrep | null>(null);
  const attemptedPrepStampRef = useRef<string | null>(null);
  const nextPrepRequestIdRef = useRef(0);
  const latestInputsRef = useRef({
    summonerData,
    visibleMatches,
    normalizedRegion,
    trimmedPuuid,
    playerKey,
    profileStamp,
    candidateMatchIds,
    hasAnyCandidateGames,
    showAiModal,
    refreshing,
  });

  latestInputsRef.current = {
    summonerData,
    visibleMatches,
    normalizedRegion,
    trimmedPuuid,
    playerKey,
    profileStamp,
    candidateMatchIds,
    hasAnyCandidateGames,
    showAiModal,
    refreshing,
  };

  const commitScopedTimeline = useCallback((next: ScopedTimelineState) => {
    scopedTimelineRef.current = next;
    setScopedTimeline(next);
  }, []);

  const abortInFlightCoachPrep = useCallback(
    (resetStatusToIdle: boolean) => {
      const active = inFlightPrepRef.current;
      if (active) {
        if (attemptedPrepStampRef.current === active.profileStamp) {
          attemptedPrepStampRef.current = null;
        }
        inFlightPrepRef.current = null;
        nextPrepRequestIdRef.current += 1;
        active.controller.abort();
      }
      if (
        resetStatusToIdle &&
        scopedTimelineRef.current.profileStamp === latestInputsRef.current.profileStamp &&
        scopedTimelineRef.current.status === 'PREPARING'
      ) {
        commitScopedTimeline({
          playerKey: latestInputsRef.current.playerKey,
          profileStamp: latestInputsRef.current.profileStamp,
          status: 'IDLE',
          analysis: null,
          coverage: null,
        });
      }
    },
    [commitScopedTimeline]
  );

  // Abort stale in-flight coach preparation when switching summoners, refreshing profile, or unmounting
  const prevPlayerKeyRef = useRef(playerKey);
  useEffect(() => {
    if (prevPlayerKeyRef.current !== playerKey) {
      prevPlayerKeyRef.current = playerKey;
      attemptedPrepStampRef.current = null;
      setShowAiModal(false);
      setShowTimelineModal(false);
      setAiInitialMessage(undefined);
    }
  }, [playerKey]);

  useEffect(() => {
    const active = inFlightPrepRef.current;
    if (refreshing) {
      attemptedPrepStampRef.current = null;
      if (active) {
        abortInFlightCoachPrep(true);
      }
      if (scopedTimelineRef.current.status !== 'IDLE') {
        commitScopedTimeline({
          playerKey,
          profileStamp,
          status: 'IDLE',
          analysis: null,
          coverage: null,
        });
      }
      return;
    }
    if (active && active.profileStamp !== profileStamp) {
      abortInFlightCoachPrep(true);
    }
  }, [playerKey, profileStamp, refreshing, abortInFlightCoachPrep, commitScopedTimeline]);

  useEffect(() => {
    return () => {
      const active = inFlightPrepRef.current;
      if (active) {
        inFlightPrepRef.current = null;
        nextPrepRequestIdRef.current += 1;
        active.controller.abort();
      }
    };
  }, []);

  const activeScoped =
    !refreshing && scopedTimeline.profileStamp === profileStamp ? scopedTimeline : null;
  const timelineAnalysis = activeScoped?.analysis ?? null;
  const timelineCoverage = activeScoped?.coverage ?? null;
  const loadingCoachTimeline =
    activeScoped?.status === 'PREPARING' || loadingManualTimeline;

  // AI Summary state for starred profile
  const [aiSummaryText, setAiSummaryText] = useState<string | null>(null);
  const [aiSummarySuggestions, setAiSummarySuggestions] = useState<string[]>([]);
  const [loadingAiSummary, setLoadingAiSummary] = useState(false);

  // Resolve signature champion for ambient splash header
  const signatureChampion = useMemo(() => {
    if (summonerData.championStats && summonerData.championStats.length > 0) {
      return summonerData.championStats[0].championName;
    }
    const counts: Record<string, number> = {};
    for (const m of visibleMatches || []) {
      const p = m.info?.participants?.find(part => part.puuid === summonerData.puuid);
      if (p?.championName) {
        counts[p.championName] = (counts[p.championName] || 0) + 1;
      }
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0] || null;
  }, [summonerData.championStats, summonerData.puuid, visibleMatches]);

  const resolvedImprovement = useMemo(
    () =>
      resolveImprovementStats(
        summonerData.improvementStats,
        timelineAnalysis,
        visibleMatches,
        summonerData.puuid
      ),
    [summonerData.improvementStats, timelineAnalysis, visibleMatches, summonerData.puuid]
  );

  // Build comprehensive AI context from all loaded matches.
  // If timeline has been prepared on coach open (or analyzed manually), buildAiContext merges its aggregate summary
  // and per-match timeline diffs, death context, item spikes, skill max order, and 5-stat improvement evidence.
  const aiContext = buildAiContext(
    summonerData.gameName,
    summonerData.tagLine,
    visibleMatches,
    summonerData.puuid,
    summonerData.soloQueueRank,
    summonerData.championStats,
    summonerData.overallStats,
    timelineAnalysis,
    resolvedImprovement.stats,
    timelineCoverage
  );

  const summonerFullName = `${summonerData.gameName}#${summonerData.tagLine}`;
  const chatStorageKey = `chat_history_${summonerFullName}`;

  // Generate or load the AI Coach Summary for the starred profile and keep its chat history synced
  useEffect(() => {
    if (!isStarred) {
      setAiSummaryText(null);
      setAiSummarySuggestions([]);
      setLoadingAiSummary(false);
      return;
    }

    // Check if localStorage already has a recent AI summary or conversation for this summoner
    try {
      const saved = localStorage.getItem(chatStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        const age = Date.now() - (parsed.timestamp || 0);
        if (age < CHAT_EXPIRATION_TIME && Array.isArray(parsed.messages)) {
          const substantiveModelMsgs = parsed.messages.filter(
            (m: { role?: string; content?: string }) =>
              m.role === 'model' &&
              typeof m.content === 'string' &&
              !m.content.startsWith("Hi! I'm your AI Coach.")
          );
          if (substantiveModelMsgs.length > 0) {
            setAiSummaryText(substantiveModelMsgs[substantiveModelMsgs.length - 1].content);
            setAiSummarySuggestions(
              Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0
                ? parsed.suggestions
                : generatePersonalizedSuggestions(aiContext)
            );
            setLoadingAiSummary(false);
            return;
          }
        }
      }
    } catch {
      // Ignore storage parse errors
    }

    let cancelled = false;
    const greetingMsg = {
      role: 'model' as const,
      content: buildCoachGreetingMessage(aiContext, false),
    };
    const defaultSuggestions = generatePersonalizedSuggestions(aiContext);

    const fetchSummary = async () => {
      setLoadingAiSummary(true);
      try {
        const apiResponse = await chatWithAi(
          aiContext,
          [greetingMsg],
          SUMMARY_PROMPT,
          `summary_${summonerData.puuid || summonerFullName}`
        );
        if (cancelled) return;

        if (apiResponse && typeof apiResponse.response === 'string' && apiResponse.response.trim()) {
          const { cleanResponse, suggestions: nextSuggestions } = parseAiResponseWithSuggestions(
            apiResponse.response,
            defaultSuggestions
          );
          const seededMessages = [
            greetingMsg,
            { role: 'user' as const, content: SUMMARY_PROMPT },
            {
              role: 'model' as const,
              content: cleanResponse,
              interactionId: apiResponse.interactionId,
              timestamp: Date.now(),
            },
          ];
          localStorage.setItem(
            chatStorageKey,
            JSON.stringify({
              timestamp: Date.now(),
              messages: seededMessages,
              suggestions: nextSuggestions,
            })
          );
          setAiSummaryText(cleanResponse);
          setAiSummarySuggestions(nextSuggestions);
          return;
        }
      } catch {
        // Fall through to deterministic telemetry summary if AI endpoint is unreachable
      }

      if (cancelled) return;
      const fallback = buildFallbackAiSummary(summonerData, signatureChampion);
      const seededMessages = [
        greetingMsg,
        { role: 'user' as const, content: SUMMARY_PROMPT },
        {
          role: 'model' as const,
          content: fallback,
          timestamp: Date.now(),
        },
      ];
      localStorage.setItem(
        chatStorageKey,
        JSON.stringify({
          timestamp: Date.now(),
          messages: seededMessages,
          suggestions: defaultSuggestions,
        })
      );
      setAiSummaryText(fallback);
      setAiSummarySuggestions(defaultSuggestions);
    };

    fetchSummary().finally(() => {
      if (!cancelled) {
        setLoadingAiSummary(false);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStarred, chatStorageKey, showAiModal]);

  const prepareTimelineForCoach = useCallback(
    (options?: { force?: boolean }): Promise<ScopedTimelineState | null> => {
      const {
        normalizedRegion: reqRegion,
        trimmedPuuid: reqPuuid,
        playerKey: reqPlayerKey,
        profileStamp: reqStamp,
        candidateMatchIds: reqMatchIds,
        hasAnyCandidateGames: reqHasGames,
        refreshing: reqRefreshing,
      } = latestInputsRef.current;

      // Defer automatic preparation while a profile refresh is actively in flight so we prepare once fresh data lands
      if (reqRefreshing && !options?.force) {
        return Promise.resolve(null);
      }

      // Skip network preparation for synthetic review fixture, missing identity, or 0-match profiles
      if (
        !reqRegion ||
        !reqPuuid ||
        reqPuuid === SYNTHETIC_FIXTURE_PUUID ||
        !reqHasGames
      ) {
        attemptedPrepStampRef.current = reqStamp;
        return Promise.resolve(null);
      }

      const existingInFlight = inFlightPrepRef.current;
      if (
        !options?.force &&
        existingInFlight &&
        existingInFlight.profileStamp === reqStamp &&
        !existingInFlight.controller.signal.aborted
      ) {
        attemptedPrepStampRef.current = reqStamp;
        return existingInFlight.promise;
      }

      const currentScoped =
        scopedTimelineRef.current.profileStamp === reqStamp
          ? scopedTimelineRef.current
          : null;
      if (
        !options?.force &&
        currentScoped &&
        (currentScoped.status === 'COMPLETE' || currentScoped.status === 'PARTIAL') &&
        currentScoped.analysis !== null
      ) {
        attemptedPrepStampRef.current = reqStamp;
        return Promise.resolve(currentScoped);
      }

      if (existingInFlight) {
        existingInFlight.controller.abort();
        inFlightPrepRef.current = null;
      }

      attemptedPrepStampRef.current = reqStamp;
      const requestId = ++nextPrepRequestIdRef.current;
      const controller = new AbortController();

      commitScopedTimeline({
        playerKey: reqPlayerKey,
        profileStamp: reqStamp,
        status: 'PREPARING',
        analysis: currentScoped?.analysis ?? null,
        coverage: currentScoped?.coverage ?? null,
      });

      const promise = (async (): Promise<ScopedTimelineState | null> => {
        try {
          const rawResult = await prepareCoachTimelines(reqRegion, reqPuuid, {
            matchIds: reqMatchIds.length > 0 ? reqMatchIds : undefined,
            signal: controller.signal,
          });

          const isStillCurrent =
            requestId === nextPrepRequestIdRef.current &&
            latestInputsRef.current.profileStamp === reqStamp &&
            !controller.signal.aborted;
          if (!isStillCurrent) {
            return null;
          }

          // Defensive fallback when a unit test leaves prepareCoachTimelines as an unconfigured mock
          if (!rawResult || typeof rawResult !== 'object') {
            const idleState: ScopedTimelineState = {
              playerKey: reqPlayerKey,
              profileStamp: reqStamp,
              status: 'IDLE',
              analysis: null,
              coverage: null,
            };
            commitScopedTimeline(idleState);
            return idleState;
          }

          const result = normalizeCoachTimelinePreparationResultDto(
            rawResult,
            reqRegion,
            reqPuuid,
            reqMatchIds
          );
          const requestedCount =
            result.requestedMatchIds.length > 0
              ? result.requestedMatchIds.length
              : reqMatchIds.length;
          const coveredCount = result.coveredMatchIds.length;

          const resolvedAnalysis = result.analysis ?? null;
          let nextState: ScopedTimelineState;
          if (result.status === 'COMPLETE' && resolvedAnalysis !== null) {
            nextState = {
              playerKey: reqPlayerKey,
              profileStamp: reqStamp,
              status: 'COMPLETE',
              analysis: resolvedAnalysis,
              coverage: {
                status: 'COMPLETE',
                covered: coveredCount,
                requested: requestedCount,
                stopReason: null,
              },
            };
          } else if (result.status === 'PARTIAL' && resolvedAnalysis !== null) {
            nextState = {
              playerKey: reqPlayerKey,
              profileStamp: reqStamp,
              status: 'PARTIAL',
              analysis: resolvedAnalysis,
              coverage: {
                status: 'PARTIAL',
                covered: coveredCount,
                requested: requestedCount,
                stopReason: result.stopReason ?? null,
              },
            };
          } else {
            nextState = {
              playerKey: reqPlayerKey,
              profileStamp: reqStamp,
              status: 'BLOCKED',
              analysis: null,
              coverage: {
                status: 'BLOCKED',
                covered: 0,
                requested: requestedCount,
                stopReason: result.stopReason ?? 'TIMELINE_UNAVAILABLE',
              },
            };
          }

          commitScopedTimeline(nextState);
          return nextState;
        } catch (err) {
          if (isAbortLikeError(err, controller.signal)) {
            if (
              requestId === nextPrepRequestIdRef.current &&
              latestInputsRef.current.profileStamp === reqStamp
            ) {
              commitScopedTimeline({
                playerKey: reqPlayerKey,
                profileStamp: reqStamp,
                status: 'IDLE',
                analysis: null,
                coverage: null,
              });
            }
            return null;
          }

          const isStillCurrent =
            requestId === nextPrepRequestIdRef.current &&
            latestInputsRef.current.profileStamp === reqStamp;
          if (!isStillCurrent) {
            return null;
          }

          const failureStatus: CoachPrepLifecycleStatus = isTimeoutLikeError(err)
            ? 'TIMEOUT'
            : 'ERROR';
          const failedState: ScopedTimelineState = {
            playerKey: reqPlayerKey,
            profileStamp: reqStamp,
            status: failureStatus,
            analysis: null,
            coverage: {
              status: 'BLOCKED',
              covered: 0,
              requested: reqMatchIds.length,
              stopReason: failureStatus === 'TIMEOUT' ? 'CLIENT_TIMEOUT' : 'REQUEST_FAILED',
            },
          };
          commitScopedTimeline(failedState);
          return failedState;
        } finally {
          if (inFlightPrepRef.current?.requestId === requestId) {
            inFlightPrepRef.current = null;
          }
        }
      })();

      inFlightPrepRef.current = {
        requestId,
        playerKey: reqPlayerKey,
        profileStamp: reqStamp,
        controller,
        promise,
      };
      return promise;
    },
    [commitScopedTimeline]
  );

  // If AI Coach stays open across a profile refresh / profileStamp change, prepare bounded once for the new stamp
  useEffect(() => {
    if (showAiModal && !refreshing && attemptedPrepStampRef.current !== profileStamp) {
      void prepareTimelineForCoach();
    }
  }, [showAiModal, profileStamp, refreshing, prepareTimelineForCoach]);

  const buildFreshChatContextFromState = useCallback(
    (state: ScopedTimelineState | null): AiContextData => {
      const latest = latestInputsRef.current;
      const effectiveState =
        !latest.refreshing && state && state.profileStamp === latest.profileStamp
          ? state
          : null;
      const freshResolved = resolveImprovementStats(
        latest.summonerData.improvementStats,
        effectiveState?.analysis ?? null,
        latest.visibleMatches,
        latest.summonerData.puuid
      );
      return buildAiContext(
        latest.summonerData.gameName,
        latest.summonerData.tagLine,
        latest.visibleMatches,
        latest.summonerData.puuid,
        latest.summonerData.soloQueueRank,
        latest.summonerData.championStats,
        latest.summonerData.overallStats,
        effectiveState?.analysis ?? null,
        freshResolved.stats,
        effectiveState?.coverage ?? null
      ) as AiContextData;
    },
    []
  );

  const resolveCoachChatContext = useCallback(async (): Promise<AiContextData | null> => {
    const initialPlayerKey = latestInputsRef.current.playerKey;
    const deadlineAt = Date.now() + Math.max(1, coachPrepAwaitTimeoutMs);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const current = latestInputsRef.current;
      if (!current.showAiModal || current.playerKey !== initialPlayerKey) {
        return null;
      }

      const stampForTurn = current.profileStamp;
      let activeInFlight = inFlightPrepRef.current;

      // Guarantee first prompt after a profileStamp change cannot silently skip preparation
      if (
        !current.refreshing &&
        attemptedPrepStampRef.current !== stampForTurn &&
        (!activeInFlight ||
          activeInFlight.profileStamp !== stampForTurn ||
          activeInFlight.controller.signal.aborted)
      ) {
        void prepareTimelineForCoach();
        activeInFlight = inFlightPrepRef.current;
      }

      if (
        activeInFlight &&
        activeInFlight.profileStamp === stampForTurn &&
        !activeInFlight.controller.signal.aborted
      ) {
        const remainingMs = Math.max(1, deadlineAt - Date.now());
        let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
        const outcome = await Promise.race([
          activeInFlight.promise,
          new Promise<'AWAIT_TIMEOUT'>((resolve) => {
            timeoutHandle = setTimeout(() => resolve('AWAIT_TIMEOUT'), remainingMs);
          }),
        ]);
        if (timeoutHandle !== undefined) {
          clearTimeout(timeoutHandle);
        }

        const afterAwait = latestInputsRef.current;
        if (!afterAwait.showAiModal || afterAwait.playerKey !== initialPlayerKey) {
          return null;
        }
        if (afterAwait.profileStamp !== stampForTurn) {
          // Profile refreshed while awaiting — loop once to prepare/await the refreshed stamp
          continue;
        }

        if (outcome === 'AWAIT_TIMEOUT') {
          // Do NOT abort ongoing valid preparation solely for chat impatience:
          // let in-flight prep settle within the finite HTTP client timeout so late PARTIAL/COMPLETE
          // results remain available, while sending truthful fallback context for this prompt.
          const impatientFallbackState: ScopedTimelineState = {
            playerKey: afterAwait.playerKey,
            profileStamp: stampForTurn,
            status: 'TIMEOUT',
            analysis: null,
            coverage: {
              status: 'BLOCKED',
              covered: 0,
              requested: afterAwait.candidateMatchIds.length,
              stopReason: 'AWAIT_TIMEOUT',
            },
          };
          return buildFreshChatContextFromState(impatientFallbackState);
        }

        return buildFreshChatContextFromState(outcome);
      }

      const latest = latestInputsRef.current;
      if (!latest.showAiModal || latest.playerKey !== initialPlayerKey) {
        return null;
      }
      const currentScoped =
        scopedTimelineRef.current.profileStamp === latest.profileStamp
          ? scopedTimelineRef.current
          : null;
      return buildFreshChatContextFromState(currentScoped);
    }

    const finalLatest = latestInputsRef.current;
    if (!finalLatest.showAiModal || finalLatest.playerKey !== initialPlayerKey) {
      return null;
    }
    const finalScoped =
      scopedTimelineRef.current.profileStamp === finalLatest.profileStamp
        ? scopedTimelineRef.current
        : null;
    return buildFreshChatContextFromState(finalScoped);
  }, [coachPrepAwaitTimeoutMs, prepareTimelineForCoach, buildFreshChatContextFromState]);

  const openAiCoach = useCallback(
    (initialMsg?: string) => {
      setAiInitialMessage(initialMsg);
      latestInputsRef.current.showAiModal = true;
      setShowAiModal(true);
      void prepareTimelineForCoach();
    },
    [prepareTimelineForCoach]
  );

  const handleCloseAiCoach = useCallback(() => {
    latestInputsRef.current.showAiModal = false;
    setShowAiModal(false);
    setAiInitialMessage(undefined);
    abortInFlightCoachPrep(true);
  }, [abortInFlightCoachPrep]);

  const handleRetryCoachTimeline = useCallback(() => {
    void prepareTimelineForCoach({ force: true });
  }, [prepareTimelineForCoach]);

  const handleAnalyzeTimeline = async () => {
    if (timelineAnalysis && activeScoped?.status === 'COMPLETE') {
      setShowTimelineModal(true);
      return;
    }
    const stampAtStart = profileStamp;
    const playerKeyAtStart = playerKey;
    setLoadingManualTimeline(true);
    try {
      const data = await analyzeTimelines(summonerData.region, summonerData.puuid);
      if (latestInputsRef.current.profileStamp !== stampAtStart) {
        return;
      }
      attemptedPrepStampRef.current = stampAtStart;
      const rawGames = data.aggregateSummary?.gamesAnalyzed;
      const gamesAnalyzed =
        typeof rawGames === 'number' && Number.isFinite(rawGames)
          ? Math.max(0, Math.round(rawGames))
          : 0;
      const requestedTotal = Math.max(gamesAnalyzed, candidateMatchIds.length);
      const manualStatus =
        gamesAnalyzed === 0
          ? 'BLOCKED'
          : gamesAnalyzed < requestedTotal
          ? 'PARTIAL'
          : 'COMPLETE';
      commitScopedTimeline({
        playerKey: playerKeyAtStart,
        profileStamp: stampAtStart,
        status: manualStatus,
        analysis: gamesAnalyzed > 0 ? data : null,
        coverage: {
          status: manualStatus,
          covered: gamesAnalyzed,
          requested: requestedTotal,
          stopReason: manualStatus === 'COMPLETE' ? null : 'PARTIAL_TIMELINE_COVERAGE',
        },
      });
      setShowTimelineModal(true);
      toast.success('Timeline telemetry frames analyzed');
    } catch (err) {
      if (latestInputsRef.current.profileStamp === stampAtStart) {
        if (axios.isAxiosError(err) && err.response?.status === 503) {
          setUnavailableTimelineStamp(stampAtStart);
        } else {
          toast.error('Could not load timeline analysis right now');
        }
      }
    } finally {
      if (latestInputsRef.current.profileStamp === stampAtStart) {
        setLoadingManualTimeline(false);
      }
    }
  };

  const handleAiCoachFromTimeline = (suggestion?: string) => {
    openAiCoach(suggestion);
  };

  const handleContinueSummaryInCoach = () => {
    openAiCoach(undefined);
  };

  const handleLiveGameClick = async () => {
    if (showLiveGame) {
      setShowLiveGame(false);
      return;
    }

    setLoadingLiveGame(true);
    setLiveGameError(null);
    try {
      const data = await getLiveGame(summonerData.region, summonerData.puuid);
      if (data) {
        setLiveGameData(data);
        setShowLiveGame(true);
        toast.success('Live game telemetry connected');
      } else {
        setLiveGameError('Summoner is not currently in a SoloQ game or is hiding their activity.');
      }
    } catch {
      setLiveGameError('Failed to fetch live game data.');
    } finally {
      setLoadingLiveGame(false);
    }
  };

  return (
    <>
      {isStarred && (
        <div
          data-testid="starred-ai-summary-card"
          role="button"
          tabIndex={0}
          onClick={handleContinueSummaryInCoach}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleContinueSummaryInCoach();
            }
          }}
          className="mb-4 group cursor-pointer rounded-xl border border-[#5741d8]/40 bg-gradient-to-r from-[#7132f5]/12 via-[#14151a] to-[#14151a] p-4 shadow-[0_4px_24px_rgba(0,0,0,0.22)] hover:border-[#7132f5] transition-all"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#855bfb]/16 border border-[#5741d8]/40 text-[#7132f5] dark:text-[#a78bfa]">
                <svg className="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                </svg>
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-[#7132f5] dark:text-[#a78bfa]">
                AI Coach Summary
              </span>
            </div>
            <span className="text-xs font-bold text-[#7132f5] dark:text-[#a78bfa] group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
              Continue in AI Coach &rarr;
            </span>
          </div>

          {loadingAiSummary && !aiSummaryText ? (
            <div className="text-xs text-[#9497a9] animate-pulse py-1">
              Generating your personalized AI Coach summary...
            </div>
          ) : (
            <div
              data-testid="starred-ai-summary-content"
              className="prose dark:prose-invert prose-sm max-w-none text-[#101114] dark:text-[#f4f5f8] prose-p:my-1 prose-strong:text-[#7132f5] dark:prose-strong:text-[#a78bfa]"
            >
              <ReactMarkdown>{aiSummaryText || ''}</ReactMarkdown>
            </div>
          )}

          {aiSummarySuggestions.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {aiSummarySuggestions.slice(0, 3).map((suggestion, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAiCoachFromTimeline(suggestion);
                  }}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-xl bg-white/90 dark:bg-[#1a1c24] border border-[#5741d8]/35 text-[#7132f5] dark:text-[#a78bfa] hover:bg-[#7132f5] hover:text-white transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sticky Compact Player Header */}
      <div
        ref={ref}
        data-testid="sticky-player-header"
        className="md:sticky md:top-[68px] z-30 overflow-hidden bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/35 rounded-xl shadow-[0_4px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.6)]"
      >
        {/* Top Kraken Purple Accent Line */}
        <div className="h-0.5 w-full bg-gradient-to-r from-[#7132f5] via-[#9b72ff] to-transparent" />

        {/* Ambient Champion Splash Art Backdrop */}
        {signatureChampion && (
          <div className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-1/2 overflow-hidden">
            <img
              src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${getCorrectChampionName(signatureChampion)}_0.jpg`}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="ml-auto h-full w-full object-cover object-top opacity-15 dark:opacity-20 splash-mask"
            />
          </div>
        )}

        <div className="relative z-10 px-4 py-3 flex flex-col lg:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-3.5 min-w-0">
            <div className="relative shrink-0">
              <img
                src={`${CDN_URL}/img/profileicon/${summonerData.profileIconId}.png`}
                alt={`${summonerData.gameName}'s Profile Icon`}
                className="w-13 h-13 rounded-xl border-2 border-[#7132f5] shadow-md object-cover"
              />
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-md bg-[#101114] text-white dark:text-[#a78bfa] border border-[#686b82]/40 text-[10px] font-bold whitespace-nowrap telemetry-nums shadow-xs">
                Level {summonerData.summonerLevel}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#101114] dark:text-white truncate">
                  {summonerData.gameName}{' '}
                  <span className="text-[#686b82] dark:text-[#9497a9] font-semibold text-base telemetry-nums">
                    #{summonerData.tagLine}
                  </span>
                </h2>
                {summonerData.region && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-[#855bfb]/16 text-[#7132f5] dark:text-[#a78bfa] border border-[#5741d8]/30 telemetry-nums">
                    {summonerData.region.replace(/[0-9]/g, '').toUpperCase()}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleStarClick}
                  data-testid="star-profile-button"
                  aria-pressed={isStarred}
                  aria-label={
                    isStarred
                      ? `Remove ${summonerData.gameName}#${summonerData.tagLine} as landing page profile`
                      : `Star ${summonerData.gameName}#${summonerData.tagLine} as landing page profile`
                  }
                  title={
                    isStarred
                      ? 'Starred as your landing page profile (click to remove)'
                      : 'Star this profile to load it immediately on the landing page'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-md border transition-colors ${
                    isStarred
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-500/40 hover:bg-amber-100 dark:hover:bg-amber-500/25'
                      : 'bg-[#f6f6fa] dark:bg-[#1a1c24] text-[#686b82] dark:text-[#9497a9] border-[#dedee5] dark:border-[#686b82]/30 hover:border-amber-400 dark:hover:border-amber-500/50 hover:text-amber-600 dark:hover:text-amber-300'
                  }`}
                >
                  <svg
                    className={`w-3.5 h-3.5 ${isStarred ? 'text-amber-500 dark:text-amber-400 fill-current' : 'text-[#686b82] dark:text-[#9497a9]'}`}
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill={isStarred ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
                    />
                  </svg>
                  <span>{isStarred ? 'Starred' : 'Star'}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] font-medium text-[#686b82] dark:text-[#9497a9] telemetry-nums">
                {signatureChampion && <span>Signature: {signatureChampion}</span>}
                {signatureChampion && summonerData.lastUpdated && <span>·</span>}
                {summonerData.lastUpdated && <span>Last updated: {timeAgo}</span>}
              </div>
            </div>
          </div>

          {!loading && (
            <div className="shrink-0 flex flex-wrap justify-center lg:justify-end gap-2">
              {!showFullProfile && (
                <button
                  onClick={onViewProfile}
                  className="text-xs font-semibold text-[#101114] dark:text-[#f4f5f8] bg-[#f6f6fa] hover:bg-[#ebebf2] dark:bg-[#1a1c24] dark:hover:bg-[#232631] border border-[#dedee5] dark:border-[#686b82]/30 px-3 py-1.5 rounded-xl transition-colors"
                >
                  View Full Seasonal Profile
                </button>
              )}
              <button
                onClick={handleLiveGameClick}
                disabled={loadingLiveGame}
                className={`flex items-center space-x-1.5 ${
                  showLiveGame
                    ? 'bg-rose-600 hover:bg-rose-500 border-rose-500 text-white'
                    : 'bg-[#149e61] hover:bg-[#0f8550] border-[#149e61] text-white'
                } border font-semibold py-1.5 px-3 text-xs rounded-xl transition-colors disabled:opacity-70 disabled:cursor-not-allowed`}
              >
                {loadingLiveGame ? (
                  <svg className="w-3.5 h-3.5 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                  </svg>
                )}
                <span>{showLiveGame ? 'Close Live' : 'Live Game'}</span>
              </button>
              {(() => {
                const blockedReason = activeScoped?.status === 'BLOCKED' ? activeScoped.coverage?.stopReason : null;
                const isTransientBlocked = Boolean(
                  blockedReason &&
                    [
                      'MEMORY_HEADROOM_ADMISSION_BLOCKED',
                      'MEMORY_HEADROOM_STOP',
                      'CONCURRENCY_LIMIT_REACHED',
                      'DEADLINE_EXCEEDED',
                      'UPSTREAM_ERROR',
                      'HTTP_EXECUTOR_SATURATED',
                      'NETWORK_TIMEOUT',
                    ].includes(blockedReason)
                );
                const isTimelineUnavailable =
                  unavailableTimelineStamp === profileStamp || isTransientBlocked;
                return (
                  <button
                    onClick={handleAnalyzeTimeline}
                    disabled={loadingManualTimeline || isTimelineUnavailable}
                    title={
                      isTimelineUnavailable
                        ? 'Minute-by-minute timeline analysis is temporarily unavailable on the server. Try again later.'
                        : undefined
                    }
                    className="flex items-center space-x-1.5 bg-[#f6f6fa] hover:bg-[#ebebf2] dark:bg-[#1a1c24] dark:hover:bg-[#232631] border border-[#dedee5] dark:border-[#686b82]/30 text-[#101114] dark:text-[#f4f5f8] font-semibold py-1.5 px-3 text-xs rounded-xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {loadingManualTimeline ? (
                      <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                    ) : (
                      <svg className="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                      </svg>
                    )}
                    <span>
                      {loadingManualTimeline
                        ? 'Analyzing...'
                        : isTimelineUnavailable
                        ? 'Timeline temporarily unavailable'
                        : 'Analyze Timeline'}
                    </span>
                  </button>
                );
              })()}
              <button
                onClick={() => openAiCoach()}
                className="flex items-center space-x-1.5 bg-[#855bfb]/16 hover:bg-[#855bfb]/25 border border-[#5741d8]/50 text-[#7132f5] dark:text-[#b99eff] font-semibold py-1.5 px-3 text-xs rounded-xl transition-colors"
              >
                <svg
                  className="w-3.5 h-3.5"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                </svg>
                <span>AI Coach</span>
              </button>
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="flex items-center space-x-1.5 bg-[#7132f5] hover:bg-[#5b1ecf] text-white font-semibold py-1.5 px-3.5 text-xs rounded-xl transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-xs"
              >
                <svg
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 11.667 0l3.181-3.183m-4.991-2.691V5.25a8.25 8.25 0 0 0-11.667 0v3.183" />
                </svg>
                <span>Refresh</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {liveGameError && (
        <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-medium">
          {liveGameError}
        </div>
      )}

      {showLiveGame && liveGameData && (
        <LiveGameDisplay gameData={liveGameData} onPlayerClick={onPlayerClick} />
      )}

      {typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('progressive') === '1' && (
        <div
          data-testid="progressive-season-banner"
          className="mt-3 px-4 py-2.5 rounded-xl bg-kraken-purple-subtle border border-kraken-purple-border flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-2 text-kraken-purple-text font-semibold">
            <span className="inline-block w-2 h-2 rounded-full bg-kraken-purple animate-ping" />
            <span>
              Loading season history ({Math.max(summonerData.allMatchIds?.length || 0, 762)} matches)... Showing rank &amp; recent 20 games first.
            </span>
          </div>
          <div className="w-full sm:w-40 h-1.5 rounded-full bg-kraken-elevated overflow-hidden">
            <div className="h-full w-2/5 rounded-full bg-kraken-purple animate-pulse" />
          </div>
        </div>
      )}

      {/* OP.GG Profile Navigation Tabs */}
      <div
        data-testid="profile-tabs"
        className="mt-3 flex items-center gap-1 border-b border-[#dedee5] dark:border-[#686b82]/25 px-1"
      >
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'champions', label: `Champions (${summonerData.championStats?.length || 0})` },
            { id: 'matches', label: `Matches (${visibleMatches?.length || 0})` },
          ] as { id: ProfileTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`relative px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              activeTab === tab.id
                ? 'text-[#7132f5] dark:text-[#a78bfa]'
                : 'text-[#686b82] dark:text-[#9497a9] hover:text-[#101114] dark:hover:text-white'
            }`}
          >
            {tab.label}
            {activeTab === tab.id && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#7132f5]" />
            )}
          </button>
        ))}
      </div>

      {/* OP.GG Two-Column Layout: Floated Left Sidebar + Right Tab Content */}
      <div className="mt-4">
        <aside className="lg:float-left lg:w-[310px] lg:mr-5 mb-4 space-y-3.5" aria-label="Player Rank & Telemetry Sidebar">
          {summonerData.soloQueueRank ? (
            <RankedInfo
              rankedData={summonerData.soloQueueRank}
              summonerData={summonerData}
              matches={visibleMatches}
              selectedChampion={selectedChampion}
              onSelectChampion={(champ) => {
                onSelectChampion?.(champ);
              }}
              onSelectMatch={(matchId) => {
                setActiveTab('overview');
                onSelectMatch?.(matchId);
              }}
              layout="sidebar"
            />
          ) : (
            <div className="bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 rounded-xl p-4 text-center text-[#686b82] dark:text-[#9497a9] text-sm">
              No ranked data available for this summoner.
            </div>
          )}
        </aside>

        <div className="min-w-0 overflow-hidden space-y-4">
          {activeTab === 'overview' && (
            <>
              <ConsistencyStats matches={visibleMatches} puuid={summonerData.puuid} />
              {children}
            </>
          )}

          {activeTab === 'champions' && (
            <section
              data-testid="champions-tab-panel"
              className="bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/25 rounded-xl p-4 shadow-[0_4px_24px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.22)] telemetry-nums"
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#101114] dark:text-white font-sans">
                    Season Champion Performance
                  </h3>
                  <p className="text-xs text-[#686b82] dark:text-[#9497a9] font-sans">
                    Click any champion row to filter match history
                  </p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#855bfb]/16 text-[#7132f5] dark:text-[#a78bfa]">
                  {summonerData.championStats?.length || 0} Champions
                </span>
              </div>

              <div className="divide-y divide-[#dedee5] dark:divide-[#686b82]/20">
                {(summonerData.championStats || []).map((champ) => {
                  const wr = champ.games > 0 ? Math.round((champ.wins / champ.games) * 100) : 0;
                  const kda = champ.deaths > 0 ? (champ.kills + champ.assists) / champ.deaths : Infinity;
                  const isSelected = selectedChampion === champ.championName;
                  return (
                    <button
                      key={champ.championName}
                      type="button"
                      onClick={() => {
                        onSelectChampion?.(champ.championName);
                        setActiveTab('matches');
                      }}
                      className={`w-full py-3 px-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-2 text-left transition-colors rounded-lg ${
                        isSelected
                          ? 'bg-[#7132f5]/16'
                          : 'hover:bg-[#f6f6fa] dark:hover:bg-[#101114]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={`${CDN_URL}/img/champion/${getCorrectChampionName(champ.championName)}.png`}
                          alt={champ.championName}
                          className="w-10 h-10 rounded-xl border border-[#dedee5] dark:border-[#686b82]/30 shrink-0 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#101114] dark:text-white font-sans">
                            {champ.championName}
                          </div>
                          <div className="text-xs text-[#686b82] dark:text-[#9497a9]">
                            {champ.games} Games · {champ.wins}W {champ.losses}L
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 sm:gap-6 shrink-0 ml-auto">
                        <div className="text-right">
                          <div className="text-xs font-bold text-[#101114] dark:text-white">
                            {kda === Infinity ? 'Perfect' : `${kda.toFixed(2)} KDA`}
                          </div>
                          <div className="text-[11px] text-[#686b82] dark:text-[#9497a9]">
                            {(champ.kills / Math.max(1, champ.games)).toFixed(1)} /{' '}
                            {(champ.deaths / Math.max(1, champ.games)).toFixed(1)} /{' '}
                            {(champ.assists / Math.max(1, champ.games)).toFixed(1)}
                          </div>
                        </div>
                        <div className="w-20 sm:w-24">
                          <div className="flex justify-between text-xs font-bold mb-1">
                            <span className={wr >= 55 ? 'text-[#149e61] dark:text-[#34d399]' : 'text-[#9497a9]'}>
                              {wr}%
                            </span>
                            <span className="text-[10px] text-[#686b82]">WR</span>
                          </div>
                          <div className="w-full h-1.5 bg-rose-500/25 rounded-full overflow-hidden">
                            <div className="h-full bg-[#149e61]" style={{ width: `${wr}%` }} />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'matches' && children}
        </div>
      </div>

      <AiAnalysisModal 
        isOpen={showAiModal}
        onClose={handleCloseAiCoach}
        summonerName={`${summonerData.gameName}#${summonerData.tagLine}`}
        context={aiContext}
        initialMessage={aiInitialMessage}
        improvementStats={resolvedImprovement.stats}
        hasTimelineAnalysis={resolvedImprovement.hasTimelineAnalysis}
        onAnalyzeTimeline={handleRetryCoachTimeline}
        loadingTimeline={loadingCoachTimeline}
        matches={visibleMatches}
        puuid={summonerData.puuid}
        onResolveChatContext={resolveCoachChatContext}
      />
      {timelineAnalysis && (
        <TimelineAnalysisModal
          isOpen={showTimelineModal}
          onClose={() => setShowTimelineModal(false)}
          analysis={timelineAnalysis}
          summonerName={`${summonerData.gameName}#${summonerData.tagLine}`}
          onOpenAiCoach={handleAiCoachFromTimeline}
        />
      )}
    </>
  );
};

export default SummonerInfo;

