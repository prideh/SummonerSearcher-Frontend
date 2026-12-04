import type { SummonerData } from '../types/summoner';
import type { MatchDto, ParticipantDto } from '../types/match';

export interface FeaturedPlayer {
  gameName: string;
  tagLine: string;
  region: string;
  regionLabel: string;
  role: string;
  champion: string;
  tier: string;
  rank: string;
  lp: number;
  winRate: number;
}

export const FEATURED_PLAYERS: FeaturedPlayer[] = [
  {
    gameName: 'pride',
    tagLine: 'persi',
    region: 'EUW1',
    regionLabel: 'EUW',
    role: 'Mid',
    champion: 'Ahri',
    tier: 'Master',
    rank: 'I',
    lp: 312,
    winRate: 58,
  },
  {
    gameName: 'Faker',
    tagLine: 'KR1',
    region: 'KR',
    regionLabel: 'KR',
    role: 'Mid',
    champion: 'Azir',
    tier: 'Challenger',
    rank: 'I',
    lp: 1142,
    winRate: 61,
  },
  {
    gameName: 'Caps',
    tagLine: 'EUW',
    region: 'EUW1',
    regionLabel: 'EUW',
    role: 'Mid',
    champion: 'Sylas',
    tier: 'Challenger',
    rank: 'I',
    lp: 984,
    winRate: 57,
  },
  {
    gameName: 'Chovy',
    tagLine: 'KR1',
    region: 'KR',
    regionLabel: 'KR',
    role: 'Mid',
    champion: 'Orianna',
    tier: 'Challenger',
    rank: 'I',
    lp: 1290,
    winRate: 63,
  },
  {
    gameName: 'Keria',
    tagLine: 'KR1',
    region: 'KR',
    regionLabel: 'KR',
    role: 'Support',
    champion: 'Thresh',
    tier: 'Grandmaster',
    rank: 'I',
    lp: 745,
    winRate: 56,
  },
  {
    gameName: 'Gumayusi',
    tagLine: 'KR1',
    region: 'KR',
    regionLabel: 'KR',
    role: 'ADC',
    champion: 'Jinx',
    tier: 'Challenger',
    rank: 'I',
    lp: 1088,
    winRate: 59,
  },
  {
    gameName: 'Zeus',
    tagLine: 'KR1',
    region: 'KR',
    regionLabel: 'KR',
    role: 'Top',
    champion: 'Aatrox',
    tier: 'Challenger',
    rank: 'I',
    lp: 1034,
    winRate: 58,
  },
  {
    gameName: 'Jankos',
    tagLine: 'EUW',
    region: 'EUW1',
    regionLabel: 'EUW',
    role: 'Jungle',
    champion: 'LeeSin',
    tier: 'Master',
    rank: 'I',
    lp: 428,
    winRate: 55,
  },
  {
    gameName: 'Doublelift',
    tagLine: 'NA1',
    region: 'NA1',
    regionLabel: 'NA',
    role: 'ADC',
    champion: 'Kaisa',
    tier: 'Grandmaster',
    rank: 'I',
    lp: 692,
    winRate: 57,
  },
  {
    gameName: 'CoreJJ',
    tagLine: 'NA1',
    region: 'NA1',
    regionLabel: 'NA',
    role: 'Support',
    champion: 'Nautilus',
    tier: 'Challenger',
    rank: 'I',
    lp: 915,
    winRate: 60,
  },
];

const SAMPLE_PUUID = 'sample-puuid-pride-persi';

