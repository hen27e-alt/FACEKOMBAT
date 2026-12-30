/**
 * Frame-accurate hitbox/hurtbox collision system - core types.
 *
 * This module is intentionally standalone: it has no dependency on
 * Babylon.js, the DOM, or the existing `src/arena/combat.ts` / `combat2d.ts`
 * controllers that drive FACE KOMBAT's live 3D and 2D modes today. Those are
 * stable, CI-verified, and still in production; this is a new, more
 * sophisticated system built to spec, ready to be adopted later without
 * risking what already works. See `demo.ts` in this folder for a runnable
 * simulation, and `README.md` for how it differs from (and could eventually
 * replace) the current sphere-overlap combat logic.
 *
 * All distances are in abstract "units" and all time is in discrete frames
 * (not seconds) - the standard way fighting games define frame data, so
 * design docs/spreadsheets read directly as code.
 */

export interface Vec2 {
  x: number;
  y: number;
}

/** A shape's `offset` is relative to the owning character's position, in
 * "facing right" space - every collision check mirrors it automatically
 * when the character faces left (see `collision.ts`). */
export type Shape =
  | { kind: 'aabb'; offset: Vec2; halfWidth: number; halfHeight: number }
  | { kind: 'circle'; offset: Vec2; radius: number };

export type Facing = 1 | -1;

/** An attack area. A single attack can own several (e.g. a kick's shin AND
 * foot as separate hitboxes with different damage/priority). */
export interface HitboxDef {
  id: string;
  shape: Shape;
  damage: number;
  /** Higher priority wins a frame where both characters' hitboxes land on
   * each other simultaneously (a "trade"/"clash") - the loser's hit is
   * voided and only the winner's hit reaction is applied. Equal priority on
   * both sides = both hits land (a double KO is possible, same as in most
   * real fighting games). */
  priority: number;
  hitstunFrames: number;
  blockstunFrames: number;
  /** Knockback in "facing right" space; mirrored by the attacker's facing
   * when applied. Positive y = upward (launches the defender airborne). */
  knockback: Vec2;
  /** Damage still dealt even when the hit is blocked (0 = no chip damage). */
  chipDamage?: number;
  /** Sends the defender airborne regardless of knockback.y sign, and starts/
   * continues their juggle state. */
  launches?: boolean;
  /** Ignores partial invincibility (armor) - the hit still connects and the
   * armor's hit-absorption counter is not consumed. */
  armorBreak?: boolean;
}

/** A vulnerable area. A character's hurtboxes can change per frame (e.g.
 * crouching during an attack's startup), which is why they live in
 * `FrameBoxState` rather than being fixed per-character. */
export interface HurtboxDef {
  id: string;
  shape: Shape;
  /** Fully ignores every hitbox this frame (classic "invincible startup" on
   * a reversal special, or a backdash's invincibility window). */
  invincible?: boolean;
  /** Partial invincibility ("armor"): absorbs up to `hitsAbsorbed` hits -
   * each absorbed hit still deals its damage, but no hitstun/knockback/
   * blockstun is applied and the hit does not interrupt the current move.
   * Decrements by 1 per absorbed hit; at 0 remaining, hits apply normally. */
  armor?: { hitsAbsorbed: number };
}

/** Characters cannot overlap - resolved every frame regardless of hit
 * state, independent of hitboxes/hurtboxes. */
export interface PushboxDef {
  shape: Extract<Shape, { kind: 'aabb' }>;
}

/** A command-grab area, checked separately from normal hitboxes: it only
 * connects against a defender who is throwable (grounded, not already in
 * hitstun/blockstun, not itself mid-throw) and grants a tech window where
 * the defender can escape it with a matching input. */
export interface ThrowboxDef {
  id: string;
  shape: Shape;
  damage: number;
  hitstunFrames: number;
  knockback: Vec2;
  /** Frames during which the defender can input a throw-tech to escape for
   * free (no damage, no knockback, both characters reset to neutral). */
  techWindowFrames: number;
}

/** What's live on a given frame of an attack, relative to the attack's own
 * frame 0. Any frame not present in `FrameData.frames` reuses the most
 * recent earlier frame's state (a sparse timeline - you only need to author
 * the frames where something actually changes). */
export interface FrameBoxState {
  /** Present and non-empty only during "active" frames; omit/empty during
   * startup and recovery. */
  hitboxes?: HitboxDef[];
  /** Overrides the character's standing hurtboxes for this frame only (e.g.
   * a low-profile dodge during startup). Omit to keep using the previous
   * frame's hurtboxes (or the character's base standing hurtboxes at
   * frame 0 if none has been set yet). */
  hurtboxes?: HurtboxDef[];
  /** Overrides the character's standing pushbox for this frame (e.g.
   * shrinking it while crouching). Omit to keep the previous/base pushbox. */
  pushbox?: PushboxDef;
  throwbox?: ThrowboxDef;
}

export interface FrameData {
  /** Frames with no hitbox, before `active` begins - purely informational
   * here (the engine derives "is any hitbox live" straight from `frames`),
   * but kept explicit because frame-data sheets and UI always want these
   * three numbers spelled out. */
  startupFrames: number;
  activeFrames: number;
  recoveryFrames: number;
  frames: Record<number, FrameBoxState>;
}

export interface AttackDefinition {
  name: string;
  frameData: FrameData;
  /** Minimum "move cost" in meter/stamina if your game has one - optional,
   * the engine itself never reads this field, it's just a convenient place
   * for game-specific attack metadata to live. */
  meta?: Record<string, unknown>;
}

export const GRAVITY = 0.6; // units/frame^2, tuned to taste per project

export interface CharacterState {
  id: string;
  position: Vec2;
  velocity: Vec2;
  facing: Facing;
  grounded: boolean;
  health: number;
  /** Standing hurtboxes, used whenever the current frame doesn't override
   * them (see `FrameBoxState.hurtboxes`). */
  baseHurtboxes: HurtboxDef[];
  basePushbox: PushboxDef;
  isBlocking: boolean;
  hitstunRemaining: number;
  blockstunRemaining: number;
  /** Juggle state: how many times this character has been launched/hit
   * while airborne in the current combo, used to scale damage/knockback
   * down (standard fighting-game juggle decay) if the game wants that. */
  juggleCount: number;
  comboHitCount: number;
  currentAttack: {
    def: AttackDefinition;
    frame: number; // 0-indexed frame within the attack
    /** Hitbox ids that have already connected during this attack's current
     * activation, so a multi-active-frame hitbox doesn't hit the same
     * opponent twice per button press. */
    hitboxIdsConnected: Set<string>;
  } | null;
}

export function createCharacterState(
  id: string,
  position: Vec2,
  baseHurtboxes: HurtboxDef[],
  basePushbox: PushboxDef,
  health = 100,
): CharacterState {
  return {
    id,
    position: { ...position },
    velocity: { x: 0, y: 0 },
    facing: 1,
    grounded: true,
    health,
    baseHurtboxes,
    basePushbox,
    isBlocking: false,
    hitstunRemaining: 0,
    blockstunRemaining: 0,
    juggleCount: 0,
    comboHitCount: 0,
    currentAttack: null,
  };
}
