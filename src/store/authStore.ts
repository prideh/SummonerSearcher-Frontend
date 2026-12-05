import { create } from 'zustand';
import axios from 'axios';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { SummonerData } from '../types/summoner';
import { getStarredProfile, updateStarredProfile, type RecentSearch } from '../api/user';

export interface StarredProfile {
  puuid?: string;
  gameName: string;
  tagLine: string;
  region: string;
  profileIconId?: number;
  summonerLevel?: number;
}

export const isSameStarredProfile = (
  a: StarredProfile | null | undefined,
  b: { gameName: string; tagLine: string; region: string } | null | undefined
): boolean => {
  if (!a || !b) return false;
  return (
    a.gameName.trim().toLowerCase() === b.gameName.trim().toLowerCase() &&
    a.tagLine.trim().toLowerCase() === b.tagLine.trim().toLowerCase() &&
    a.region.trim().toUpperCase() === b.region.trim().toUpperCase()
  );
};

export const formatWelcomeName = (
  displayName: string | null | undefined,
  username: string | null | undefined
): string | null => {
  const trimmedDisplay = displayName?.trim();
  if (trimmedDisplay) return trimmedDisplay;
  const trimmedEmail = username?.trim();
  if (!trimmedEmail) return null;
  const atIndex = trimmedEmail.indexOf('@');
  if (atIndex > 0) {
    return trimmedEmail.slice(0, atIndex);
  }
  return trimmedEmail;
};

export const isJwtExpired = (token: string | null | undefined, skewSeconds = 10): boolean => {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp <= Math.floor(Date.now() / 1000) + skewSeconds;
  } catch {
    return false;
  }
};

/**
 * Defines the structure of the authentication and user state managed by Zustand.
 */
interface AuthState {
  token: string | null;
  isLoggedIn: boolean;
  is2faEnabled: boolean;
  darkMode: boolean;
  username: string | null;
  displayName: string | null;
  lastSearchedSummoner: SummonerData | 'NOT_FOUND' | null;
  starredProfile: StarredProfile | null;
  searchInput: string;
  region: string;
  recentSearches: RecentSearch[];
  
  // Modal State
  authModalOpen: boolean;
  authView: 'login' | 'register' | 'forgot-password';

  // Actions to update the state
  login: (
    token: string,
    email: string,
    is2faEnabled: boolean,
    darkMode: boolean,
    displayName?: string | null
  ) => void;
  logout: () => Promise<void>;
  clearSession: () => void;
  update2FAStatus: (isEnabled: boolean) => void;
  setDarkMode: (enabled: boolean) => void;
  setDisplayName: (displayName: string | null) => void;
  setRegion: (region: string) => void;
  setSearchInput: (input: string) => void;
  setLastSearchedSummoner: (summoner: SummonerData | 'NOT_FOUND' | null) => void;
  setStarredProfile: (profile: StarredProfile | null) => void;
  toggleStarredProfile: (profile: StarredProfile) => boolean;
  syncStarredProfile: (localStarCandidate?: StarredProfile | null) => Promise<void>;
  addRecentSearch: (search: RecentSearch) => void;
  clearRecentSearches: () => void;
  
  // Modal Actions
  openAuthModal: (view: 'login' | 'register' | 'forgot-password') => void;
  closeAuthModal: () => void;
}

let inFlightStarSync: { token: string; promise: Promise<void> } | null = null;