function makeParticipant(
  puuid: string,
  teamId: 100 | 200,
  championName: string,
  teamPosition: string,
  win: boolean,
  kills: number,
  deaths: number,
  assists: number,
  cs: number,
  jgCs: number,
  gold: number,
  dmg: number,
  vision: number,
  riotIdGameName: string,
  riotIdTagline: string,
  items: [number, number, number, number, number, number, number],
  spells: [number, number] = [4, 14],
  keystone = 8112,
  secondaryStyle = 8200,
  csAt10 = 84
): ParticipantDto {
  return {
    puuid,
    teamId,
    championName,
    teamPosition,
    win,
    kills,
    deaths,
    assists,
    totalMinionsKilled: cs,
    neutralMinionsKilled: jgCs,
    goldEarned: gold,
    totalDamageDealtToChampions: dmg,
    damageDealtToObjectives: win ? 14200 : 6100,
    damageDealtToTurrets: win ? 5400 : 1800,
    visionScore: vision,
    champLevel: 16,
    summoner1Id: spells[0],
    summoner2Id: spells[1],
    item0: items[0],
    item1: items[1],
    item2: items[2],
    item3: items[3],
    item4: items[4],
    item5: items[5],
    item6: items[6],
    riotIdGameName,
    riotIdTagline,
    summonerName: riotIdGameName,
    gameEndedInEarlySurrender: false,
    challenges: {
      laneMinionsFirst10Minutes: csAt10,
      turretPlatesTaken: win ? 3 : 1,
      soloKills: kills >= 7 ? 2 : 1,
    },
    perks: {
      styles: [
        { style: 8100, selections: [{ perk: keystone, var1: 0, var2: 0, var3: 0 }] },
        { style: secondaryStyle, selections: [] },
      ],
    },
  } as unknown as ParticipantDto;
}

function makeSampleMatch(
  matchId: string,
  hoursAgo: number,
  durationSec: number,
  queueId: number,
  champion: string,
  oppChampion: string,
  win: boolean,
  k: number,
  d: number,
  a: number,
  cs: number,
  gold: number,
  dmg: number,
  vision: number,
  csAt10: number,
  items: [number, number, number, number, number, number, number],
  keystone = 8112
): MatchDto {
  const player = makeParticipant(
    SAMPLE_PUUID,
    100,
    champion,
    'MIDDLE',
    win,
    k,
    d,
    a,
    cs,
    12,
    gold,
    dmg,
    vision,
    'pride',
    'persi',
    items,
    [4, 14],
    keystone,
    8200,
    csAt10
  );
  const opp = makeParticipant(
    `opp-${matchId}`,
    200,
    oppChampion,
    'MIDDLE',
    !win,
    win ? 3 : 7,
    win ? 6 : 2,
    win ? 4 : 8,
    cs - 18,
    4,
    gold - 1800,
    dmg - 4500,
    vision - 6,
    'RivalMid',
    'EUW',
    [6655, 3020, 4645, 3157, 3089, 0, 3340],
    [4, 12],
    8229,
    8300,
    csAt10 - 6
  );
  const allies: ParticipantDto[] = [
    makeParticipant(`a1-${matchId}`, 100, 'Aatrox', 'TOP', win, 5, 3, 6, 198, 8, 12100, 21000, 22, 'Ironclad', 'EUW', [6692, 3047, 3071, 6333, 0, 0, 3340]),
    makeParticipant(`a2-${matchId}`, 100, 'LeeSin', 'JUNGLE', win, 6, 4, 11, 32, 165, 11800, 17400, 38, 'KickFlash', 'EUW', [6692, 3047, 3071, 3026, 0, 0, 3364]),
    player,
    makeParticipant(`a4-${matchId}`, 100, 'Jinx', 'BOTTOM', win, 8, 3, 7, 232, 12, 14100, 29400, 21, 'RocketQ', 'EUW', [3031, 3006, 3085, 3036, 0, 0, 3363]),
    makeParticipant(`a5-${matchId}`, 100, 'Thresh', 'UTILITY', win, 1, 4, 17, 28, 0, 8900, 8200, 62, 'Lantern', 'EUW', [3860, 3117, 3190, 3050, 0, 0, 3364]),
  ];
  const enemies: ParticipantDto[] = [
    makeParticipant(`e1-${matchId}`, 200, 'Renekton', 'TOP', !win, 4, 5, 3, 184, 4, 10800, 18200, 19, 'Croco', 'EUW', [6631, 3047, 3071, 0, 0, 0, 3340]),
    makeParticipant(`e2-${matchId}`, 200, 'Viego', 'JUNGLE', !win, 5, 5, 6, 28, 152, 11200, 16500, 29, 'MistKing', 'EUW', [6672, 3047, 3153, 0, 0, 0, 3364]),
    opp,
    makeParticipant(`e4-${matchId}`, 200, 'Kaisa', 'BOTTOM', !win, 6, 5, 5, 218, 8, 13200, 24100, 18, 'VoidSpark', 'EUW', [6672, 3006, 3124, 3089, 0, 0, 3363]),
    makeParticipant(`e5-${matchId}`, 200, 'Nautilus', 'UTILITY', !win, 1, 6, 11, 24, 0, 8100, 7400, 54, 'Anchor', 'EUW', [3860, 3111, 3190, 0, 0, 0, 3364]),
  ];

  return {
    metadata: { matchId },
    info: {
      gameId: Number(matchId.replace(/\D/g, '')) || 1001,
      gameCreation: Date.now() - hoursAgo * 3600 * 1000,
      gameDuration: durationSec,
      gameVersion: '16.5.600.1234',
      queueId,
      participants: [...allies, ...enemies],
    },
  } as unknown as MatchDto;
}

