import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from './DashboardPage';
import * as riotApi from '../api/riot';

vi.mock('../api/riot', () => ({
  getLeaderboard: vi.fn(),
  getBatchLiveStatuses: vi.fn(),
}));

describe('DashboardPage (Pro Ladder Scoreboard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  it('renders real leaderboard entries and only shows LIVE badge for Ranked Solo/Duo (queueId 420)', async () => {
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

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText('SoloQPlayer').length).toBeGreaterThan(0);
    });

    // Both desktop table and mobile card render SoloQPlayer -> 2 live-badges total (1 per layout),
    // and ZERO for AramPlayer (queueId 450) or OfflinePlayer.
    await waitFor(() => {
      expect(screen.getAllByTestId('live-badge')).toHaveLength(2);
    });

    // Sticky header present on desktop table
    const thead = document.querySelector('thead');
    expect(thead?.className).toContain('sticky');
    expect(thead?.className).toContain('top-0');
  });
});
