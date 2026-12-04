import { useState, useEffect, useCallback } from 'react';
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

/**
 * The main page for searching for summoners and viewing their profile and match history.
 */
const SearchPage: React.FC = () => {
  const [summonerData, setSummonerData] = useState<SummonerData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const { region: pathRegion, riotId } = useParams<{ region: string; riotId: string }>();
  const navigate = useNavigate();
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  const [showRecent, setShowRecent] = useState(false);
  const [showFullProfile, setShowFullProfile] = useState(false);
  const [showLongSearchMessage, setShowLongSearchMessage] = useState(false);
  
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

  /**
   * Core function to perform a summoner search via the API.
   * @param name - The summoner's game name.
   * @param tag - The summoner's tag line.
   * @param searchRegion - The region to search in.
   * @param isRefresh - Whether this is a refresh operation (doesn't clear input)
   */
  const performSearch = useCallback(async (name: string, tag: string, searchRegion: string, isRefresh = false, signal?: AbortSignal) => {
    let longSearchTimeout: ReturnType<typeof setTimeout>;
    
    // Check if logged in to decide how to save recent search
    const loggedIn = useAuthStore.getState().isLoggedIn;

    try {
      setShowLongSearchMessage(false);
      // Set a timeout to show the long search message if the request takes longer than 5 seconds
      longSearchTimeout = setTimeout(() => {
        setShowLongSearchMessage(true);
      }, 5000);

      const apiData: Omit<SummonerData, 'region' | 'lastUpdated'> = await getSummonerByName(searchRegion, name, tag, signal);
      const updatedTimestamp = new Date().toISOString();
      const fullData: SummonerData = { ...apiData, region: searchRegion, lastUpdated: updatedTimestamp };
      setSummonerData(fullData);
      setShowFullProfile(false); // Close profile on new search
      
      // Initialize matches and pagination
      setMatches(fullData.recentMatches);
      setPage(1);
      setHasMore(fullData.recentMatches.length === 20); // If we got a full page, assume there's more
      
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
      } else if (axios.isAxiosError(err)) {
        if (err.response?.status === 504) {
          setError('The Riot API is taking too long to respond. Please try again later.');
        } else if (err.response?.data && typeof err.response.data === 'string') {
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

      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
        // Clear the search input after search completes (but not on refresh)
        if (!isRefresh) {
           setLocalSearchInput('');
        }
      }
    }
  }, [fetchRecentSearches, setLastSearchedSummoner, addRecentSearch]);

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

  useEffect(() => {
    if (isCoachEvidenceFixture) {
      setError(null);
      setLoading(false);
      setSummonerData(COACH_EVIDENCE_REVIEW_FIXTURE);
      setMatches(COACH_EVIDENCE_REVIEW_FIXTURE.recentMatches);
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

      // Avoid re-fetching if the data is already displayed for the current URL params and region
      if (
        summonerData &&
        summonerData.gameName.toLowerCase() === gameNameFromUrl.toLowerCase() &&
        summonerData.tagLine.toLowerCase() === tagLineFromUrl.toLowerCase() &&
        summonerData.region === apiRegion
      ) {
        return;
      }

      setLocalSearchInput(`${gameNameFromUrl}#${tagLineFromUrl}`);
      setLoading(true);
      setError(null);
      // Only clear data if we are actually searching for a different person/region
      if (!summonerData || summonerData.gameName !== gameNameFromUrl || summonerData.tagLine !== tagLineFromUrl || summonerData.region !== apiRegion) {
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
  }, [searchParams, performSearch, lastSearchedSummoner, starredProfile, summonerData, setRegion, pathRegion, riotId, navigate]);
  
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
      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-700/50 text-rose-800 dark:text-rose-200 p-4 rounded-lg flex items-center space-x-3 shadow-xs" role="alert">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <span className="text-sm font-medium">{error}</span>
      </div>
    );
  };

  const isLandingWithoutUrlParams =
    !searchParams.get('gameName') &&
    !searchParams.get('tagLine') &&
    !pathRegion &&
    !riotId &&
    !isCoachEvidenceFixture;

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
    : 'Summoner Search | Summoner Searcher';
    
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
    <div className="flex-1 h-full overflow-y-auto w-full">
      <SEO title={seoTitle} description={seoDescription} schema={seoSchema} />
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 py-6 flex flex-col items-center">
        <Tooltip 
          id="item-tooltip" 
          place="top"
          style={{ backgroundColor: 'rgb(15 23 42)', borderRadius: '6px', padding: '8px 12px', zIndex: 50 }}
          border="1px solid rgb(51 65 85)"
          noArrow
          offset={10}
          render={({ content }) => <div dangerouslySetInnerHTML={{ __html: content ?? '' }} />}
          opacity={1}
        />
        <div className="text-center mb-5">
          <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.2em] text-sky-600 dark:text-cyan-400 mb-1">
            League of Legends Telemetry & Match Analytics
          </span>
          <h1
            data-testid="search-page-heading"
            className="text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight"
          >
            {isShowingStarredProfile
              ? isLoggedIn && formatWelcomeName(displayName, username)
                ? `Welcome back, ${formatWelcomeName(displayName, username)}`
                : welcomeName
                  ? `Welcome back ${welcomeName}`
                  : 'Summoner Search'
              : 'Summoner Search'}
          </h1>
          {isShowingStarredProfile && starredProfile && (
            <div
              data-testid="starred-landing-badge"
              className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold text-amber-700 dark:text-amber-300 telemetry-nums"
            >
              <svg className="w-3 h-3 text-amber-500 dark:text-amber-400 fill-current" viewBox="0 0 24 24">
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

        <div className="mt-6 w-full max-w-7xl min-w-0">
          {renderError()}
          {!loading && !summonerData && !error && !starredProfile && (
            <div className="text-center text-sm text-slate-500 dark:text-slate-400">
              <p>
                Don't know who to search for? Try an example:
                <button
                  onClick={() => {
                    setRegion('euw1');
                    startSearch('pride', 'persi', 'euw1');
                  }}
                  className="ml-1.5 font-bold text-sky-600 hover:text-sky-500 dark:text-cyan-400 dark:hover:text-cyan-300 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 rounded"
                >
                  pride#persi on EUW
                </button>
              </p>
            </div>
          )}
          {loading && renderSkeleton()}
          {loading && showLongSearchMessage && (
            <div className="text-center mt-4 text-sky-600 dark:text-cyan-400 animate-pulse font-semibold text-sm">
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

              <SummonerInfo
                summonerData={summonerData}
                handleRefresh={handleRefresh}
                loading={loading}
                refreshing={refreshing}
                visibleMatches={matches}
                onPlayerClick={handlePlayerClick}
                onViewProfile={() => setShowFullProfile(true)}
                showFullProfile={showFullProfile}
              />
            </>
          )}
          {summonerData && (
            <MatchHistory 
              puuid={summonerData.puuid} 
              matches={matches} 
              onPlayerClick={handlePlayerClick}
              onLoadMore={loadMoreMatches}
              hasMore={hasMore}
              loadingMore={loadingMore}
              region={summonerData.region}
            />
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default SearchPage;