export function buildSampleSummonerData(
  gameName = 'pride',
  tagLine = 'persi',
  region = 'EUW1'
): SummonerData {
  const recentMatches: MatchDto[] = [
    makeSampleMatch('EUW1_9001', 1, 1840, 420, 'Ahri', 'Syndra', true, 11, 2, 9, 214, 14600, 31200, 34, 86, [6655, 3020, 4645, 3157, 3089, 1056, 3364], 8112),
    makeSampleMatch('EUW1_9002', 3, 1980, 420, 'Orianna', 'Azir', true, 7, 1, 12, 238, 15100, 29800, 39, 91, [6655, 3020, 3118, 3089, 3135, 0, 3363], 8214),
    makeSampleMatch('EUW1_9003', 5, 1620, 420, 'Sylas', 'Viktor', false, 5, 5, 6, 178, 11400, 22400, 24, 74, [3152, 3158, 3157, 4645, 0, 0, 3364], 8010),
    makeSampleMatch('EUW1_9004', 8, 2040, 420, 'Ahri', 'Leblanc', true, 9, 3, 11, 226, 15400, 33100, 36, 84, [6655, 3020, 4645, 3157, 3089, 3102, 3364], 8112),
    makeSampleMatch('EUW1_9005', 14, 1740, 420, 'Viktor', 'Hwei', true, 8, 2, 8, 219, 13900, 28900, 31, 88, [6655, 3020, 3100, 3089, 3157, 0, 3363], 8230),
    makeSampleMatch('EUW1_9006', 22, 1560, 420, 'Orianna', 'Ahri', false, 3, 4, 7, 188, 10800, 19600, 27, 79, [6655, 3020, 3118, 3157, 0, 0, 3363], 8214),
    makeSampleMatch('EUW1_9007', 27, 1910, 420, 'Azir', 'Orianna', true, 6, 2, 10, 244, 14800, 30400, 35, 92, [3115, 3020, 4645, 3089, 3157, 0, 3364], 8008),
    makeSampleMatch('EUW1_9008', 36, 1690, 420, 'Ahri', 'Zed', true, 10, 2, 7, 205, 13700, 27800, 32, 83, [6655, 3020, 4645, 3157, 0, 0, 3364], 8112),
  ];

  return {
    puuid: SAMPLE_PUUID,
    id: 'sample-summoner-id',
    gameName,
    tagLine,
    region,
    profileIconId: 4568,
    summonerLevel: 412,
    lastUpdated: new Date().toISOString(),
    recentMatches,
    totalMatches: 84,
    matchIds: recentMatches.map((m) => m.metadata?.matchId ?? '').filter(Boolean),
    soloQueueRank: {
      leagueId: 'sample-league-id',
      queueType: 'RANKED_SOLO_5x5',
      tier: 'MASTER',
      rank: 'I',
      leaguePoints: 312,
      wins: 49,
      losses: 35,
      hotStreak: true,
      veteran: false,
      freshBlood: false,
      inactive: false,
    },
    championStats: [
      { championName: 'Ahri', games: 32, wins: 20, losses: 12, kills: 268, deaths: 84, assists: 294, soloKills: 38, winRate: 62.5 },
      { championName: 'Orianna', games: 21, wins: 13, losses: 8, kills: 126, deaths: 54, assists: 210, soloKills: 14, winRate: 61.9 },
      { championName: 'Azir', games: 14, wins: 8, losses: 6, kills: 84, deaths: 42, assists: 132, soloKills: 11, winRate: 57.1 },
      { championName: 'Viktor', games: 10, wins: 5, losses: 5, kills: 62, deaths: 34, assists: 81, soloKills: 8, winRate: 50.0 },
      { championName: 'Sylas', games: 7, wins: 3, losses: 4, kills: 49, deaths: 31, assists: 52, soloKills: 12, winRate: 42.9 },
    ],
    overallStats: null,
  } as unknown as SummonerData;
}
