// Per-fighter upgrade levels, 0..MAX_UPGRADE_LEVEL each. Generic stat axes for
// now (power/vitality/guard); unique per-character move sets are a separate,
// larger follow-up (see economy.ts for the leveling/cost math).
export interface FighterProgress {
  power: number;
  vitality: number;
  guard: number;
}

export const DEFAULT_FIGHTER_PROGRESS: FighterProgress = { power: 0, vitality: 0, guard: 0 };

// --- Fighter Mastery ---------------------------------------------------
// Separate from FighterProgress (which spends currency on stat upgrades):
// mastery tracks lifetime usage of a fighter and levels up from XP earned
// by playing as them, independent of whether the player has spent coins.
export interface FighterMastery {
  matches: number;
  wins: number;
  damageDealt: number;
  styleEarned: number;
  xp: number;
}

export const DEFAULT_FIGHTER_MASTERY: FighterMastery = {
  matches: 0, wins: 0, damageDealt: 0, styleEarned: 0, xp: 0,
};

export const MAX_MASTERY_LEVEL = 10;
// XP needed to finish level N (index 0 = XP to reach level 2, etc.) — a
// gentle ramp so level 10 takes real playtime without feeling endless.
export const MASTERY_XP_PER_LEVEL = 150;

export function masteryLevel(mastery: FighterMastery): number {
  return Math.min(MAX_MASTERY_LEVEL, 1 + Math.floor(mastery.xp / MASTERY_XP_PER_LEVEL));
}

export function masteryTitle(level: number): string {
  const titles = [
    'Fresh Face', 'Parking Lot Scrapper', 'Reception Regular', 'Waiting Room Veteran',
    'ER Frequent Flyer', 'Condiment Criminal', 'Vending Machine Menace', 'Hallway Legend',
    'Chaos Incarnate', 'FACE KOMBAT Icon',
  ];
  return titles[Math.min(titles.length - 1, Math.max(0, level - 1))];
}

// --- Daily missions ------------------------------------------------------
export type MissionId =
  | 'no_block_wins' | 'dirty_combo' | 'perfect_parries' | 'kicks_only' | 'ko_streak' | 'win_any' | 'style_total';

export interface DailyMission {
  id: MissionId;
  flavor: string;
  target: number;
  progress: number;
  reward: number; // currency
  /** Target reached — reward is ready, but not yet granted until claimed (see missions.ts's claimMission). */
  done: boolean;
  /** Reward has actually been collected via the Missions Board's "Claim" button. */
  claimed: boolean;
}

export interface DailyMissionsState {
  /** ISO date (YYYY-MM-DD, local) these missions were rolled for. */
  rolledFor: string;
  missions: DailyMission[];
}

// Weekly/Monthly missions share the exact same shape as Daily (a mission
// list keyed to a re-roll period) — only the key format differs ("2026-W53"
// for weekly, "2026-12" for monthly). Aliased rather than duplicated so
// missions.ts can use one generic roll/track function for all three boards.
export type WeeklyMissionsState = DailyMissionsState;
export type MonthlyMissionsState = DailyMissionsState;

// --- Local leaderboard + streaks -----------------------------------------
export interface LeaderboardState {
  bestStyleScore: number;
  bestWinStreak: number;
  fastestKoMs: number | null;
}

export const DEFAULT_LEADERBOARD: LeaderboardState = {
  bestStyleScore: 0, bestWinStreak: 0, fastestKoMs: null,
};

// --- Settings --------------------------------------------------------------
export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  announcerVolume: number;
  screenShake: boolean;
  reduceFlashing: boolean;
  chaosMode: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.5, sfxVolume: 0.7, announcerVolume: 0.8, screenShake: true, reduceFlashing: false, chaosMode: false,
};

// The whole local "account". No backend yet (see progression/store.ts) —
// this lives in the browser only, keyed by a player-chosen display name.
// The shape is deliberately flat/serializable so it can later be written to
// a real per-user Firestore document without changing callers.
export interface PlayerProfile {
  playerName: string;
  currency: number;
  fighters: Record<string, FighterProgress>;
  mastery: Record<string, FighterMastery>;
  dailyMissions: DailyMissionsState | null;
  weeklyMissions: WeeklyMissionsState | null;
  monthlyMissions: MonthlyMissionsState | null;
  leaderboard: LeaderboardState;
  /** Whether the player has gone through the local "Create Profile" step (Profile/Login screen). No real auth/backend — just a display name saved to this browser. */
  loggedIn: boolean;
  /** A single emoji used as the player's avatar on the Profile screen. */
  avatarEmoji: string;
  winStreak: number;
  settings: GameSettings;
  firstStylePoints: number | null;
  firstTitle: string | null;
  onboardingDone: boolean;
  // The player's own "crazy fighter": their captured face on a goofy
  // placeholder body (see src/arena/fighters.ts's createCustomFighter and
  // src/main.ts's camera capture flow). The photo is a data: URL, saved
  // only in this browser's localStorage — never uploaded anywhere.
  customFighter?: { photoDataUrl: string };
}
