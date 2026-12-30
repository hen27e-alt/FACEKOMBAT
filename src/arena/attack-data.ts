import { Vector3 } from '@babylonjs/core';

/** AABB hitbox / hurtbox relative to character center */
export interface Box {
  /** Offset from character origin (local space, before Y rotation) */
  offset: Vector3;
  /** Full size of the box (width, height, depth) */
  size: Vector3;
}

/** Frame data for a single attack */
export interface AttackData {
  id: string;
  name: string;
  /** Seconds before hitbox becomes active */
  startup: number;
  /** Seconds the hitbox is active */
  active: number;
  /** Seconds of recovery after active frames end */
  recovery: number;
  /** Damage dealt on hit */
  damage: number;
  /** Base knockback impulse strength */
  knockback: number;
  /** Vertical component of knockback (for launches) */
  knockbackY: number;
  /** Hitstun duration in seconds */
  hitstun: number;
  /** Blockstun duration in seconds */
  blockstun: number;
  /** Hitbox used during active frames */
  hitbox: Box;
  /** Whether this attack can juggle (continue combo in air) */
  canJuggle: boolean;
  /** Priority (higher beats lower on simultaneous hits) */
  priority: number;
}

/** Default hurtbox for a standing character */
export const DEFAULT_HURTBOX: Box = {
  offset: new Vector3(0, 0.9, 0),
  size: new Vector3(0.7, 1.8, 0.5),
};

/** Example light punch */
export const LIGHT_PUNCH: AttackData = {
  id: 'light_punch',
  name: 'Light Punch',
  startup: 0.10,
  active: 0.08,
  recovery: 0.18,
  damage: 8,
  knockback: 2.2,
  knockbackY: 0.3,
  hitstun: 0.28,
  blockstun: 0.16,
  canJuggle: false,
  priority: 1,
  hitbox: {
    offset: new Vector3(0, 1.1, 0.55),
    size: new Vector3(0.45, 0.35, 0.55),
  },
};

/** Example heavy kick (stronger launch potential) */
export const HEAVY_KICK: AttackData = {
  id: 'heavy_kick',
  name: 'Heavy Kick',
  startup: 0.26,
  active: 0.10,
  recovery: 0.36,
  damage: 18,
  knockback: 5.8,
  knockbackY: 3.2,
  hitstun: 0.45,
  blockstun: 0.28,
  canJuggle: true,
  priority: 3,
  hitbox: {
    offset: new Vector3(0, 0.7, 0.85),
    size: new Vector3(0.5, 0.4, 0.7),
  },
};

/** Medium attack — the "balanced" weight class between light and heavy: a
 * bit slower and harder-hitting than the light punch, but faster and
 * cheaper on stamina than the heavy kick. Fills the light->medium->heavy->
 * launcher cancel chain (see combat.ts's CANCEL_CHAIN). */
export const MEDIUM_PUNCH: AttackData = {
  id: 'medium_punch',
  name: 'Medium Punch',
  startup: 0.18,
  active: 0.09,
  recovery: 0.26,
  damage: 12,
  knockback: 3.6,
  knockbackY: 1.0,
  hitstun: 0.36,
  blockstun: 0.22,
  canJuggle: false,
  priority: 2,
  hitbox: {
    offset: new Vector3(0, 1.05, 0.6),
    size: new Vector3(0.48, 0.38, 0.6),
  },
};

/** Example special / launcher */
export const LAUNCHER: AttackData = {
  id: 'launcher',
  name: 'Launcher',
  startup: 0.32,
  active: 0.12,
  recovery: 0.42,
  damage: 14,
  knockback: 3.5,
  knockbackY: 6.5,
  hitstun: 0.55,
  blockstun: 0.32,
  canJuggle: true,
  priority: 2,
  hitbox: {
    offset: new Vector3(0, 1.0, 0.65),
    size: new Vector3(0.6, 0.9, 0.6),
  },
};

/** A slow, telegraphed, hard-hitting finisher — the highest single-hit
 * damage in the roster. Deliberately NOT a launcher (canJuggle: false):
 * the launcher already owns "starts a juggle", so Special stays a
 * separate, heavy-class power move rather than overlapping it. High
 * priority so it beats most things it trades with. */
export const SPECIAL_ATTACK: AttackData = {
  id: 'special_attack',
  name: 'Special Attack',
  startup: 0.40,
  active: 0.14,
  recovery: 0.46,
  damage: 24,
  knockback: 6.5,
  knockbackY: 1.2,
  hitstun: 0.6,
  blockstun: 0.34,
  canJuggle: false,
  priority: 4,
  hitbox: {
    offset: new Vector3(0, 1.0, 0.7),
    size: new Vector3(0.65, 0.95, 0.65),
  },
};

export const ATTACKS: Record<string, AttackData> = {
  light_punch: LIGHT_PUNCH,
  medium_punch: MEDIUM_PUNCH,
  heavy_kick: HEAVY_KICK,
  launcher: LAUNCHER,
  special_attack: SPECIAL_ATTACK,
};
