/**
 * Per-frame advance: attack state machine, collision detection (hit/block/
 * armor/invincibility/priority trades), hit-reaction application, gravity,
 * and pushbox separation. This is the engine; `attacks.ts` supplies the
 * data, `debugDraw.ts` the visualization, `demo.ts` a runnable example.
 */
import { resolvePushboxes, shapesOverlap } from './collision';
import {
  GRAVITY,
  type AttackDefinition,
  type CharacterState,
  type FrameBoxState,
  type HitboxDef,
  type HurtboxDef,
} from './types';

/** Looks up the sparse per-frame timeline: a frame with no entry reuses the
 * most recent earlier frame that does, down to frame 0 (the author only
 * needs to write the frames where something actually changes). */
function resolveFrameState(def: AttackDefinition, frame: number): FrameBoxState {
  for (let f = frame; f >= 0; f -= 1) {
    const state = def.frameData.frames[f];
    if (state) return state;
  }
  return {};
}

/** Exported for `debugDraw.ts` (visualizing live boxes) in addition to
 * internal use below. */
export function activeHitboxes(state: CharacterState): HitboxDef[] {
  if (!state.currentAttack) return [];
  const frameState = resolveFrameState(state.currentAttack.def, state.currentAttack.frame);
  return frameState.hitboxes ?? [];
}

export function currentHurtboxes(state: CharacterState): HurtboxDef[] {
  if (state.currentAttack) {
    const frameState = resolveFrameState(state.currentAttack.def, state.currentAttack.frame);
    if (frameState.hurtboxes) return frameState.hurtboxes;
  }
  return state.baseHurtboxes;
}

export interface HitEvent {
  attacker: CharacterState;
  defender: CharacterState;
  hitbox: HitboxDef;
  blocked: boolean;
  armorAbsorbed: boolean;
}

/** Finds every hitbox-vs-hurtbox overlap this frame for `attacker` hitting
 * `defender`, skipping hitboxes already credited this activation and any
 * hurtbox the defender currently has fully invincible. Armor is resolved
 * here too (consumes a charge, marks the event as absorbed) so the caller
 * never applies hitstun/knockback for an absorbed hit. */
function findHits(attacker: CharacterState, defender: CharacterState): HitEvent[] {
  const events: HitEvent[] = [];
  for (const hitbox of activeHitboxes(attacker)) {
    if (attacker.currentAttack?.hitboxIdsConnected.has(hitbox.id)) continue;
    for (const hurtbox of currentHurtboxes(defender)) {
      if (hurtbox.invincible) continue;
      if (!shapesOverlap(attacker, hitbox.shape, defender, hurtbox.shape)) continue;

      const armor = hurtbox.armor;
      const armorAbsorbed = !!armor && armor.hitsAbsorbed > 0 && !hitbox.armorBreak;
      if (armorAbsorbed && armor) armor.hitsAbsorbed -= 1;

      // Facing check: a block only counts if the defender is actually
      // facing the attacker (holding back relative to the attack's origin).
      const defenderFacesAttacker =
        (attacker.position.x < defender.position.x && defender.facing === -1)
        || (attacker.position.x > defender.position.x && defender.facing === 1)
        || attacker.position.x === defender.position.x;
      const blocked = !armorAbsorbed && defender.isBlocking && defenderFacesAttacker;

      events.push({ attacker, defender, hitbox, blocked, armorAbsorbed });
      attacker.currentAttack?.hitboxIdsConnected.add(hitbox.id);
      break; // one connecting hurtbox per hitbox per frame is enough to register the hit
    }
  }
  return events;
}

const LAUNCH_MIN_VELOCITY = 6;

/** Applies a single connecting hit's reaction to the defender. Trades
 * (both characters landing a hit on each other the same frame) are resolved
 * by the caller via priority before this is called - by the time we get
 * here, this hit is confirmed to land. */
function applyHit(event: HitEvent): void {
  const { attacker, defender, hitbox, blocked, armorAbsorbed } = event;
  const dir = attacker.facing;

  if (armorAbsorbed) {
    // Armor eats the stun/knockback entirely but the damage still lands -
    // the classic "super armor" trade-off.
    defender.health -= hitbox.damage;
    return;
  }

  if (blocked) {
    defender.blockstunRemaining = hitbox.blockstunFrames;
    defender.velocity.x += hitbox.knockback.x * dir * 0.35; // lighter pushback on block
    defender.health -= hitbox.chipDamage ?? 0;
    defender.comboHitCount = 0;
    return;
  }

  defender.hitstunRemaining = hitbox.hitstunFrames;
  defender.health -= hitbox.damage;
  defender.comboHitCount += 1;
  defender.velocity.x += hitbox.knockback.x * dir;

  if (hitbox.launches) {
    defender.velocity.y = Math.max(Math.abs(hitbox.knockback.y), LAUNCH_MIN_VELOCITY);
    defender.grounded = false;
    defender.juggleCount += 1;
  } else {
    defender.velocity.y += hitbox.knockback.y;
  }
}

