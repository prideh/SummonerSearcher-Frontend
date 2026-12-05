export interface LeaderboardApiEntry {
  gameName: string;
  tagLine: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  rank: string;
}

export interface EnrichedLeaderboardEntry extends LeaderboardApiEntry {
  isLive: boolean;
  role: 'TOP' | 'JGL' | 'MID' | 'ADC' | 'SUP';
  champions: string[];
  lpDelta24h: number;
  lpHistory: number[];
}

const RAW_MOCK_BY_REGION: Record<string, LeaderboardApiEntry[]> = {
  EUW1: [
    { gameName: 'Caliste', tagLine: 'KC', leaguePoints: 2148, wins: 194, losses: 121, rank: 'I' },
    { gameName: 'Caps', tagLine: 'EUW', leaguePoints: 2012, wins: 178, losses: 118, rank: 'I' },
    { gameName: 'Razork', tagLine: 'FNC', leaguePoints: 1945, wins: 211, losses: 152, rank: 'I' },
    { gameName: 'Agurin', tagLine: 'EUW', leaguePoints: 1890, wins: 245, losses: 176, rank: 'I' },
    { gameName: 'NattyNatt', tagLine: '001', leaguePoints: 1834, wins: 168, losses: 112, rank: 'I' },
    { gameName: 'zInviicTusCL', tagLine: 'X1LAS', leaguePoints: 1788, wins: 162, losses: 119, rank: 'I' },
    { gameName: 'Wedzi Kozioł', tagLine: 'PL1', leaguePoints: 1740, wins: 153, losses: 114, rank: 'I' },
    { gameName: 'Hans Sama', tagLine: 'G2', leaguePoints: 1702, wins: 141, losses: 103, rank: 'I' },
    { gameName: 'Mikyx', tagLine: 'SUP', leaguePoints: 1665, wins: 164, losses: 125, rank: 'I' },
    { gameName: 'BrokenBlade', tagLine: 'TOP', leaguePoints: 1621, wins: 188, losses: 147, rank: 'I' },
    { gameName: 'Yike', tagLine: 'JGL', leaguePoints: 1590, wins: 139, losses: 102, rank: 'I' },
    { gameName: 'Humanoid', tagLine: 'MID', leaguePoints: 1548, wins: 147, losses: 116, rank: 'I' },
    { gameName: 'Noah', tagLine: 'ADC', leaguePoints: 1512, wins: 172, losses: 140, rank: 'I' },
    { gameName: 'Labrov', tagLine: 'GR', leaguePoints: 1480, wins: 158, losses: 129, rank: 'I' },
    { gameName: 'Nuc', tagLine: 'BDS', leaguePoints: 1445, wins: 133, losses: 108, rank: 'I' },
    { gameName: 'Sheo', tagLine: 'FR', leaguePoints: 1410, wins: 149, losses: 124, rank: 'I' },
  ],
  NA1: [
    { gameName: 'Dôûblêlift', tagLine: 'NA1', leaguePoints: 1986, wins: 174, losses: 109, rank: 'I' },
    { gameName: 'CoreJJ', tagLine: 'NA1', leaguePoints: 1910, wins: 189, losses: 128, rank: 'I' },
    { gameName: 'Blaber', tagLine: 'C9', leaguePoints: 1842, wins: 204, losses: 146, rank: 'I' },
    { gameName: 'Inspired', tagLine: 'FLY', leaguePoints: 1795, wins: 165, losses: 111, rank: 'I' },
    { gameName: 'Jojopyun', tagLine: 'NA1', leaguePoints: 1731, wins: 179, losses: 132, rank: 'I' },
    { gameName: 'Massu', tagLine: 'FLY', leaguePoints: 1684, wins: 154, losses: 112, rank: 'I' },
    { gameName: 'Impact', tagLine: 'TL', leaguePoints: 1640, wins: 192, losses: 151, rank: 'I' },
    { gameName: 'Busio', tagLine: 'NA1', leaguePoints: 1598, wins: 143, losses: 108, rank: 'I' },
    { gameName: 'APA', tagLine: 'TL', leaguePoints: 1554, wins: 168, losses: 135, rank: 'I' },
    { gameName: 'Sniper', tagLine: '100T', leaguePoints: 1511, wins: 151, losses: 121, rank: 'I' },
    { gameName: 'Quid', tagLine: 'KR1', leaguePoints: 1478, wins: 140, losses: 112, rank: 'I' },
    { gameName: 'Yeon', tagLine: 'TL', leaguePoints: 1435, wins: 163, losses: 134, rank: 'I' },
  ],
  KR: [
    { gameName: 'Chovy', tagLine: 'KR1', leaguePoints: 2295, wins: 218, losses: 124, rank: 'I' },
    { gameName: 'Faker', tagLine: 'KR1', leaguePoints: 2140, wins: 196, losses: 122, rank: 'I' },
    { gameName: 'Canyon', tagLine: 'KR1', leaguePoints: 2065, wins: 205, losses: 135, rank: 'I' },
    { gameName: 'Zeus', tagLine: 'KR1', leaguePoints: 1998, wins: 184, losses: 121, rank: 'I' },
    { gameName: 'Keria', tagLine: 'KR1', leaguePoints: 1920, wins: 177, losses: 119, rank: 'I' },
    { gameName: 'Gumayusi', tagLine: 'KR1', leaguePoints: 1874, wins: 191, losses: 136, rank: 'I' },
    { gameName: 'Viper', tagLine: 'HLE', leaguePoints: 1820, wins: 169, losses: 118, rank: 'I' },
    { gameName: 'Peyz', tagLine: 'KR1', leaguePoints: 1765, wins: 174, losses: 128, rank: 'I' },
    { gameName: 'Oner', tagLine: 'T1', leaguePoints: 1710, wins: 160, losses: 119, rank: 'I' },
    { gameName: 'ShowMaker', tagLine: 'DK', leaguePoints: 1662, wins: 183, losses: 141, rank: 'I' },
    { gameName: 'Bdd', tagLine: 'KT', leaguePoints: 1618, wins: 152, losses: 117, rank: 'I' },
    { gameName: 'Lehends', tagLine: 'KR1', leaguePoints: 1570, wins: 146, losses: 114, rank: 'I' },
  ],
};

