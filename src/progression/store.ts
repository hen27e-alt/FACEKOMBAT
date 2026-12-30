// Local-only player profile persistence (localStorage). No Firebase project
// exists for this app yet, so there is no real sign-in or cloud sync: the
// profile below is tied to this browser only. The data shape in ./types is
// kept flat on purpose so this module can be swapped for a Firestore-backed
// one later (same PlayerProfile shape, same getFighterProgress helper)
// without touching any UI code.
import type { FighterProgress, PlayerProfile } from './types';
import { DEFAULT_FIGHTER_PROGRESS } from './types';

const STORAGE_KEY = 'fk_player_profile_v1';

function defaultProfile(): PlayerProfile {
  return { playerName: 'Player', currency: 0, fighters: {} };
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
    };
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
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