/**
 * Creates a persistent Zustand store for managing authentication and user-related state.
 * `persist` middleware saves the specified parts of the state to localStorage,
 * so it remains available across browser sessions.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      isLoggedIn: false,
      is2faEnabled: false,
      darkMode: true, // Default to dark mode
      username: null,
      displayName: null,
      lastSearchedSummoner: null,
      starredProfile: null,
      searchInput: '',
      region: 'EUW1', // Default region
      recentSearches: [],
      
      authModalOpen: false,
      authView: 'login',

      /**
       * Sets the user's state to logged-in upon successful authentication.
       * Copies a guest local star once if the server account has none; otherwise server wins.
       */
      login: (token, email, is2faEnabled, darkMode, displayName) => {
        const prevState = get();
        const isSameAccountRefresh = prevState.isLoggedIn && prevState.username === email;
        const localStarBeforeLogin = !prevState.isLoggedIn ? prevState.starredProfile : null;
        const normalizedDisplayName =
          displayName !== undefined ? displayName?.trim() || null : prevState.displayName;

        if (isSameAccountRefresh) {
          set({
            token,
            isLoggedIn: true,
            username: email,
            is2faEnabled,
            darkMode,
            displayName: normalizedDisplayName,
          });
          return;
        }

        set({
          token,
          isLoggedIn: true,
          username: email,
          displayName: displayName?.trim() || null,
          is2faEnabled,
          darkMode,
          starredProfile: null,
        });

        void get().syncStarredProfile(localStarBeforeLogin);
      },
      /**
       * Clears all authentication and user-specific data from the state and localStorage.
       * Also calls the backend to clear the refresh token cookie.
       */
      logout: async () => {
        inFlightStarSync = null;
        try {
          await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/auth/logout`, {}, { withCredentials: true });
        } catch (error) {
          console.error('Logout failed:', error);
        }

        set({
          token: null,
          isLoggedIn: false,
          username: null,
          displayName: null,
          is2faEnabled: false,
          lastSearchedSummoner: null,
          starredProfile: null,
          searchInput: '',
          recentSearches: [],
        });
      },
      clearSession: () => {
        inFlightStarSync = null;
        set({
          token: null,
          isLoggedIn: false,
          username: null,
          displayName: null,
          is2faEnabled: false,
          starredProfile: null,
          recentSearches: [],
        });
      },
      // Action to update only the 2FA status.
      update2FAStatus: (isEnabled: boolean) => set({ is2faEnabled: isEnabled }),
      // Action to update the dark mode preference.
      setDarkMode: (enabled: boolean) => set({ darkMode: enabled }),
      // Action to update the optional display name.
      setDisplayName: (displayName: string | null) =>
        set({ displayName: displayName?.trim() || null }),
      // Action to update the selected search region.
      setRegion: (newRegion: string) => set({ region: newRegion }),
      // Action to update the content of the search bar.
      setSearchInput: (input: string) => set({ searchInput: input }),
      // Action to cache the last successfully searched summoner data or a 'NOT_FOUND' status.
      setLastSearchedSummoner: (summoner) => set({ lastSearchedSummoner: summoner }),
      // Action to set or clear the starred landing page profile in cache.
      setStarredProfile: (profile) => set({ starredProfile: profile }),
      // Action to sync the starred profile with the backend for the currently logged-in account.
      syncStarredProfile: async (localStarCandidate = null) => {
        const { isLoggedIn, token } = get();
        if (!isLoggedIn || !token) return;

        if (inFlightStarSync && inFlightStarSync.token === token) {
          return inFlightStarSync.promise;
        }

        const syncPromise = (async () => {
          try {
            const serverStar = await getStarredProfile();
            if (!get().isLoggedIn || get().token !== token) return;

            if (serverStar) {
              set({ starredProfile: serverStar });
              return;
            }

            if (localStarCandidate) {
              const copied = await updateStarredProfile({
                gameName: localStarCandidate.gameName,
                tagLine: localStarCandidate.tagLine,
                region: localStarCandidate.region,
              });
              if (!get().isLoggedIn || get().token !== token) return;
              set({ starredProfile: copied ?? localStarCandidate });
              return;
            }

            set({ starredProfile: null });
          } catch (error) {
            console.error('Failed to sync starred profile:', error);
          } finally {
            if (inFlightStarSync?.token === token) {
              inFlightStarSync = null;
            }
          }
        })();

        inFlightStarSync = { token, promise: syncPromise };
        return syncPromise;
      },
      // Action to toggle a profile as the starred landing page profile. Returns true if starred, false if unstarred.
      toggleStarredProfile: (profile) => {
        const current = get().starredProfile;
        const isRemoving = isSameStarredProfile(current, profile);
        const next = isRemoving ? null : profile;
        set({ starredProfile: next });

        if (get().isLoggedIn && get().token) {
          const expectedToken = get().token;
          void updateStarredProfile(
            next
              ? { gameName: next.gameName, tagLine: next.tagLine, region: next.region }
              : null
          ).catch((error) => {
            console.error('Failed to update starred profile on server:', error);
            if (get().token === expectedToken) {
              set({ starredProfile: current });
            }
          });
        }

        return !isRemoving;
      },
      // Action to add a recent search locally (for guest users)
      addRecentSearch: (search) => {
          const currentSearches = get().recentSearches;
          // Filter out duplicates (same query and server)
          const filtered = currentSearches.filter(
              s => !(s.query.toLowerCase() === search.query.toLowerCase() && s.server === search.server)
          );
          // Add new search to the front and limit to 5
          const updated = [search, ...filtered].slice(0, 5);
          set({ recentSearches: updated });
      },
      // Action to clear local recent searches
      clearRecentSearches: () => set({ recentSearches: [] }),
      
      openAuthModal: (view) => set({ authModalOpen: true, authView: view }),
      closeAuthModal: () => set({ authModalOpen: false }),
    }),
    {
      name: 'auth-storage', // name of the item in the storage (must be unique)
      storage: createJSONStorage(() => localStorage), // (optional) by default, 'localStorage' is used
      // `partialize` ensures only the specified fields are persisted to localStorage.
      // When logged in, starredProfile lives on the server per account instead of in localStorage.
      partialize: (state) => ({ 
          token: state.token, 
          username: state.username, 
          displayName: state.token ? state.displayName : null,
          is2faEnabled: state.is2faEnabled, 
          darkMode: state.darkMode, 
          region: state.region, 
          isLoggedIn: !!state.token, 
          searchInput: state.searchInput,
          recentSearches: state.recentSearches,
          starredProfile: state.token ? null : state.starredProfile,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && (state.isLoggedIn || state.token) && (!state.token || isJwtExpired(state.token))) {
          state.clearSession();
        }
      },
    }
  )
);