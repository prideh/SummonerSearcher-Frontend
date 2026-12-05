import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { useAuthStore } from './authStore';
import * as userApi from '../api/user';

vi.mock('axios', () => ({
  default: {
    post: vi.fn().mockResolvedValue({ data: 'ok' }),
  },
}));

vi.mock('../api/user', () => ({
  getStarredProfile: vi.fn(),
  updateStarredProfile: vi.fn(),
  getRecentSearches: vi.fn(),
  clearRecentSearches: vi.fn(),
}));

const resetStore = () => {
  localStorage.clear();
  useAuthStore.setState({
    token: null,
    isLoggedIn: false,
    is2faEnabled: false,
    darkMode: true,
    username: null,
    lastSearchedSummoner: null,
    starredProfile: null,
    searchInput: '',
    region: 'EUW1',
    recentSearches: [],
    authModalOpen: false,
    authView: 'login',
  });
};

describe('authStore starredProfile server & localStorage sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetStore();
  });

  it('keeps localStorage persistence when logged out without calling server endpoints', () => {
    const profile = {
      puuid: 'puuid-1',
      gameName: 'Lagily',
      tagLine: 'lol',
      region: 'EUW1',
      profileIconId: 29,
      summonerLevel: 450,
    };

    const starred = useAuthStore.getState().toggleStarredProfile(profile);
    expect(starred).toBe(true);
    expect(useAuthStore.getState().starredProfile).toEqual(profile);
    expect(userApi.updateStarredProfile).not.toHaveBeenCalled();

    const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}');
    expect(persisted.state.starredProfile).toEqual(profile);

    const unstarred = useAuthStore.getState().toggleStarredProfile(profile);
    expect(unstarred).toBe(false);
    expect(useAuthStore.getState().starredProfile).toBeNull();
    expect(userApi.updateStarredProfile).not.toHaveBeenCalled();
  });

  it('persists starred profile on the server when logged in and omits it from localStorage', async () => {
    (userApi.getStarredProfile as any).mockResolvedValue(null);
    (userApi.updateStarredProfile as any).mockResolvedValue({
      gameName: 'Agurin',
      tagLine: 'EUW',
      region: 'EUW1',
    });

    useAuthStore.getState().login('jwt-user-a', 'mahdi@example.com', false, true);
    await vi.waitFor(() => {
      expect(userApi.getStarredProfile).toHaveBeenCalledTimes(1);
    });

    const profile = {
      puuid: 'agurin-puuid',
      gameName: 'Agurin',
      tagLine: 'EUW',
      region: 'EUW1',
    };

    const starred = useAuthStore.getState().toggleStarredProfile(profile);
    expect(starred).toBe(true);
    expect(useAuthStore.getState().starredProfile).toEqual(profile);

    await vi.waitFor(() => {
      expect(userApi.updateStarredProfile).toHaveBeenCalledWith({
        gameName: 'Agurin',
        tagLine: 'EUW',
        region: 'EUW1',
      });
    });

    const persisted = JSON.parse(localStorage.getItem('auth-storage') || '{}');
    expect(persisted.state.starredProfile).toBeNull();

    // Unstar while logged in
    (userApi.updateStarredProfile as any).mockResolvedValueOnce(null);
    const unstarred = useAuthStore.getState().toggleStarredProfile(profile);
    expect(unstarred).toBe(false);
    expect(useAuthStore.getState().starredProfile).toBeNull();

    await vi.waitFor(() => {
      expect(userApi.updateStarredProfile).toHaveBeenLastCalledWith(null);
    });
  });

  it('performs a one-time copy of a local guest star on first login when server has none', async () => {
    const guestStar = {
      puuid: 'guest-puuid',
      gameName: 'GuestStar',
      tagLine: 'EUW',
      region: 'EUW1',
    };
    useAuthStore.getState().toggleStarredProfile(guestStar);
    expect(useAuthStore.getState().starredProfile).toEqual(guestStar);

    (userApi.getStarredProfile as any).mockResolvedValueOnce(null);
    (userApi.updateStarredProfile as any).mockResolvedValueOnce({
      gameName: 'GuestStar',
      tagLine: 'EUW',
      region: 'EUW1',
    });

    useAuthStore.getState().login('jwt-first', 'first@example.com', false, true);

    await vi.waitFor(() => {
      expect(userApi.updateStarredProfile).toHaveBeenCalledWith({
        gameName: 'GuestStar',
        tagLine: 'EUW',
        region: 'EUW1',
      });
      expect(useAuthStore.getState().starredProfile).toEqual({
        gameName: 'GuestStar',
        tagLine: 'EUW',
        region: 'EUW1',
      });
    });
  });

  it('lets the server value win on login if the account already has a starred profile', async () => {
    const guestStar = {
      gameName: 'GuestStar',
      tagLine: 'EUW',
      region: 'EUW1',
    };
    useAuthStore.getState().toggleStarredProfile(guestStar);

    const serverStar = {
      gameName: 'ServerStar',
      tagLine: 'NA1',
      region: 'NA1',
    };
    (userApi.getStarredProfile as any).mockResolvedValueOnce(serverStar);

    useAuthStore.getState().login('jwt-existing', 'existing@example.com', false, true);

    await vi.waitFor(() => {
      expect(useAuthStore.getState().starredProfile).toEqual(serverStar);
    });
    expect(userApi.updateStarredProfile).not.toHaveBeenCalled();
  });

  it('clears starredProfile on logout and isolates accounts when switching users on one browser', async () => {
    const starA = { gameName: 'PlayerA', tagLine: 'EUW', region: 'EUW1' };
    const starB = { gameName: 'PlayerB', tagLine: 'NA', region: 'NA1' };

    // Account A logs in with StarA on server
    (userApi.getStarredProfile as any).mockResolvedValueOnce(starA);
    useAuthStore.getState().login('jwt-a', 'userA@example.com', false, true);

    await vi.waitFor(() => {
      expect(useAuthStore.getState().starredProfile).toEqual(starA);
    });

    // Account A logs out -> starredProfile is cleared
    await useAuthStore.getState().logout();
    expect(axios.post).toHaveBeenCalled();
    expect(useAuthStore.getState().isLoggedIn).toBe(false);
    expect(useAuthStore.getState().starredProfile).toBeNull();
    const persistedAfterLogout = JSON.parse(localStorage.getItem('auth-storage') || '{}');
    expect(persistedAfterLogout.state.starredProfile).toBeNull();

    // Account B logs in on the same browser with NO star on server -> must NOT inherit StarA
    (userApi.getStarredProfile as any).mockResolvedValueOnce(null);
    useAuthStore.getState().login('jwt-b', 'userB@example.com', false, true);

    await vi.waitFor(() => {
      expect(userApi.getStarredProfile).toHaveBeenCalledTimes(2);
    });
    expect(userApi.updateStarredProfile).not.toHaveBeenCalled();
    expect(useAuthStore.getState().starredProfile).toBeNull();

    // Switching directly from Account B to Account C (with StarB on server) without logout
    (userApi.getStarredProfile as any).mockResolvedValueOnce(starB);
    useAuthStore.getState().login('jwt-c', 'userC@example.com', false, true);

    await vi.waitFor(() => {
      expect(useAuthStore.getState().starredProfile).toEqual(starB);
    });
  });

  it('stores displayName on login, clears on logout, and falls back to email prefix when empty', async () => {
    const { formatWelcomeName } = await import('./authStore');

    expect(formatWelcomeName('Mahdi', 'mahdi@example.com')).toBe('Mahdi');
    expect(formatWelcomeName('   ', 'mahdi@example.com')).toBe('mahdi');
    expect(formatWelcomeName(null, 'mahdi@example.com')).toBe('mahdi');
    expect(formatWelcomeName(null, null)).toBeNull();

    (userApi.getStarredProfile as any).mockResolvedValueOnce(null);
    useAuthStore.getState().login('jwt-1', 'mahdi@example.com', false, true, '  Mahdi  ');
    expect(useAuthStore.getState().displayName).toBe('Mahdi');

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().displayName).toBeNull();
  });

  it('detects expired JWTs and clears session cleanly via clearSession', async () => {
    const { isJwtExpired } = await import('./authStore');
    const encodePayload = (obj: Record<string, unknown>) =>
      btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

    const expiredJwt = `header.${encodePayload({ exp: Math.floor(Date.now() / 1000) - 60 })}.sig`;
    const validJwt = `header.${encodePayload({ exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;

    expect(isJwtExpired(expiredJwt)).toBe(true);
    expect(isJwtExpired(validJwt)).toBe(false);
    expect(isJwtExpired('non-jwt-token')).toBe(false);

    (userApi.getStarredProfile as any).mockResolvedValueOnce(null);
    useAuthStore.getState().login(expiredJwt, 'mahdi@example.com', false, true, 'Mahdi');
    expect(useAuthStore.getState().isLoggedIn).toBe(true);

    useAuthStore.getState().clearSession();
    expect(useAuthStore.getState().isLoggedIn).toBe(false);
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().username).toBeNull();
  });
});
