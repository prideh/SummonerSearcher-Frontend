import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useAuthStore, isSameStarredProfile, formatWelcomeName } from '../store/authStore';
import { getSummonerByName, getMatches } from '../api/riot';
import { useSearchParams, useParams, useNavigate } from 'react-router-dom';
import type { SummonerData } from '../types/summoner';
import type { MatchDto } from '../types/match';
import MatchHistory from '../components/MatchHistory';
import axios from 'axios';
import { getRecentSearches, clearRecentSearches, type RecentSearch } from '../api/user';
import { Tooltip } from 'react-tooltip';
import 'react-tooltip/dist/react-tooltip.css';
import { AnimatePresence } from 'framer-motion';

import SearchBar from '../components/SearchBar';
import { Skeleton } from '../components/ui/Skeleton';

import SummonerInfo from '../components/SummonerInfo';
import PlayerProfile from '../components/PlayerProfile';
import { toApiRegion, toUrlRegion } from '../utils/regionUtils';
import {
  COACH_EVIDENCE_REVIEW_FIXTURE,
  isCoachEvidenceFixtureEnabled,
} from '../utils/coachEvidenceReviewFixture';
import SEO from '../components/SEO';
import Footer from '../components/Footer';
import { FEATURED_PLAYERS, buildSampleSummonerData } from '../data/featuredPlayers';
import { useLiveStatuses, buildLiveStatusKey } from '../hooks/useLiveStatuses';
import { LiveBadge } from '../components/LiveBadge';

/**
 * The main page for searching for summoners and viewing their profile and match history.
 */
