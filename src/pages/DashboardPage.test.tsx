import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from './DashboardPage';
import * as riotApi from '../api/riot';

vi.mock('../api/riot', () => ({
  getLeaderboard: vi.fn(),
  getBatchLiveStatuses: vi.fn(),
  getLeaderboardEnrichmentBatch: vi.fn(),
}));

describe('DashboardPage (Pro Ladder Scoreboard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  it('renders real leaderboard entries, SoloQ-only LIVE badge, and cache-only role/champions/trend with collecting fallback', async () => {
    vi.spyOn(riotApi, 'getLeaderboard').mockResolvedValue({
      entries: [
        { gameName: 'SoloQPlayer', tagLine: 'EUW', leaguePoints: 1600, wins: 150, losses: 100, rank: 'I' },
        { gameName: 'AramPlayer', tagLine: 'EUW', leaguePoints: 1500, wins: 140, losses: 100, rank: 'I' },
        { gameName: 'OfflinePlayer', tagLine: 'EUW', leaguePoints: 1400, wins: 130, losses: 100, rank: 'I' },
      ],
    });

    vi.spyOn(riotApi, 'getBatchLiveStatuses').mockResolvedValue({
      statuses: {
        'EUW1:soloqplayer#euw': { status: 'live', queueId: 420, gameMode: 'CLASSIC', checkedAtMs: 1000 },
        'EUW1:aramplayer#euw': { status: 'live', queueId: 450, gameMode: 'ARAM', checkedAtMs: 1000 },
        'EUW1:offlineplayer#euw': { status: 'offline', checkedAtMs: 1000 },
      },
    });

    vi.spyOn(riotApi, 'getLeaderboardEnrichmentBatch').mockResolvedValue({
      enrichments: {
        'EUW1:soloqplayer#euw': { role: 'JGL', champions: ['Elise', 'KhaZix'], lpDelta24h: 42, lpHistory: [1558, 1600] },
        'EUW1:aramplayer#euw': { role: null, champions: ['Ahri'], lpDelta24h: null, lpHistory: [] },
        'EUW1:offlineplayer#euw': { role: null, champions: [], lpDelta24h: null, lpHistory: [] },
      },
    });

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText('SoloQPlayer').length).toBeGreaterThan(0);
    });

    await waitFor(() => {
      expect(screen.getAllByTestId('live-badge')).toHaveLength(2);
    });

    expect(screen.getAllByText('JGL').length).toBeGreaterThan(0);
    expect(screen.getAllByText('+42').length).toBeGreaterThan(0);
    expect(screen.getAllByText('— collecting').length).toBeGreaterThan(0);

    const thead = document.querySelector('thead');
    expect(thead?.className).toContain('sticky');
    expect(thead?.className).toContain('top-0');
  });
});
