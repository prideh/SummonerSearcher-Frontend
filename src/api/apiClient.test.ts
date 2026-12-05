import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import apiClient from './apiClient';
import { useAuthStore } from '../store/authStore';
import { useErrorStore } from '../store/errorStore';

describe('apiClient 401 handling', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
    useErrorStore.getState().setSessionExpiredMessage(null);
    useErrorStore.getState().setShowRateLimitError(false);
  });

  it('uses single-flight refresh-token when concurrent requests 401 and clears session + sets toast when refresh fails', async () => {
    useAuthStore.setState({
      token: 'expired-jwt',
      isLoggedIn: true,
      username: 'mahdi@example.com',
      is2faEnabled: false,
      darkMode: true,
    });

    const postSpy = vi.spyOn(axios, 'post').mockRejectedValue(new Error('Refresh failed'));

    const adapterSpy = vi.fn().mockImplementation(async (config) => {
      if (!config.headers?.Authorization) {
        return {
          data: { ok: true },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }
      const err: any = new Error('Request failed with status code 401');
      err.isAxiosError = true;
      err.config = config;
      err.response = { status: 401, data: 'Unauthorized' };
      throw err;
    });

    const prevAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapterSpy;

    try {
      const [userRes, riotRes] = await Promise.allSettled([
        apiClient.get('/user/recent-searches'),
        apiClient.get('/riot/summoner/NA1/Strompest/TTKAE'),
      ]);

      expect(userRes.status).toBe('rejected');
      expect(riotRes.status).toBe('fulfilled');
      expect(postSpy).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState().isLoggedIn).toBe(false);
      expect(useAuthStore.getState().token).toBeNull();
      expect(useErrorStore.getState().sessionExpiredMessage).toMatch(/session expired/i);
    } finally {
      apiClient.defaults.adapter = prevAdapter;
    }
  });
});