const ROLES: Array<'TOP' | 'JGL' | 'MID' | 'ADC' | 'SUP'> = ['ADC', 'MID', 'JGL', 'TOP', 'SUP'];
const CHAMPS_BY_ROLE: Record<'TOP' | 'JGL' | 'MID' | 'ADC' | 'SUP', string[]> = {
  TOP: ['Aatrox', 'Jax', 'Ksante', 'Gnar'],
  JGL: ['LeeSin', 'Viego', 'Nidalee', 'Vi'],
  MID: ['Ahri', 'Orianna', 'Azir', 'Sylas'],
  ADC: ['Jinx', 'Kaisa', 'Ezreal', 'Varus'],
  SUP: ['Thresh', 'Nautilus', 'Rell', 'Bard'],
};
const DELTAS = [64, 42, -18, 88, 25, -31, 53, 19, -12, 71, 36, -24];

export function getMockLeaderboard(region: string): LeaderboardApiEntry[] {
  return (RAW_MOCK_BY_REGION[region] || RAW_MOCK_BY_REGION.EUW1).map((e) => ({ ...e }));
}

export function enrichLeaderboardEntries(entries: LeaderboardApiEntry[]): EnrichedLeaderboardEntry[] {
  return entries.map((entry, idx) => {
    const role = ROLES[idx % ROLES.length];
    const pool = CHAMPS_BY_ROLE[role];
    const lpDelta24h = DELTAS[idx % DELTAS.length];
    const base = entry.leaguePoints;
    const lpHistory = [
      base - lpDelta24h - 18,
      base - Math.round(lpDelta24h * 0.7),
      base - Math.round(lpDelta24h * 0.45),
      base - Math.round(lpDelta24h * 0.2),
      base,
    ];
    return {
      ...entry,
      isLive: true,
      role,
      champions: [pool[0], pool[1], pool[2]],
      lpDelta24h,
      lpHistory,
    };
  });
}
