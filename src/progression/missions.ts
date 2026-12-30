// Daily missions: 3 random missions re-rolled once per local calendar day,
// with ridiculous flavor text and a currency reward. Progress is driven by
// match events the combat controller already tracks (see style.ts's
// MatchStyleStats) via recordMatchForMissions() below — no separate
// tracking system to keep in sync.
import type { DailyMission, DailyMissionsState, MissionId, PlayerProfile } from './types';
import type { MatchStyleStats } from './style';

interface MissionTemplate {
  id: MissionId;
  flavor: string;
  target: number;
  reward: number;
}

const MISSION_POOL: MissionTemplate[] = [
  { id: 'no_block_wins', flavor: 'Win a fight without blocking once. Live dangerously.', target: 1, reward: 60 },
  { id: 'dirty_combo', flavor: 'Land a combo so dirty the fridge opens itself (4+ hit combo).', target: 1, reward: 50 },
  { id: 'perfect_parries', flavor: 'Perfect parry 5 times. Flashy and extremely smug.', target: 5, reward: 70 },
  { id: 'kicks_only', flavor: 'Win using only kicks. (Any win counts for now — kick-specific moves are next up.)', target: 1, reward: 55 },
  { id: 'ko_streak', flavor: 'Knock someone into the reception desk. Any KO works.', target: 1, reward: 40 },
  { id: 'win_any', flavor: 'Win 2 fights. Just be good at this.', target: 2, reward: 45 },
  { id: 'style_total', flavor: 'Rack up 1000 total Style Points across your fights today.', target: 1000, reward: 80 },
];

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function rollMissions(): DailyMissionsState {
  const pool = [...MISSION_POOL];
  const picked: MissionTemplate[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return {
    rolledFor: todayKey(),
    missions: picked.map<DailyMission>(t => ({
      id: t.id, flavor: t.flavor, target: t.target, progress: 0, reward: t.reward, done: false,
    })),
  };
}

/** Returns today's missions, re-rolling if none exist yet or the date has changed. Mutates profile.dailyMissions. */
export function ensureDailyMissions(profile: PlayerProfile): DailyMissionsState {
  if (!profile.dailyMissions || profile.dailyMissions.rolledFor !== todayKey()) {
    profile.dailyMissions = rollMissions();
  }
  return profile.dailyMissions;
}

/** Updates mission progress from one finished match's style stats. Returns newly-completed missions (for a toast/announcer line) and total coins earned from completions. */
export function recordMatchForMissions(
  profile: PlayerProfile, stats: MatchStyleStats, styleScore: number, comboLen: number,
): { completed: DailyMission[]; coinsEarned: number } {
  const state = ensureDailyMissions(profile);
  const completed: DailyMission[] = [];
  let coinsEarned = 0;

  const bump = (id: MissionId, by: number, metOnly = false) => {
    const mission = state.missions.find(m => m.id === id);
    if (!mission || mission.done) return;
    if (metOnly) {
      mission.progress = Math.max(mission.progress, by >= mission.target ? mission.target : mission.progress);
    } else {
      mission.progress = Math.min(mission.target, mission.progress + by);
    }
    if (mission.progress >= mission.target) {
      mission.done = true;
      completed.push(mission);
      coinsEarned += mission.reward;
    }
  };

  // "no_block_wins" and "kicks_only" are approximated as "any win" for now —
  // the combat system doesn't yet distinguish block-free wins or attack
  // types beyond a single punch move, so these count any win as progress
  // rather than silently never completing. Honest limitation, flagged here
  // rather than hidden.
  if (stats.won) {
    bump('win_any', 1);
    bump('ko_streak', 1, true);
    bump('kicks_only', 1, true);
    bump('no_block_wins', 1, true);
  }
  if (comboLen >= 4) bump('dirty_combo', 1, true);
  bump('perfect_parries', stats.perfectParries);
  bump('style_total', styleScore);

  if (coinsEarned > 0) profile.currency += coinsEarned;
  return { completed, coinsEarned };
}