/** Resolves same-frame mutual hits (a "trade" / "clash"): if both
 * characters' hitboxes connected on each other this frame, only the
 * higher-priority hitbox's hit is applied; equal priority lets both
 * through (a double-KO is possible, matching real fighting-game trades). */
function resolveTrades(aHits: HitEvent[], bHits: HitEvent[]): [HitEvent[], HitEvent[]] {
  if (aHits.length === 0 || bHits.length === 0) return [aHits, bHits];
  const aMax = Math.max(...aHits.map((h) => h.hitbox.priority));
  const bMax = Math.max(...bHits.map((h) => h.hitbox.priority));
  if (aMax > bMax) return [aHits, []];
  if (bMax > aMax) return [[], bHits];
  return [aHits, bHits]; // equal priority: both connect
}

const GROUND_Y = 0;

function applyGravity(state: CharacterState): void {
  if (state.grounded) return;
  state.velocity.y -= GRAVITY;
  state.position.y += state.velocity.y;
  if (state.position.y <= GROUND_Y) {
    state.position.y = GROUND_Y;
    state.velocity.y = 0;
    state.grounded = true;
    state.juggleCount = 0;
    state.comboHitCount = 0;
  }
}

function advanceAttackState(state: CharacterState): void {
  if (!state.currentAttack) return;
  const { def } = state.currentAttack;
  const totalFrames = def.frameData.startupFrames + def.frameData.activeFrames + def.frameData.recoveryFrames;
  state.currentAttack.frame += 1;
  if (state.currentAttack.frame >= totalFrames) state.currentAttack = null;
}

/** Starts a new attack for `state`, replacing whatever it was doing
 * (callers are expected to gate this on the character being able to act -
 * not in hitstun/blockstun and not mid-recovery of another move, per
 * whatever the game's own input-buffering rules are). */
export function startAttack(state: CharacterState, def: AttackDefinition): void {
  state.currentAttack = { def, frame: 0, hitboxIdsConnected: new Set() };
}

export interface FrameResult {
  hits: HitEvent[];
}

/** Advances both characters by exactly one frame: attack-state timelines,
 * collision detection with trade resolution, hit-reaction application,
 * gravity, stun countdowns, and pushbox separation - in that order, which
 * is the order real fighting-game engines use (detect hits against this
 * frame's boxes before anyone's state machine advances past it). */
export function stepFrame(a: CharacterState, b: CharacterState): FrameResult {
  // 1. Collision detection happens against the CURRENT frame's boxes, before
  //    anything else mutates state this tick.
  let aHits = (a.hitstunRemaining <= 0 && a.blockstunRemaining <= 0) ? findHits(a, b) : [];
  let bHits = (b.hitstunRemaining <= 0 && b.blockstunRemaining <= 0) ? findHits(b, a) : [];
  [aHits, bHits] = resolveTrades(aHits, bHits);
  aHits.forEach(applyHit);
  bHits.forEach(applyHit);

  // 2. Stun countdowns and attack-timeline advancement.
  for (const state of [a, b]) {
    if (state.hitstunRemaining > 0) state.hitstunRemaining -= 1;
    if (state.blockstunRemaining > 0) state.blockstunRemaining -= 1;
    // A character cannot continue an attack's timeline while in hit/blockstun
    // (they got interrupted) - most fighting games cancel the move outright.
    if (state.hitstunRemaining > 0 || state.blockstunRemaining > 0) {
      state.currentAttack = null;
    } else {
      advanceAttackState(state);
    }
  }

  // 3. Physics: gravity, then horizontal drift from knockback decaying
  //    toward zero (simple linear friction - tune per project).
  for (const state of [a, b]) {
    applyGravity(state);
    state.position.x += state.velocity.x;
    state.velocity.x *= 0.82;
  }

  // 4. Pushboxes always resolved last so neither a hit nor gravity can leave
  //    characters overlapping.
  resolvePushboxes(a, b);

  return { hits: [...aHits, ...bHits] };
}
