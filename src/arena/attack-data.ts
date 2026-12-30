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

export const ATTACKS: Record<string, AttackData> = {
  light_punch: LIGHT_PUNCH,
  heavy_kick: HEAVY_KICK,
  launcher: LAUNCHER,
};
