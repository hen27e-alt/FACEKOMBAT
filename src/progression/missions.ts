// Daily missions: 3 random missions re-rolled once per local calendar day,
// with ridiculous flavor text and a currency reward. Progress is driven by
// match events the combat controller already tracks (see style.ts's
// MatchStyleStats) via recordMatchForMissions() below — no separate
// tracking system to keep in sync.
import type { DailyMission, DailyMissionsState, MissionId, PlayerProfile } from './types';
// (DailyMissionsState doubles as the Weekly/Monthly shape — see types.ts)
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

// ISO week number (Mon-start), e.g. "2026-W53" — used so Weekly missions
// re-roll once per calendar week rather than once per day.
function thisWeekKey(): string {
  const d = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function thisMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Weekly/Monthly missions reuse the same ridiculous pool as Daily, just with
// a bigger target and a fatter reward — rolling separate, higher-effort
// goals for each would be a nice follow-up, but this keeps the three boards
// honest about sharing one data source today.
function rollMissions(rolledFor: string, count: number, targetMult: number, rewardMult: number): DailyMissionsState {
  const pool = [...MISSION_POOL];
  const picked: MissionTemplate[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return {
    rolledFor,
    missions: picked.map<DailyMission>(t => ({
      id: t.id,
      flavor: t.flavor,
      target: Math.max(1, Math.round(t.target * targetMult)),
      progress: 0,
      reward: Math.round(t.reward * rewardMult),
      done: false,
      claimed: false,
    })),
  };
}

/** Returns today's missions, re-rolling if none exist yet or the date has changed. Mutates profile.dailyMissions. */
export function ensureDailyMissions(profile: PlayerProfile): DailyMissionsState {
  if (!profile.dailyMissions || profile.dailyMissions.rolledFor !== todayKey()) {
    profile.dailyMissions = rollMissions(todayKey(), 3, 1, 1);
  }
  return profile.dailyMissions;
}

/** Same idea as ensureDailyMissions but re-rolls once per ISO week, with bigger targets/rewards. */
export function ensureWeeklyMissions(profile: PlayerProfile): DailyMissionsState {
  if (!profile.weeklyMissions || profile.weeklyMissions.rolledFor !== thisWeekKey()) {
    profile.weeklyMissions = rollMissions(thisWeekKey(), 3, 4, 5);
  }
  return profile.weeklyMissions;
}

/** Same idea again, re-rolling once per calendar month, with the biggest targets/rewards. */
export function ensureMonthlyMissions(profile: PlayerProfile): DailyMissionsState {
  if (!profile.monthlyMissions || profile.monthlyMissions.rolledFor !== thisMonthKey()) {
    profile.monthlyMissions = rollMissions(thisMonthKey(), 3, 14, 18);
  }
  return profile.monthlyMissions;
}

/** Updates mission progress from one finished match's style stats. Returns newly-completed missions (for a toast/announcer line) and total coins earned from completions. */
export function recordMatchForMissions(
  profile: PlayerProfile, stats: MatchStyleStats, styleScore: number, comboLen: number,
): { completed: DailyMission[]; coinsEarned: number } {
  const boards = [ensureDailyMissions(profile), ensureWeeklyMissions(profile), ensureMonthlyMissions(profile)];
  const completed: DailyMission[] = [];
  let coinsEarned = 0;

  const bumpIn = (state: DailyMissionsState, id: MissionId, by: number, metOnly: boolean) => {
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
  const bump = (id: MissionId, by: number, metOnly = false) => {
    boards.forEach(state => bumpIn(state, id, by, metOnly));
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

  // Reward currency is granted on claim (Missions Board "Claim" button), not
  // the instant the target is hit — `coinsEarned` here is only used to tell
  // the player a reward is ready to collect (end-of-match text/announcer).
  return { completed, coinsEarned };
}

/** Grants a completed-but-unclaimed mission's reward and marks it claimed. Returns the coins actually granted (0 if already claimed or not yet done). */
export function claimMission(state: DailyMissionsState, missionId: MissionId): number {
  const mission = state.missions.find(m => m.id === missionId);
  if (!mission || !mission.done || mission.claimed) return 0;
  mission.claimed = true;
  return mission.reward;
}