const SearchPage: React.FC = () => {
  const [summonerData, setSummonerData] = useState<SummonerData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSearchTarget, setLastSearchTarget] = useState<{ name: string; tag: string; region: string } | null>(null);
  const [searchParams] = useSearchParams();
  const { region: pathRegion, riotId } = useParams<{ region: string; riotId: string }>();
  const navigate = useNavigate();
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  const [showRecent, setShowRecent] = useState(false);
  const [showFullProfile, setShowFullProfile] = useState(false);
  const [showLongSearchMessage, setShowLongSearchMessage] = useState(false);
  const [selectedChampion, setSelectedChampion] = useState<string | null>(null);
  const [externalExpandedMatchId, setExternalExpandedMatchId] = useState<string | null>(null);
  const [featuredRegionFilter, setFeaturedRegionFilter] = useState<'ALL' | 'EUW1' | 'KR' | 'NA1'>('ALL');
  const lastFetchedTargetRef = useRef<{ key: string; attempts: number } | null>(null);
  
  // Pagination State
  const [matches, setMatches] = useState<MatchDto[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Local state for the search input to avoid debounce resetting from global authStore re-renders
  const [localSearchInput, setLocalSearchInput] = useState('');
  
  // Zustand store for managing global state like region, and last search results.
  const region = useAuthStore((state) => state.region);
  const setRegion = useAuthStore((state) => state.setRegion);
  const lastSearchedSummoner = useAuthStore((state) => state.lastSearchedSummoner);
  const setLastSearchedSummoner = useAuthStore((state) => state.setLastSearchedSummoner);
  const starredProfile = useAuthStore((state) => state.starredProfile);

  const addRecentSearch = useAuthStore((state) => state.addRecentSearch);

  const featuredLiveQueries = useMemo(
    () =>
      FEATURED_PLAYERS.map((p) => ({
        region: p.region,
        gameName: p.gameName,
        tagLine: p.tagLine,
      })),
    []
  );
  const featuredLiveStatuses = useLiveStatuses(featuredLiveQueries, !summonerData && !loading);

  /**
   * Fetches the list of recent searches for the logged-in user.
   */
  const fetchRecentSearches = useCallback(async (signal?: AbortSignal) => {
    try {
      const searches: RecentSearch[] = await getRecentSearches(signal);
      if (Array.isArray(searches)) {
        setRecentSearches(searches);
      }
    } catch (err) {
      if (axios.isCancel(err) || (err instanceof Error && err.name === 'CanceledError')) {
        return;
      }
      if (import.meta.env.DEV) {
        console.error('Failed to fetch recent searches:', err);
      }
    }
  }, []);

  const activeSearchIdRef = useRef(0);

  /**
   * Core function to perform a summoner search via the API.
   * @param name - The summoner's game name.
   * @param tag - The summoner's tag line.
   * @param searchRegion - The region to search in.
   * @param isRefresh - Whether this is a refresh operation (doesn't clear input)
   */
  const performSearch = useCallback(async (name: string, tag: string, searchRegion: string, isRefresh = false, signal?: AbortSignal) => {
    const searchId = ++activeSearchIdRef.current;
    let longSearchTimeout: ReturnType<typeof setTimeout>;
    setLastSearchTarget({ name, tag, region: searchRegion });
    
    // Check if logged in to decide how to save recent search
    const loggedIn = useAuthStore.getState().isLoggedIn;

    const isRetryableSearchError = (err: unknown): boolean => {
      if (!axios.isAxiosError(err)) return false;
      if (err.code === 'ECONNABORTED' || err.code === 'ERR_NETWORK' || err.code === 'ETIMEDOUT') return true;
      const status = err.response?.status;
      return typeof status === 'number' && status >= 500;
    };

    try {
      setShowLongSearchMessage(false);
      // Set a timeout to show the long search message if the request takes longer than 5 seconds
      longSearchTimeout = setTimeout(() => {
        setShowLongSearchMessage(true);
      }, 5000);

      let apiData: Omit<SummonerData, 'region' | 'lastUpdated'>;
      try {
        apiData = await getSummonerByName(searchRegion, name, tag, signal);
      } catch (firstErr) {
        if (
          signal?.aborted ||
          axios.isCancel(firstErr) ||
          (axios.isAxiosError(firstErr) && firstErr.code === 'ERR_CANCELED') ||
          !isRetryableSearchError(firstErr)
        ) {
          throw firstErr;
        }
        apiData = await getSummonerByName(searchRegion, name, tag, signal);
      }

      if (import.meta.env.DEV && (!apiData || typeof apiData !== 'object' || !('puuid' in apiData))) {
        const sample = buildSampleSummonerData(name, tag, searchRegion);
        setSummonerData(sample);
        setMatches(sample.recentMatches);
        setPage(1);
        setHasMore(false);
        return;
      }
      const safeRecentMatches = Array.isArray(apiData.recentMatches) ? apiData.recentMatches : [];
      const updatedTimestamp = new Date().toISOString();
      const fullData: SummonerData = {
        ...apiData,
        recentMatches: safeRecentMatches,
        region: searchRegion,
        lastUpdated: updatedTimestamp,
      };
      setSummonerData(fullData);
      setShowFullProfile(false); // Close profile on new search
      
      // Initialize matches and pagination
      setMatches(safeRecentMatches);
      setPage(1);
      setHasMore(safeRecentMatches.length === 20); // If we got a full page, assume there's more
      
      setLastSearchedSummoner(fullData);
      
      // Handle recent searches update
      if (loggedIn) {
          // Re-fetch recent searches from backend to include the new one.
          fetchRecentSearches();
      } else {
          // Update local store
          addRecentSearch({ query: `${name}#${tag}`, server: searchRegion });
          // Force a re-render of recent searches by updating the state directly
          setRecentSearches(useAuthStore.getState().recentSearches);
      }

    } catch (err) {
      // Ignore aborted requests
      if (axios.isCancel(err) || (axios.isAxiosError(err) && err.code === 'ERR_CANCELED') || (err instanceof Error && (err.name === 'CanceledError' || err.message === 'canceled'))) {
        return;
      }

      if (err instanceof Error && err.message === 'NOT_FOUND') {
        setLastSearchedSummoner('NOT_FOUND');
        setError('NOT_FOUND');
      } else if (
        axios.isAxiosError(err) &&
        (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT' || err.response?.status === 504)
      ) {
        setError('Profile search timed out while waiting for the Riot API. Please try again.');
      } else if (
        import.meta.env.DEV &&
        axios.isAxiosError(err) &&
        (!err.response || err.response.status >= 500)
      ) {
        const sample = buildSampleSummonerData(name, tag, searchRegion);
        setSummonerData(sample);
        setMatches(sample.recentMatches);
        setPage(1);
        setHasMore(false);
        setError(null);
      } else if (axios.isAxiosError(err)) {
        if (err.response?.data && typeof err.response.data === 'string') {
          setError(err.response.data);
        } else {
          setError(err.message);
        }
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      clearTimeout(longSearchTimeout!); // Clear the timeout when the request completes or fails
      setShowLongSearchMessage(false); // Hide the message

      if (activeSearchIdRef.current === searchId) {
        setLoading(false);
        setRefreshing(false);
        // Clear the search input after search completes (but not on refresh)
        if (!isRefresh && !signal?.aborted) {
           setLocalSearchInput('');
        }
      }
    }
  }, [fetchRecentSearches, setLastSearchedSummoner, addRecentSearch]);

  useEffect(() => {
    if (!summonerData?.seasonBackfillPending) return;
    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 30;
    const controller = new AbortController();

    const timer = setInterval(async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      attempts += 1;
      if (attempts > maxAttempts) {
        clearInterval(timer);
        return;
      }
      try {
        const refreshed: Omit<SummonerData, 'region' | 'lastUpdated'> = await getSummonerByName(
          summonerData.region,
          summonerData.gameName,
          summonerData.tagLine,
          controller.signal,
          { progressive: true }
        );
        if (cancelled || !refreshed || !('puuid' in refreshed)) return;
        const fullData: SummonerData = {
          ...refreshed,
          region: summonerData.region,
          lastUpdated: new Date().toISOString(),
        };
        setSummonerData(fullData);
        if (Array.isArray(fullData.recentMatches)) {
          setMatches(fullData.recentMatches);
          setHasMore(fullData.recentMatches.length === 20);
        }
        setLastSearchedSummoner(fullData);
        if (!fullData.seasonBackfillPending) {
          clearInterval(timer);
        }
      } catch {
        // Ignore transient polling failures
      }
    }, 3000);

    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(timer);
    };
  }, [
    summonerData?.seasonBackfillPending,
    summonerData?.region,
    summonerData?.gameName,
    summonerData?.tagLine,
    setLastSearchedSummoner,
  ]);

  /**
   * Loads the next page of matches.
   */
  const loadMoreMatches = async () => {
    if (!summonerData || loadingMore) return;
    
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      
      const newMatches = await getMatches(summonerData.region, summonerData.puuid, nextPage);
      
      if (newMatches.length > 0) {
        setMatches(prev => [...prev, ...newMatches]);
        setPage(nextPage);
        // If we received fewer matches than the page size (20), we've reached the end.
        setHasMore(newMatches.length === 20);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error("Failed to load more matches", err);
      // Optionally handle error state here
    } finally {
      setLoadingMore(false);
    }
  };

  /**
   * Initiates a search, setting loading states and resetting previous results.
   * @param name - The summoner's game name.
   * @param tag - The summoner's tag line.
   * @param searchRegion - The region to search in.
   */
  const startSearch = useCallback((name: string, tag: string, searchRegion: string) => {
    if (!name || !tag) {
      setError('Please enter both a summoner name and a tagline.');
      return;
    }
    setShowRecent(false);
    const urlRegion = toUrlRegion(searchRegion);
    navigate(`/profile/${urlRegion}/${encodeURIComponent(name)}-${encodeURIComponent(tag)}`);
  }, [navigate]);

  /**
   * Handles the click event of the main search button.
   */
  const handleSearchClick = () => {
    const parts = localSearchInput.split('#');
    if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
      setError('Please use the format "SummonerName#TagLine". Both parts are required.');
      return;
    }
    const [name, tag] = parts.map(p => p.trim());
    startSearch(name, tag, region);
  };

  /**
   * Handles the refresh button on the summoner info card, re-fetching their data.
   * Uses refreshing state instead of loading to avoid layout shift.
   */
  const handleRefresh = async () => {
    if (summonerData && !refreshing) {
      setRefreshing(true);
      setError(null);
      // Don't clear summonerData - keep it visible during refresh
      await performSearch(summonerData.gameName, summonerData.tagLine, summonerData.region, true);
    }
  };

  /**
   * Handles clicks on player names within the match history,
   * triggering a new search for that player.
   */
  const handlePlayerClick = (name: string, tag: string) => {
    const combined = `${name}#${tag}`;
    setLocalSearchInput(combined);
    startSearch(name, tag, region); // A click on a player in match history should use the current region
    window.scrollTo(0, 0); // Scroll to top for the new search
  };

  /**
   * Allows users to press 'Enter' in the search input to trigger a search.
   */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleSearchClick();
    }
  };

  /**
   * Effect to handle search based on URL parameters.
   * This acts as the source of truth for the current search state.
   * Strictly gated behind import.meta.env.DEV so production URLs can never activate synthetic fixture profiles.
   */
  const isCoachEvidenceFixture =
    import.meta.env.DEV && isCoachEvidenceFixtureEnabled(searchParams.get('fixture'), import.meta.env.DEV);
  const isSamplePreview = searchParams.get('sample') === '1';

  useEffect(() => {
    if (isCoachEvidenceFixture) {
      if (summonerData === COACH_EVIDENCE_REVIEW_FIXTURE) return;
      setError(null);
      setLoading(false);
      setSummonerData(COACH_EVIDENCE_REVIEW_FIXTURE);
      setMatches(COACH_EVIDENCE_REVIEW_FIXTURE.recentMatches);
      setPage(1);
      setHasMore(false);
      return;
    }

    if (isSamplePreview) {
      if (
        summonerData &&
        summonerData.gameName === 'pride' &&
        summonerData.tagLine === 'persi' &&
        summonerData.region === 'EUW1'
      ) {
        return;
      }
      const sample = buildSampleSummonerData('pride', 'persi', 'EUW1');
      setError(null);
      setLoading(false);
      setSummonerData(sample);
      setMatches(sample.recentMatches);
      setPage(1);
      setHasMore(false);
      return;
    }

    let gameNameFromUrl = searchParams.get('gameName');
    let tagLineFromUrl = searchParams.get('tagLine');
    let regionFromUrl = searchParams.get('region');

    if (pathRegion && riotId) {
      const lastDashIndex = riotId.lastIndexOf('-');
      if (lastDashIndex !== -1) {
        gameNameFromUrl = decodeURIComponent(riotId.substring(0, lastDashIndex));
        tagLineFromUrl = decodeURIComponent(riotId.substring(lastDashIndex + 1));
        regionFromUrl = pathRegion;
      }
    }

    if (gameNameFromUrl && tagLineFromUrl && regionFromUrl) {
      const apiRegion = toApiRegion(regionFromUrl);
      
      // Sync region from URL to store if different
      if (apiRegion !== region) {
        setRegion(apiRegion);
      }

      // If we got here from query params, immediately act as a redirect to the clean URL
      if (!pathRegion || !riotId) {
        navigate(`/profile/${toUrlRegion(apiRegion)}/${encodeURIComponent(gameNameFromUrl)}-${encodeURIComponent(tagLineFromUrl)}`, { replace: true });
        return;
      }

      const targetKey = `url:${apiRegion}:${gameNameFromUrl.toLowerCase()}#${tagLineFromUrl.toLowerCase()}`;
      const prevAttempt = lastFetchedTargetRef.current;

      // Avoid re-fetching if this exact URL target has already settled (even if canonical gameName has accents/casing differences)
      if (prevAttempt?.key === targetKey) {
        if (summonerData || error || prevAttempt.attempts >= 2) {
          if (!summonerData && !error && prevAttempt.attempts >= 2) {
            setLoading(false);
            setError('Could not load this profile after retrying. Please try again.');
          }
          return;
        }
        lastFetchedTargetRef.current = { key: targetKey, attempts: prevAttempt.attempts + 1 };
      } else {
        lastFetchedTargetRef.current = { key: targetKey, attempts: 1 };
      }

      setLocalSearchInput(`${gameNameFromUrl}#${tagLineFromUrl}`);
      setLoading(true);
      setError(null);
      // Only clear data if we are actually searching for a different person/region
      if (prevAttempt?.key !== targetKey) {
          setSummonerData(null);
          setMatches([]);
      }

      const controller = new AbortController();
      performSearch(gameNameFromUrl, tagLineFromUrl, apiRegion, false, controller.signal);

      return () => {
        controller.abort();
      };
    }
    // If no search from URL, load the starred landing page profile if one is saved in cache
    else if (starredProfile && !gameNameFromUrl && !tagLineFromUrl && !pathRegion && !riotId) {
      const apiRegion = toApiRegion(starredProfile.region);
      if (apiRegion !== region) {
        setRegion(apiRegion);
      }

      // Avoid re-fetching if the starred profile is already displayed
      if (summonerData && isSameStarredProfile(starredProfile, summonerData)) {
        return;
      }

      // Restore immediately from in-memory lastSearchedSummoner if it matches the starred profile
      if (
        lastSearchedSummoner &&
        lastSearchedSummoner !== 'NOT_FOUND' &&
        typeof lastSearchedSummoner !== 'string' &&
        isSameStarredProfile(starredProfile, lastSearchedSummoner)
      ) {
        setError(null);
        setSummonerData(lastSearchedSummoner);
        setMatches(lastSearchedSummoner.recentMatches);
        setPage(1);
        setHasMore(lastSearchedSummoner.recentMatches.length >= 20);
        return;
      }

      const starredKey = `starred:${apiRegion}:${starredProfile.gameName.toLowerCase()}#${starredProfile.tagLine.toLowerCase()}`;
      const prevStarredAttempt = lastFetchedTargetRef.current;
      if (prevStarredAttempt?.key === starredKey) {
        if (error || prevStarredAttempt.attempts >= 2) {
          if (!error && prevStarredAttempt.attempts >= 2) {
            setLoading(false);
            setError('Could not load this profile after retrying. Please try again.');
          }
          return;
        }
        lastFetchedTargetRef.current = { key: starredKey, attempts: prevStarredAttempt.attempts + 1 };
      } else {
        lastFetchedTargetRef.current = { key: starredKey, attempts: 1 };
      }

      setLoading(true);
      setError(null);
      if (summonerData && !isSameStarredProfile(starredProfile, summonerData)) {
        setSummonerData(null);
        setMatches([]);
      }

      const controller = new AbortController();
      performSearch(starredProfile.gameName, starredProfile.tagLine, apiRegion, true, controller.signal);

      return () => {
        controller.abort();
      };
    }
    // If no search from URL and no starred profile, load the last searched summoner from the store
    else if (lastSearchedSummoner && !gameNameFromUrl && !tagLineFromUrl && !pathRegion && !riotId) {
      if (lastSearchedSummoner === 'NOT_FOUND') {
        setError('NOT_FOUND');
      } else {
        setSummonerData(lastSearchedSummoner);
        if (typeof lastSearchedSummoner !== 'string') {
            setMatches(lastSearchedSummoner.recentMatches);
            setPage(1);
            setHasMore(lastSearchedSummoner.recentMatches.length >= 20);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, performSearch, lastSearchedSummoner, starredProfile, setRegion, pathRegion, riotId, navigate]);
  
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const username = useAuthStore((state) => state.username);
  const displayName = useAuthStore((state) => state.displayName);
  const syncStarredProfile = useAuthStore((state) => state.syncStarredProfile);
  const localRecentSearches = useAuthStore((state) => state.recentSearches);

  /**
   * Effect to fetch the user's recent searches and starred profile on component mount.
   */
  useEffect(() => {
    // If we are performing a search (URL params present), skip the initial fetch/sync.
    // The search operation itself will update the recent searches list.
    const gameName = searchParams.get('gameName');
    const tagLine = searchParams.get('tagLine');
    
    if (gameName && tagLine) {
      return;
    }

    if (!isLoggedIn) {
        setRecentSearches(localRecentSearches);
        return;
    }

    const controller = new AbortController();
    fetchRecentSearches(controller.signal);
    syncStarredProfile?.();
    return () => controller.abort();
    // We only want this to run on mount or login change, not on localRecentSearches change if we are searching
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchRecentSearches, searchParams, isLoggedIn]);

  // Keep local recent searches in sync even if params change, but ONLY if not logged in
  useEffect(() => {
      if (!isLoggedIn) {
          setRecentSearches(localRecentSearches);
      }
  }, [localRecentSearches, isLoggedIn]);

  const clearLocalRecentSearches = useAuthStore((state) => state.clearRecentSearches);

  /**
   * Handles the action to clear the user's recent search history.
   */
  const handleClearRecentSearches = async () => {
    try {
      setError(null); // Clear previous errors
      
      if (isLoggedIn) {
          await clearRecentSearches();
      } else {
          clearLocalRecentSearches();
      }
      
      setRecentSearches([]); // Clear from state
      setShowRecent(false); // Hide dropdown
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Failed to clear recent searches:', err);
      }
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred while clearing recent searches.');
      }
    }
  };

  /**
   * Renders a skeleton loading state for the summoner info card while data is being fetched.
   */
  const renderSkeleton = () => (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 rounded-lg shadow-xs">
      <div className="flex items-center space-x-4">
        <Skeleton className="w-20 h-20 rounded-xl" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <div className="bg-slate-50/70 dark:bg-[#0b101d] p-4 rounded-lg mt-4 border border-slate-200 dark:border-slate-800">
        <Skeleton className="h-5 w-32 mb-4" />
        <div className="flex items-center space-x-4 mt-2">
          <Skeleton className="w-20 h-20 rounded" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="space-y-2 ml-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </div>
    </div>
  );

  /**
   * Renders an appropriate error message based on the error state.
   */
  const renderError = () => {
    if (!error) return null;

    if (error === 'NOT_FOUND') {
      return (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/50 text-amber-900 dark:text-amber-200 p-6 rounded-lg text-center shadow-xs" role="alert">
          <h3 className="font-extrabold text-xl mb-1 tracking-tight">Summoner Not Found</h3>
          <p className="text-amber-700 dark:text-amber-300 text-sm">Please double-check the Summoner Name, Tagline, and selected Region, then try again.</p>
        </div>
      );
    }

    return (
      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-700/50 text-rose-800 dark:text-rose-200 p-4 rounded-lg flex flex-wrap items-center justify-between gap-3 shadow-xs" role="alert">
        <div className="flex items-center space-x-3 min-w-0">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span className="text-sm font-medium">{error}</span>
        </div>
        {lastSearchTarget && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setLoading(true);
              performSearch(lastSearchTarget.name, lastSearchTarget.tag, lastSearchTarget.region);
            }}
            className="shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
          >
            Retry
          </button>
        )}
      </div>
    );
  };

  const isLandingWithoutUrlParams =
    !searchParams.get('gameName') &&
    !searchParams.get('tagLine') &&
    !pathRegion &&
    !riotId &&
    !isCoachEvidenceFixture &&
    !isSamplePreview;

  const isShowingStarredProfile = Boolean(
    starredProfile &&
      (isLandingWithoutUrlParams ||
        (summonerData && isSameStarredProfile(starredProfile, summonerData)))
  );

  const welcomeName =
    summonerData && isSameStarredProfile(starredProfile, summonerData)
      ? summonerData.gameName
      : starredProfile?.gameName;

  const seoTitle = summonerData 
    ? `${summonerData.gameName}#${summonerData.tagLine} (${summonerData.region}) - Match History & Stats` 
    : 'Find a player | Summoner Searcher';
    
  const seoDescription = summonerData 
    ? `View match history, stats, and live games for ${summonerData.gameName}#${summonerData.tagLine} on ${summonerData.region}.` 
    : 'Search for League of Legends summoner profiles, view match history, analyze game statistics, and check leaderboards.';
    
  const seoSchema = summonerData ? {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "mainEntity": {
      "@type": "Person",
      "name": `${summonerData.gameName}#${summonerData.tagLine}`,
      "identifier": summonerData.puuid,
      "description": `League of Legends player profile for ${summonerData.gameName}#${summonerData.tagLine} in ${summonerData.region}.`
    }
  } : undefined;

  return (
    <div className="flex-1 h-full overflow-y-auto w-full relative">
      <SEO title={seoTitle} description={seoDescription} schema={seoSchema} />
      {/* Subtle Kraken Purple Ambient Glow on Search Landing */}
      {!summonerData && !loading && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(113,50,245,0.16),transparent_65%)]"
        />
      )}
      <div className="relative max-w-[1440px] mx-auto px-4 md:px-6 py-8 flex flex-col items-center">
        {typeof document !== 'undefined' &&
          createPortal(
            <Tooltip
              id="item-tooltip"
              place="top"
              positionStrategy="fixed"
              style={{
                backgroundColor: '#14151a',
                borderRadius: '8px',
                padding: '8px 12px',
                zIndex: 9999,
                maxWidth: 'min(320px, calc(100vw - 24px))',
                whiteSpace: 'normal',
              }}
              border="1px solid rgba(104, 107, 130, 0.35)"
              noArrow
              offset={12}
              render={({ content }) => <div dangerouslySetInnerHTML={{ __html: content ?? '' }} />}
              opacity={1}
            />,
            document.body
          )}
        <div className={`text-center ${!summonerData && !loading ? 'mt-4 mb-6' : 'mb-5'}`}>
          <h1
            data-testid="search-page-heading"
            className="text-4xl sm:text-5xl font-bold text-kraken-text tracking-[-0.03em] leading-[1.15]"
          >
            {isShowingStarredProfile
              ? isLoggedIn && formatWelcomeName(displayName, username)
                ? `Welcome back, ${formatWelcomeName(displayName, username)}`
                : welcomeName
                  ? `Welcome back ${welcomeName}`
                  : 'Find a player'
              : 'Find a player'}
          </h1>
          {!isShowingStarredProfile && !summonerData && (
            <p className="mt-2 text-sm text-kraken-muted">
              Search any Riot ID to view ranked standing, recent form, and match history.
            </p>
          )}
          {isShowingStarredProfile && starredProfile && (
            <div
              data-testid="starred-landing-badge"
              className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-kraken-amber/12 border border-kraken-amber/35 text-[11px] font-bold text-kraken-amber telemetry-nums"
            >
              <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
              </svg>
              <span>
                Starred Profile · {starredProfile.gameName}#{starredProfile.tagLine} ({starredProfile.region.replace(/[0-9]/g, '').toUpperCase()})
              </span>
            </div>
          )}
        </div>
        <SearchBar
          searchInput={localSearchInput}
          setSearchInput={setLocalSearchInput}
          region={region}
          setRegion={setRegion}
          handleSearchClick={handleSearchClick}
          handleKeyDown={handleKeyDown}
          loading={loading}
          recentSearches={recentSearches}
          showRecent={showRecent}
          setShowRecent={setShowRecent}
          handleClearRecentSearches={handleClearRecentSearches}
          startSearch={startSearch}
        />

        <div className="mt-8 w-full max-w-7xl min-w-0">
          {renderError()}
          {!loading && !summonerData && !error && !starredProfile && (
            <div className="w-full max-w-5xl mx-auto space-y-6">
              {/* Recent Searches Clickable Strip */}
              {recentSearches.length > 0 && (
                <section aria-label="Recent Searches" data-testid="recent-searches-cards">
                  <div className="flex items-center justify-between mb-2.5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#686b82] dark:text-[#9497a9]">
                      Recent Searches
                    </h2>
                    <button
                      type="button"
                      onClick={handleClearRecentSearches}
                      className="text-xs font-semibold text-[#7132f5] dark:text-[#a78bfa] hover:underline focus:outline-none"
                    >
                      Clear History
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                    {recentSearches.slice(0, 5).map((item, idx) => {
                      const [rName, rTag] = item.query.split('#');
                      return (
                        <button
                          key={`${item.server}-${item.query}-${idx}`}
                          type="button"
                          onClick={() => {
                            setRegion(item.server);
                            startSearch(rName || item.query, rTag || '', item.server);
                          }}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white dark:bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/30 hover:border-[#7132f5] text-left transition-all shadow-xs group"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#101114] dark:text-white truncate group-hover:text-[#7132f5] dark:group-hover:text-[#a78bfa]">
                              {rName}
                            </div>
                            <div className="text-[10px] text-[#686b82] dark:text-[#9497a9] telemetry-nums truncate">
                              #{rTag}
                            </div>
                          </div>
                          <span className="px-1.5 py-0.5 rounded-md bg-[#f6f6fa] dark:bg-[#101114] border border-[#dedee5] dark:border-[#686b82]/25 text-[10px] font-bold text-[#686b82] dark:text-[#9497a9] uppercase telemetry-nums shrink-0">
                            {item.server.replace(/[0-9]/g, '')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Featured Players Album-Tile Grid */}
              <section aria-label="Featured Players" data-testid="featured-players">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-[#101114] dark:text-white tracking-tight">
                      Featured Players
                    </h2>
                    <p className="text-xs text-[#686b82] dark:text-[#9497a9]">
                      Click any player card to inspect their ranked stats and recent games
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center rounded-xl bg-white dark:bg-[#14151a] p-0.5 border border-[#dedee5] dark:border-[#686b82]/30">
                      {(
                        [
                          { id: 'ALL', label: 'All' },
                          { id: 'EUW1', label: 'EUW' },
                          { id: 'KR', label: 'KR' },
                          { id: 'NA1', label: 'NA' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFeaturedRegionFilter(tab.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                            featuredRegionFilter === tab.id
                              ? 'bg-[#7132f5] text-white'
                              : 'text-[#686b82] dark:text-[#9497a9] hover:text-[#101114] dark:hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setRegion('EUW1');
                        startSearch('pride', 'persi', 'EUW1');
                      }}
                      className="text-xs font-semibold text-[#7132f5] dark:text-[#a78bfa] hover:underline focus:outline-none"
                    >
                      Don&apos;t know who to search for? Try pride#persi on EUW
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {FEATURED_PLAYERS.filter(
                    (p) => featuredRegionFilter === 'ALL' || p.region === featuredRegionFilter
                  ).map((player) => (
                    <button
                      key={`${player.region}-${player.gameName}-${player.tagLine}`}
                      type="button"
                      onClick={() => {
                        setRegion(player.region);
                        startSearch(player.gameName, player.tagLine, player.region);
                      }}
                      className="group relative aspect-square rounded-2xl overflow-hidden bg-[#14151a] border border-[#dedee5] dark:border-[#686b82]/30 hover:border-[#7132f5] transition-all duration-200 text-left shadow-[0_4px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_6px_28px_rgba(0,0,0,0.35)] hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[#7132f5]"
                    >
                      <img
                        src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${player.champion}_0.jpg`}
                        alt={`${player.gameName} — ${player.champion}`}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#101114] via-[#101114]/55 to-transparent" />

                      {/* Top Region + Live + Role Pill */}
                      <div className="relative z-10 p-3 flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-[#101114]/80 border border-[#686b82]/35 text-[10px] font-bold text-[#f4f5f8] uppercase tracking-wider backdrop-blur-sm telemetry-nums">
                            {player.regionLabel}
                          </span>
                          {(() => {
                            const entry =
                              featuredLiveStatuses[
                                buildLiveStatusKey({
                                  region: player.region,
                                  gameName: player.gameName,
                                  tagLine: player.tagLine,
                                })
                              ];
                            return entry?.status === 'live' && entry.queueId === 420 ? (
                              <LiveBadge
                                compact
                                className="!bg-[#101114]/85 !border-emerald-400/55 !text-emerald-300"
                              />
                            ) : null;
                          })()}
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-[#7132f5]/85 text-[10px] font-bold text-white uppercase tracking-wider backdrop-blur-sm">
                          {player.role}
                        </span>
                      </div>

                      {/* Bottom Player Info */}
                      <div className="absolute inset-x-0 bottom-0 z-10 p-3.5">
                        <div className="text-base font-bold text-white leading-tight group-hover:text-[#b99eff] transition-colors">
                          {player.displayName}
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-[#d4d6e2] break-words leading-snug telemetry-nums">
                          {player.gameName}
                          <span className="text-[#9497a9] ml-0.5 whitespace-nowrap">#{player.tagLine}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}
          {loading && renderSkeleton()}
          {loading && showLongSearchMessage && (
            <div className="text-center mt-4 text-[#7132f5] dark:text-[#a78bfa] animate-pulse font-semibold text-sm">
              Fetching full seasonal history... this might take a moment.
            </div>
          )}
          {summonerData && (
            <>
              {isCoachEvidenceFixture && (
                <div
                  data-testid="coach-evidence-fixture-banner"
                  className="mb-3 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3.5 py-2 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-bold uppercase tracking-wider text-amber-300">
                    Deterministic Review Fixture · CoachContractFixture#TEST
                  </span>
                  <span className="text-[11px] text-amber-200/90">
                    Synthetic 4-match contract sample (1 eligible 26.1+ Mid, 1 short &lt;10m Mid, 1 pre-26.1 Mid, 1 Jungle) · No live Riot API calls
                  </span>
                </div>
              )}
              <AnimatePresence>
                {showFullProfile && (
                    <PlayerProfile 
                        summonerData={summonerData} 
                        onClose={() => setShowFullProfile(false)} 
                    />
                )}
              </AnimatePresence>

              <div className="flow-root">
                <SummonerInfo
                  summonerData={summonerData}
                  handleRefresh={handleRefresh}
                  loading={loading}
                  refreshing={refreshing}
                  visibleMatches={matches}
                  onPlayerClick={handlePlayerClick}
                  onViewProfile={() => setShowFullProfile(true)}
                  showFullProfile={showFullProfile}
                  selectedChampion={selectedChampion}
                  onSelectChampion={(champ) =>
                    setSelectedChampion((prev) => (prev === champ ? null : champ))
                  }
                  onSelectMatch={(matchId) => {
                    setSelectedChampion(null);
                    setExternalExpandedMatchId(matchId);
                    document.querySelector('[data-testid="match-history"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                />
                <div className="min-w-0 overflow-hidden">
                  <MatchHistory 
                    puuid={summonerData.puuid} 
                    matches={matches} 
                    onPlayerClick={handlePlayerClick}
                    onLoadMore={loadMoreMatches}
                    hasMore={hasMore}
                    loadingMore={loadingMore}
                    region={summonerData.region}
                    selectedChampionFilter={selectedChampion}
                    onClearChampionFilter={() => setSelectedChampion(null)}
                    externalExpandedMatchId={externalExpandedMatchId}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default SearchPage;
