// Style Points: an over-the-top score computed at the end of every match
// from what actually happened in it (combos, parries, attack variety, and
// whether the round ended on a finisher-sized hit), plus a silly rank name
// for the result screen. The combat controller (arena/combat.ts) tracks a
// MatchStyleStats object live and hands it to finishRound(); this module
// turns that into a score + rank, nothing more.
export interface MatchStyleStats {
  hits: number;
  maxComboHits: number;
  perfectParries: number;
  attacksUsed: Set<string>;
  finisherDamage: number;
  won: boolean;
}

export function freshStyleStats(): MatchStyleStats {
  return { hits: 0, maxComboHits: 0, perfectParries: 0, attacksUsed: new Set(), finisherDamage: 0, won: false };
}

export function computeStyleScore(stats: MatchStyleStats): number {
  let score = 0;
  score += stats.hits * 40;
  score += Math.max(0, stats.maxComboHits - 1) * 120; // combos (2+ hit strings) are the big multiplier
  score += stats.perfectParries * 220;
  score += (stats.attacksUsed.size - 1) * 90; // variety bonus: using more than one attack type
  if (stats.finisherDamage >= 15) score += 150; // ending the round on a big hit
  if (stats.won) score += 200;
  return Math.max(0, Math.round(score));
}

interface RankTier { min: number; name: string; }

// Ordered low → high; first match (scanning from the top) wins.
const RANK_TIERS: RankTier[] = [
  { min: 1400, name: 'He\'s Heating Up!' },
  { min: 1000, name: 'Waiting Room Warlord' },
  { min: 750, name: 'Parking Lot Prophet' },
  { min: 500, name: 'ER Frequent Flyer' },
  { min: 300, name: 'Condiment Criminal' },
  { min: 150, name: 'Reception Desk Menace' },
  { min: 0, name: 'Is He Serious?!' },
];

export function styleRank(score: number): string {
  return (RANK_TIERS.find(tier => score >= tier.min) ?? RANK_TIERS[RANK_TIERS.length - 1]).name;
}

const STYLE_ANNOUNCER_LINES: Array<{ min: number; line: string }> = [
  { min: 1400, line: 'BOOMSHAKALAKA! An absolute legend walks among us!' },
  { min: 750, line: 'From downtown... the face! What a performance!' },
  { min: 300, line: 'He\'s on fire! The crowd cannot believe it!' },
  { min: 0, line: 'And the crowd goes mild...' },
];

export function styleAnnouncerLine(score: number): string {
  return (STYLE_ANNOUNCER_LINES.find(tier => score >= tier.min) ?? STYLE_ANNOUNCER_LINES[STYLE_ANNOUNCER_LINES.length - 1]).line;
}
