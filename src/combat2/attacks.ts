/**
 * Example attack definitions: Light Punch, Heavy Kick, and a special move
 * ("Face Breaker") with a launcher + juggle follow-up. All distances/frames
 * are illustrative starting points, not tuned values - adjust per
 * character/game feel.
 *
 * A note on reading these: `offset` is authored as if the character always
 * faces right (+x is "forward"); `collision.ts` mirrors it automatically
 * when `facing === -1`.
 */
import type { AttackDefinition, HurtboxDef, PushboxDef } from './types';

/** A character's standing hurtboxes and pushbox - reused by every example
 * below so the demo has two fighters with matching proportions. */
export function standingHurtboxes(): HurtboxDef[] {
  return [
    { id: 'torso', shape: { kind: 'aabb', offset: { x: 0, y: 0.9 }, halfWidth: 0.35, halfHeight: 0.55 } },
    { id: 'head', shape: { kind: 'circle', offset: { x: 0, y: 1.65 }, radius: 0.22 } },
    { id: 'legs', shape: { kind: 'aabb', offset: { x: 0, y: 0.25 }, halfWidth: 0.3, halfHeight: 0.3 } },
  ];
}

export function standingPushbox(): PushboxDef {
  return { shape: { kind: 'aabb', offset: { x: 0, y: 0.8 }, halfWidth: 0.4, halfHeight: 0.8 } };
}

/**
 * Light Punch - fast jab. 3f startup, 2f active, 6f recovery (11f total).
 * Low damage, minimal knockback, no launch. The bread-and-butter poke.
 */
export const LIGHT_PUNCH: AttackDefinition = {
  name: 'Light Punch',
  frameData: {
    startupFrames: 3,
    activeFrames: 2,
    recoveryFrames: 6,
    frames: {
      // Frames 0-2: startup, no hitbox (inherits empty hitboxes from the
      // implicit frame-0 default below).
      0: {},
      // Frames 3-4: active - a single fist hitbox reaching forward.
      3: {
        hitboxes: [{
          id: 'lp-fist',
          shape: { kind: 'circle', offset: { x: 0.55, y: 1.0 }, radius: 0.16 },
          damage: 4,
          priority: 1,
          hitstunFrames: 10,
          blockstunFrames: 6,
          knockback: { x: 1.2, y: 0 },
          chipDamage: 0,
        }],
      },
      // Frame 5: recovery begins, hitbox gone.
      5: { hitboxes: [] },
    },
  },
};

/**
 * Heavy Kick - slower, harder-hitting, two hitboxes (shin + foot) active
 * across different frames of the swing. 8f startup, 4f active (2+2 split
 * across two differently-placed hitboxes), 14f recovery (26f total).
 */
export const HEAVY_KICK: AttackDefinition = {
  name: 'Heavy Kick',
  frameData: {
    startupFrames: 8,
    activeFrames: 4,
    recoveryFrames: 14,
    frames: {
      0: {},
      // Frames 8-9: shin sweeps through first - lower hitbox.
      8: {
        hitboxes: [{
          id: 'hk-shin',
          shape: { kind: 'aabb', offset: { x: 0.6, y: 0.5 }, halfWidth: 0.22, halfHeight: 0.14 },
          damage: 6,
          priority: 2,
          hitstunFrames: 16,
          blockstunFrames: 10,
          knockback: { x: 2.0, y: 0 },
          chipDamage: 1,
        }],
      },
      // Frames 10-11: the foot connects higher and harder as the kick
      // extends fully - a separate, stronger hitbox.
      10: {
        hitboxes: [{
          id: 'hk-foot',
          shape: { kind: 'aabb', offset: { x: 0.85, y: 0.95 }, halfWidth: 0.2, halfHeight: 0.2 },
          damage: 9,
          priority: 3,
          hitstunFrames: 20,
          blockstunFrames: 12,
          knockback: { x: 3.2, y: 0.5 },
          chipDamage: 1,
        }],
      },
      12: { hitboxes: [] },
    },
  },
};

/**
 * "Face Breaker" - special move, slow but rewarding: an uppercut that
 * launches the opponent airborne for a juggle follow-up. 12f startup
 * (telegraphed on purpose - it's a commitment), 3f active, 20f recovery.
 * Has partial self-armor on frames 6-11 of startup (a classic "it beats
 * pokes thrown at your startup" special-move property) and the hitbox
 * itself ignores the opponent's armor (`armorBreak`), since it's meant to
 * be the move that closes out a round even through a chip-damage trade.
 */
export const FACE_BREAKER: AttackDefinition = {
  name: 'Face Breaker',
  frameData: {
    startupFrames: 12,
    activeFrames: 3,
    recoveryFrames: 20,
    frames: {
      0: {},
      // Frames 6-11: partial armor during the back half of startup - this
      // move can "eat" one light poke on the way out, matching a typical
      // reversal-adjacent special move's risk/reward.
      6: {
        hurtboxes: [
          ...standingHurtboxes().map((h) => (
            h.id === 'torso' ? { ...h, armor: { hitsAbsorbed: 1 } } : h
          )),
        ],
      },
      12: { hurtboxes: standingHurtboxes() }, // armor window closes before the hitbox comes out
      13: {
        hitboxes: [{
          id: 'fb-uppercut',
          shape: { kind: 'aabb', offset: { x: 0.5, y: 1.1 }, halfWidth: 0.3, halfHeight: 0.5 },
          damage: 14,
          priority: 5,
          hitstunFrames: 30,
          blockstunFrames: 18,
          knockback: { x: 1.0, y: 7.5 },
          chipDamage: 2,
          launches: true,
          armorBreak: true,
        }],
      },
      16: { hitboxes: [] },
    },
  },
};

export const EXAMPLE_ATTACKS = { LIGHT_PUNCH, HEAVY_KICK, FACE_BREAKER };
