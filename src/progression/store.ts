// Local-only player profile persistence (localStorage). No Firebase project
// exists for this app yet, so there is no real sign-in or cloud sync: the
// profile below is tied to this browser only. The data shape in ./types is
// kept flat on purpose so this module can be swapped for a Firestore-backed
// one later (same PlayerProfile shape, same getFighterProgress helper)
// without touching any UI code.
import type {
  FighterMastery, FighterProgress, GameSettings, LeaderboardState, PlayerProfile,
} from './types';
import {
  DEFAULT_FIGHTER_MASTERY, DEFAULT_FIGHTER_PROGRESS, DEFAULT_LEADERBOARD, DEFAULT_SETTINGS,
} from './types';

const STORAGE_KEY = 'fk_player_profile_v1';

function defaultProfile(): PlayerProfile {
  return {
    playerName: 'Player',
    currency: 0,
    fighters: {},
    mastery: {},
    dailyMissions: null,
    weeklyMissions: null,
    monthlyMissions: null,
    leaderboard: { ...DEFAULT_LEADERBOARD },
    winStreak: 0,
    settings: { ...DEFAULT_SETTINGS },
    firstStylePoints: null,
    firstTitle: null,
    onboardingDone: false,
    loggedIn: false,
    avatarEmoji: '🥊',
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...defaultProfile(),
      ...parsed,
      fighters: parsed.fighters ?? {},
      mastery: parsed.mastery ?? {},
      leaderboard: { ...DEFAULT_LEADERBOARD, ...(parsed.leaderboard ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile, (key, value) => (
      value instanceof Set ? Array.from(value) : value
    )));
  } catch {
    // localStorage unavailable (private mode, quota, etc.) — progress just
    // won't persist across reloads; nothing in gameplay depends on the save
    // succeeding mid-round.
  }
}

export function getFighterProgress(profile: PlayerProfile, fighterId: string): FighterProgress {
  return profile.fighters[fighterId] ?? { ...DEFAULT_FIGHTER_PROGRESS };
}

export function setFighterProgress(profile: PlayerProfile, fighterId: string, progress: FighterProgress) {
  profile.fighters[fighterId] = progress;
}

export function getFighterMastery(profile: PlayerProfile, fighterId: string): FighterMastery {
  return profile.mastery[fighterId] ?? { ...DEFAULT_FIGHTER_MASTERY };
}

/** Folds one finished match's stats into a fighter's lifetime mastery. Mutates + returns the updated mastery. */
export function addMatchToMastery(
  profile: PlayerProfile, fighterId: string, won: boolean, damageDealt: number, styleEarned: number,
): FighterMastery {
  const current = getFighterMastery(profile, fighterId);
  const updated: FighterMastery = {
    matches: current.matches + 1,
    wins: current.wins + (won ? 1 : 0),
    damageDealt: current.damageDealt + damageDealt,
    styleEarned: current.styleEarned + styleEarned,
    // XP: a win is worth more than a loss, plus a slice of the style score
    // earned, so a flashy loss still feels worth something.
    xp: current.xp + (won ? 80 : 25) + Math.round(styleEarned / 10),
  };
  profile.mastery[fighterId] = updated;
  return updated;
}

/** Updates win streak + local leaderboard after a match. Returns whether a new "personal best" was set (for a toast/announcer line). */
export function recordMatchOutcome(
  profile: PlayerProfile, won: boolean, styleScore: number, koMs: number | null,
): { newBestStyle: boolean; newBestStreak: boolean; newBestKo: boolean; streak: number } {
  profile.winStreak = won ? profile.winStreak + 1 : 0;
  const board: LeaderboardState = profile.leaderboard;
  const newBestStyle = styleScore > board.bestStyleScore;
  const newBestStreak = profile.winStreak > board.bestWinStreak;
  const newBestKo = won && koMs !== null && (board.fastestKoMs === null || koMs < board.fastestKoMs);
  if (newBestStyle) board.bestStyleScore = styleScore;
  if (newBestStreak) board.bestWinStreak = profile.winStreak;
  if (newBestKo && koMs !== null) board.fastestKoMs = koMs;
  return { newBestStyle, newBestStreak, newBestKo, streak: profile.winStreak };
}

export function updateSettings(profile: PlayerProfile, patch: Partial<GameSettings>) {
  profile.settings = { ...profile.settings, ...patch };
}
