import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useLiveStatuses, LIVE_STATUS_POLL_INTERVAL_MS } from './useLiveStatuses';
import * as riotApi from '../api/riot';

describe('useLiveStatuses', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('batches players and polls every 90s only while visible', async () => {
    const spy = vi.spyOn(riotApi, 'getBatchLiveStatuses').mockResolvedValue({
      statuses: {
        'EUW1:pride#persi': { status: 'live', checkedAtMs: 1000 },
        'KR:faker#kr1': { status: 'offline', checkedAtMs: 1000 },
      },
    });

    const players = [
      { region: 'EUW1', gameName: 'pride', tagLine: 'persi' },
      { region: 'KR', gameName: 'Faker', tagLine: 'KR1' },
    ];

    const { result } = renderHook(() => useLiveStatuses(players, true));

    await act(async () => {
      await Promise.resolve();
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.current['EUW1:pride#persi']?.status).toBe('live');
    expect(result.current['KR:faker#kr1']?.status).toBe('offline');

    // Advance 90s while visible -> polls again
    await act(async () => {
      vi.advanceTimersByTime(LIVE_STATUS_POLL_INTERVAL_MS);
      await Promise.resolve();
    });
    expect(spy).toHaveBeenCalledTimes(2);

    // Hide tab -> should not poll
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await act(async () => {
      vi.advanceTimersByTime(LIVE_STATUS_POLL_INTERVAL_MS * 2);
      await Promise.resolve();
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
