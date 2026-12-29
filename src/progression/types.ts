// Per-fighter upgrade levels, 0..MAX_UPGRADE_LEVEL each. Generic stat axes for
// now (power/vitality/guard); unique per-character move sets are a separate,
// larger follow-up (see economy.ts for the leveling/cost math).
export interface FighterProgress {
  power: number;
  vitality: number;
  guard: number;
}

export const DEFAULT_FIGHTER_PROGRESS: FighterProgress = { power: 0, vitality: 0, guard: 0 };

// The whole local "account". No backend yet (see progression/store.ts) —
// this lives in the browser only, keyed by a player-chosen display name.
// The shape is deliberately flat/serializable so it can later be written to
// a real per-user Firestore document without changing callers.
export interface PlayerProfile {
  playerName: string;
  currency: number;
  fighters: Record<string, FighterProgress>;
}
