// Arcade-style combo logic, kept separate from combat.ts's frame-by-frame
// hit resolution so the "what does a combo DO" rules live in one place:
// damage scaling per hit, escalating juice tiers (5+/10+/15+ hits), and the
// frame-advantage math frame data is supposed to produce (on-hit/on-block).
import type { AttackData } from './attack-data';

/** on-hit / on-block frame advantage, per the standard fighting-game formula. Positive = attacker acts first. */
export function frameAdvantageOnHit(attack: AttackData): number {
  return Math.round((attack.hitstun - attack.recovery) * 60); // expressed in frames at 60fps for readability
}
export function frameAdvantageOnBlock(attack: AttackData): number {
  return Math.round((attack.blockstun - attack.recovery) * 60);
}

// Damage scaling: fixed tiers by hit index within the current combo string
// (1-based — the first hit of a combo is index 1, full damage).
//   hits 1-3:  100%
//   hits 4-7:   85%
//   hits 8-12:  70%
//   hits 13+:   55%
export function scaledComboDamage(baseDamage: number, comboIndex: number): number {
  let factor = 1;
  if (comboIndex >= 13) factor = 0.55;
  else if (comboIndex >= 8) factor = 0.70;
  else if (comboIndex >= 4) factor = 0.85;
  return Math.max(1, Math.round(baseDamage * factor));
}

// Hitstop (both fighters freeze briefly on a meaningful hit), by attack
// weight class: light / medium / heavy-or-launcher. The project currently
// ships 3 example attacks (light_punch, heavy_kick, launcher — see
// attack-data.ts) with no "medium" yet, so heavy_kick and launcher both
// read as the heavy/launcher tier; the medium tier is here and wired for
// whenever a medium attack is added.
export type AttackWeightClass = 'light' | 'medium' | 'heavy';

export function attackWeightClass(attack: AttackData): AttackWeightClass {
  if (attack.canJuggle || attack.damage >= 16) return 'heavy';
  if (attack.damage >= 10) return 'medium';
  return 'light';
}

export function baseHitstop(weightClass: AttackWeightClass): number {
  switch (weightClass) {
    case 'heavy': return 0.11;
    case 'medium': return 0.07;
    default: return 0.045;
  }
}

export type ComboTier = 'none' | 'building' | 'hype' | 'on_fire';

/** Escalating juice tiers: 5+ hits = announcer starts reacting, 10+ = bigger hitstop/shake, 15+ = "ON FIRE". */
export function comboTier(streak: number): ComboTier {
  if (streak >= 15) return 'on_fire';
  if (streak >= 10) return 'hype';
  if (streak >= 5) return 'building';
  return 'none';
}

/** Extra hitstop/shake multiplier for the current combo tier — stacks on top of the per-hit base values in combat.ts. */
export function comboTierJuiceMultiplier(tier: ComboTier): number {
  switch (tier) {
    case 'on_fire': return 1.9;
    case 'hype': return 1.5;
    case 'building': return 1.15;
    default: return 1;
  }
}

/** "ON FIRE" (15+ hit combo) also grants a temporary damage boost while the streak holds. */
export function comboTierDamageMultiplier(tier: ComboTier): number {
  return tier === 'on_fire' ? 1.25 : 1;
}

const COMBO_ANNOUNCE_LINES: Record<number, string[]> = {
  5: ['He\'s on fire!', 'From downtown... the face!'],
  10: ['BOOMSHAKALAKA! This combo is getting dirty!', 'Somebody stop this madness!'],
  15: ['ON FIRE! Absolutely unstoppable!', 'The crowd has never seen anything like this!'],
};

/** Returns an announcer line to call out the moment a combo streak crosses 5/10/15 hits, or null if no threshold was just crossed. */
export function comboThresholdLine(previousStreak: number, newStreak: number): string | null {
  for (const threshold of [15, 10, 5]) {
    if (newStreak >= threshold && previousStreak < threshold) {
      const lines = COMBO_ANNOUNCE_LINES[threshold];
      return lines[Math.floor(Math.random() * lines.length)];
    }
  }
  return null;
}

export const COMBO_BREAK_LINES = ['Combo broken! So close!', 'And it\'s over — so close to legendary!'];

// --- Juggle system ---------------------------------------------------------
// A launcher (canJuggle) attack starts a juggle; only canJuggle attacks can
// continue hitting an already-airborne opponent (the project's 3-attack
// roster doesn't yet distinguish "juggleStart" from "juggleContinue" moves —
// both heavy_kick and launcher have canJuggle:true, so both can start *and*
// continue a juggle for now; a true launcher-only-starts/heavy-only-
// continues split is a follow-up once more attacks exist).
export const MAX_JUGGLE_HITS = 8;
export const JUGGLE_NO_HIT_TIMEOUT = 0.7; // seconds without a follow-up hit before the juggle ends
export const JUGGLE_LANDING_RECOVERY = 0.3; // seconds of forced recovery once a juggled opponent lands

/** Extra downward-gravity multiplier applied to a juggled opponent as the juggle goes on, so long juggles don't hang in the air forever. */
export function juggleGravityMultiplier(juggleHitCount: number): number {
  if (juggleHitCount >= 7) return 1.8;
  if (juggleHitCount >= 5) return 1.5;
  if (juggleHitCount >= 3) return 1.25;
  return 1;
}
