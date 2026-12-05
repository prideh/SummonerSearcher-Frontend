import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getBatchLiveStatuses,
  type LiveStatusEntry,
  type LiveStatusPlayerQuery,
} from '../api/riot';

export const LIVE_STATUS_POLL_INTERVAL_MS = 90_000;

export function buildLiveStatusKey(player: LiveStatusPlayerQuery): string {
  const regionUpper = player.region.trim().toUpperCase();
  if (!regionUpper) return '';
  if (player.puuid && player.puuid.trim()) {
    return `${regionUpper}:${player.puuid.trim()}`;
  }
  const gameName = player.gameName?.trim().toLowerCase() ?? '';
  const tagLine = player.tagLine?.trim().toLowerCase() ?? '';
  if (gameName && tagLine) {
    return `${regionUpper}:${gameName}#${tagLine}`;
  }
  return '';
}

export function useLiveStatuses(
  players: LiveStatusPlayerQuery[],
  enabled: boolean = true
): Record<string, LiveStatusEntry> {
  const [statuses, setStatuses] = useState<Record<string, LiveStatusEntry>>({});
  const lastFetchedAtRef = useRef<number>(0);

  const normalizedPlayers = useMemo(() => {
    const seen = new Set<string>();
    const list: LiveStatusPlayerQuery[] = [];
    for (const p of players) {
      const key = buildLiveStatusKey(p);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(p);
    }
    return list;
  }, [players]);

  const playersSignature = useMemo(
    () => normalizedPlayers.map((p) => buildLiveStatusKey(p)).join('|'),
    [normalizedPlayers]
  );

  useEffect(() => {
    if (!enabled || normalizedPlayers.length === 0) {
      return;
    }

    let cancelled = false;
    let timerId: ReturnType<typeof setInterval> | null = null;
    let activeController: AbortController | null = null;

    const fetchNow = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      try {
        const res = await getBatchLiveStatuses(normalizedPlayers, controller.signal);
        if (!cancelled && res && res.statuses) {
          lastFetchedAtRef.current = Date.now();
          setStatuses((prev) => ({ ...prev, ...res.statuses }));
        }
      } catch {
        // Graceful degradation: leave existing/unknown state without noisy errors
      }
    };

    const startPolling = () => {
      if (timerId !== null) clearInterval(timerId);
      timerId = setInterval(() => {
        if (document.visibilityState === 'visible') {
          void fetchNow();
        }
      }, LIVE_STATUS_POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastFetchedAtRef.current >= LIVE_STATUS_POLL_INTERVAL_MS) {
          void fetchNow();
        }
        startPolling();
      } else {
        stopPolling();
      }
    };

    if (document.visibilityState === 'visible') {
      void fetchNow();
      startPolling();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      stopPolling();
      activeController?.abort();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, playersSignature, normalizedPlayers]);

  return statuses;
}
