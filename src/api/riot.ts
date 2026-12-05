import apiClient from './apiClient';

/**
 * Fetches the server status for a specific Riot Games region.
 * @param region - The region to check (e.g., 'EUW1', 'NA1').
 * @returns A promise that resolves with the server status data.
 */
export const getRiotServerStatus = async (region: string) => {
  const response = await apiClient.get(`/riot/status/${region}`);
  return response.data;
};

/**
 * Fetches summoner data, including profile, rank, and recent matches, by their Riot ID.
 * @param region - The summoner's region.
 * @param summonerName - The summoner's game name.
 * @param summonerTag - The summoner's tag line (without the '#').
 * @returns A promise that resolves with the summoner's data.
 * @throws An error with the message 'NOT_FOUND' if the summoner does not exist.
 */
export const getSummonerByName = async (
  region: string,
  summonerName: string,
  summonerTag: string,
  signal?: AbortSignal,
  options?: { progressive?: boolean; timeoutMs?: number }
) => {
  const response = await apiClient.get(`/riot/summoner/${region}/${summonerName}/${summonerTag}`, {
    signal,
    timeout: options?.timeoutMs ?? 35_000,
    params: options?.progressive === false ? undefined : { progressive: true },
  });
  
  // If the backend returns an empty body for a "not found" case, treat it as an error.
  if (!response.data) {
    throw new Error('NOT_FOUND');
  }
  return response.data;
};

/**
 * Fetches the Challenger leaderboard for a given region.
 * @param region - The region for which to fetch the leaderboard.
 * @returns A promise that resolves with the leaderboard data.
 */
export const getLeaderboard = async (region: string, signal?: AbortSignal) => {
  const response = await apiClient.get(`/riot/leaderboards/challenger/${region}`, { signal });
  return response.data;
};

/**
 * Fetches the live game for a specific summoner.
 * @param region - The region of the summoner.
 * @param puuid - The PUUID of the summoner.
 * @returns A promise that resolves with the live game data, or null if not in game.
 */
export const getLiveGame = async (region: string, puuid: string) => {
  const response = await apiClient.get(`/riot/live-game/${region}/${puuid}`);
  return response.data;
};

/**
 * Fetches a specific page of matches for a summoner.
 * @param region - The region of the summoner.
 * @param puuid - The PUUID of the summoner.
 * @param page - The page number (1-indexed).
 * @returns A promise that resolves with the list of matches.
 */
export const getMatches = async (region: string, puuid: string, page: number) => {
  const response = await apiClient.get(`/riot/matches/${region}/${puuid}?page=${page}`);
  return response.data;
};

export interface LiveStatusPlayerQuery {
  region: string;
  puuid?: string;
  gameName?: string;
  tagLine?: string;
}

export interface LiveStatusEntry {
  status: 'live' | 'offline' | 'unknown';
  gameMode?: string | null;
  queueId?: number | null;
  gameStartTime?: number | null;
  checkedAtMs: number;
}

export interface LiveStatusBatchResponse {
  statuses: Record<string, LiveStatusEntry>;
}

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

export const getBatchLiveStatuses = async (
  players: LiveStatusPlayerQuery[],
  signal?: AbortSignal
): Promise<LiveStatusBatchResponse> => {
  const response = await apiClient.post<LiveStatusBatchResponse>(
    '/riot/live-status/batch',
    { players },
    { signal }
  );
  return response.data;
};

export interface LeaderboardEnrichmentPlayerQuery {
  puuid?: string;
  gameName?: string;
  tagLine?: string;
  leaguePoints?: number;
}

export interface LeaderboardEnrichmentEntry {
  role: string | null;
  champions: string[];
  lpDelta24h: number | null;
  lpHistory: number[];
}

export interface LeaderboardEnrichmentBatchResponse {
  enrichments: Record<string, LeaderboardEnrichmentEntry>;
}

export const getLeaderboardEnrichmentBatch = async (
  region: string,
  players: LeaderboardEnrichmentPlayerQuery[],
  signal?: AbortSignal
): Promise<LeaderboardEnrichmentBatchResponse> => {
  const response = await apiClient.post<LeaderboardEnrichmentBatchResponse>(
    `/riot/leaderboards/challenger/${region}/enrichment/batch`,
    { players },
    { signal }
  );
  return response.data;
};


