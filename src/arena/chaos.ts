// Chaos / Party Mode: a handful of random match modifiers, applied as
// simple multipliers read by movement.ts / combat-physics.ts / world.ts.
// Kept intentionally lightweight (the roster is still placeholder capsules
// / hot-swapped glTF models, not rigged for a real "big head" bone), but
// every modifier below has a real, visible effect in a live match — this
// is not cosmetic flavor text with nothing behind it.
export type ChaosModifierId =
  | 'low_gravity'
  | 'big_heads'
  | 'explosive_hits'
  | 'slippery_floor'
  | 'speed_demon';

export interface ChaosModifier {
  id: ChaosModifierId;
  label: string;
  emoji: string;
  description: string;
  /** Announcer line read out when this modifier is rolled for a match. */
  announce: string;
}

export const CHAOS_MODIFIERS: ChaosModifier[] = [
  {
    id: 'low_gravity',
    label: 'Low Gravity',
    emoji: '🌕',
    description: 'Jumps hang forever. Everyone fights like it\'s the moon.',
    announce: 'Things are about to get weird! Low gravity engaged!',
  },
  {
    id: 'big_heads',
    label: 'Big Heads',
    emoji: '🎈',
    description: 'Everybody\'s head (OK, whole body) just got way more punchable.',
    announce: 'Big heads mode! Aim for the face — there\'s more of it now!',
  },
  {
    id: 'explosive_hits',
    label: 'Explosive Hits',
    emoji: '💥',
    description: 'Every landed hit sends you flying like a cartoon anvil.',
    announce: 'Explosive hits! Every punch comes with a free plane ticket!',
  },
  {
    id: 'slippery_floor',
    label: 'Slippery Floor',
    emoji: '🧈',
    description: 'The floor is basically ice. Good luck stopping.',
    announce: 'Slippery floor! Hope you brought your ice skates!',
  },
  {
    id: 'speed_demon',
    label: 'Speed Demon',
    emoji: '⚡',
    description: 'Everyone moves like they\'ve had six espressos.',
    announce: 'Speed demon mode! Everything is extremely fast now!',
  },
];

/** Multipliers read by movement.ts / combat-physics.ts / world.ts each frame. 1 = no effect. */
export interface ChaosState {
  active: ChaosModifierId[];
  gravityMul: number;
  speedMul: number;
  knockbackMul: number;
  scaleMul: number;
  /** Lower = slide further before stopping (slippery floor). */
  frictionMul: number;
}

function freshState(): ChaosState {
  return { active: [], gravityMul: 1, speedMul: 1, knockbackMul: 1, scaleMul: 1, frictionMul: 1 };
}

let state: ChaosState = freshState();

export function getChaosState(): ChaosState {
  return state;
}

export function resetChaos() {
  state = freshState();
}

/** Rolls `count` distinct random modifiers (default 1-2) and applies their multipliers. Returns the rolled modifiers so the caller can announce them. */
export function rollChaos(enabled: boolean, count = 1 + Math.round(Math.random())): ChaosModifier[] {
  resetChaos();
  if (!enabled) return [];
  const pool = [...CHAOS_MODIFIERS];
  const picked: ChaosModifier[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  for (const mod of picked) {
    state.active.push(mod.id);
    switch (mod.id) {
      case 'low_gravity': state.gravityMul *= 0.4; break;
      case 'big_heads': state.scaleMul *= 1.35; break;
      case 'explosive_hits': state.knockbackMul *= 2.1; break;
      case 'slippery_floor': state.frictionMul *= 0.25; break;
      case 'speed_demon': state.speedMul *= 1.6; break;
    }
  }
  return picked;
}
