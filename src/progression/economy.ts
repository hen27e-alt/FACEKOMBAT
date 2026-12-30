import type { FighterProgress } from './types';

export const MAX_UPGRADE_LEVEL = 5;

export const UPGRADE_STATS = ['power', 'vitality', 'guard'] as const;
export type UpgradeStat = (typeof UPGRADE_STATS)[number];

export const UPGRADE_LABELS: Record<UpgradeStat, string> = {
  power: 'Power (damage)',
  vitality: 'Vitality (health)',
  guard: 'Guard (defense)',
};

// Cost (in local currency) to go from `currentLevel` to `currentLevel + 1`.
export function upgradeCost(currentLevel: number): number {
  return 40 + currentLevel * 35;
}

export interface MatchStatMultipliers {
  damageMultiplier: number;
  incomingDamageMultiplier: number;
  healthBonus: number;
}

/** Turns purchased upgrade levels into the actual gameplay multipliers. */
export function computeStatMultipliers(progress: FighterProgress): MatchStatMultipliers {
  return {
    damageMultiplier: 1 + progress.power * 0.08,
    incomingDamageMultiplier: Math.max(0.55, 1 - progress.guard * 0.07),
    healthBonus: progress.vitality * 15,
  };
}

export const MATCH_REWARD = { win: 35, lose: 15 };

export function matchCurrencyReward(won: boolean): number {
  return won ? MATCH_REWARD.win : MATCH_REWARD.lose;
}
