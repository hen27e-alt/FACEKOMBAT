import { Color3, Vector3 } from '@babylonjs/core';
import type { HudElements } from '../arena/hud';
import { setCombatStatus, updateHealth } from '../arena/hud';
import type { CombatVFX } from '../arena/combat-vfx';
import { createNoopCombatVFX } from '../arena/combat-vfx';
import type { Fighter2D } from './scene2d';
import { FACING_ROTATION_Y } from './scene2d';
import {
  ATTACK_COOLDOWN_2D, ATTACK_DAMAGE_2D, CRIT_CHANCE_2D, CRIT_DAMAGE_MULTIPLIER_2D,
  GRAVITY_2D, GROUND_Y_2D, HITBOX_OFFSET_2D, HITBOX_RADIUS_2D, HURTBOX_RADIUS_2D,
  JUMP_SPEED_2D, KNOCKBACK_2D, KNOCKBACK_DECAY_2D,
  STAGE_HALF_WIDTH, STUN_ON_BLOCKED_HIT_2D, STUN_ON_HIT_2D,
} from './constants2d';
import { triggerXRayBurst, triggerXRayFlash } from './xray2d';
import {
  PROP_HIT_DAMAGE_2D, PROP_HIT_KNOCKBACK_2D, PROP_HIT_STUN_2D,
  resetProp2D, tryPickUpOrThrow2D, updateProp2D, type Prop2D,
} from './props2d';

// The VFX layer (arena/combat-vfx-live.ts) is DOM/audio-only (it shakes
// #game-screen via a CSS class and plays procedural sound) — it has no
// Babylon-camera dependency at all, so it's equally valid for this
// orthographic 2D stage as it is for 3D's free camera. Position args are
// accepted for API-compatibility with 3D's callsites but unused by that
// implementation; a shared zero vector is fine to pass from here.
const VFX_POSITION = Vector3.Zero();

export interface PlayerStatMultipliers {
  damageMultiplier: number;
  incomingDamageMultiplier: number;
  healthBonus: number;
}

const DEFAULT_PLAYER_STATS: PlayerStatMultipliers = {
  damageMultiplier: 1,
  incomingDamageMultiplier: 1,
  healthBonus: 0,
};

type RivalState = 'approach' | 'telegraph' | 'attack' | 'recover';

function hitLands(attacker: Fighter2D, defender: Fighter2D): boolean {
  const hitboxX = attacker.mesh.position.x + attacker.facing * HITBOX_OFFSET_2D;
  return Math.abs(hitboxX - defender.mesh.position.x) <= HITBOX_RADIUS_2D + HURTBOX_RADIUS_2D;
}

function applyKnockbackAndStun(target: Fighter2D, fromX: number, stun: number) {
  const dir = target.mesh.position.x >= fromX ? 1 : -1;
  target.knockback = dir * KNOCKBACK_2D;
  target.stun = stun;
}

/** Keeps the real model visually turned toward whichever fighter it's
 * facing, same intent as the plain-capsule version had no need for (a
 * capsule has no front/back to turn). */
function syncFacingRotation(fighter: Fighter2D) {
  fighter.mesh.rotation.y = FACING_ROTATION_Y[fighter.facing];
}

/**
 * Drives one round of 2D Classic 1v1: the player controls their fighter
 * (attack/block/jump), the rival is fully AI-controlled (same
 * approach/telegraph/attack/recover state machine as the 3D training
 * rival).
 *
 * Changed (31.12, per the user's own request): this used to be a 2v2
 * tag-team format (each side had a bench partner, a Tag button to swap it
 * in, and an Assist move) — real-device testing found that confusing ("I
 * control 2, not 1"), and the user asked for a plain classic 1v1 instead.
 * The tag/assist/bench mechanic was removed rather than hidden, to keep
 * this module's behavior matching what it now actually does.
 */
export function createCombat2D(
  player: Fighter2D,
  rival: Fighter2D,
  playerMaxHealth: number,
  rivalMaxHealth: number,
  hud: HudElements,
  signal: AbortSignal,
  playerStats: PlayerStatMultipliers = DEFAULT_PLAYER_STATS,
  // Called once when a round ends; may return a short status suffix (e.g. a
  // currency-earned line) to append to the result text.
  onRoundEnd?: (won: boolean) => string | void,
  vfx: CombatVFX = createNoopCombatVFX(),
  prop?: Prop2D,
) {
  let roundOver = false;
  let blocking = false;
  let rivalState: RivalState = 'approach';
  let rivalStateTimer = 0;
  // Hitstop: a brief total freeze on every real hit (requested amount is
  // read and cleared once per frame by world2d.ts's takeHitstop(), exactly
  // like 3D mode's combat.ts already does) — makes a connecting hit read as
  // a real impact instead of damage just silently ticking down.
  let hitstopRequest = 0;

  const refreshHud = () => {
    updateHealth(hud, Math.max(0, player.health), Math.max(0, rival.health), playerMaxHealth, rivalMaxHealth);
  };

  const finish = (playerWon: boolean) => {
    if (roundOver) return;
    roundOver = true;
    blocking = false;
    hud.blockButton.classList.remove('active');
    hud.attackButton.disabled = true;
    hud.jumpButton.disabled = true;
    hud.blockButton.disabled = true;
    hud.resultOverlay?.classList.remove('hidden');
    if (hud.resultTitle) hud.resultTitle.textContent = playerWon ? 'Victory!' : 'Defeat!';
    const base = playerWon ? 'You win!' : 'The rival wins this round.';
    const extra = onRoundEnd?.(playerWon);
    if (hud.resultText) hud.resultText.textContent = extra ? `${base} ${extra}` : base;
    setCombatStatus(hud, 'Round over');
  };

  hud.attackButton.addEventListener('click', () => {
    if (player.attackCooldown > 0 || player.stun > 0 || blocking || roundOver) return;
    player.attackCooldown = ATTACK_COOLDOWN_2D;
    player.attackAnimation = 0.2;
    player.attackHasHit = false;
    player.handle.playAttack();
  }, { signal });

  const startBlock = () => { if (!roundOver) { blocking = true; hud.blockButton.classList.add('active'); } };
  const endBlock = () => { blocking = false; hud.blockButton.classList.remove('active'); };
  hud.blockButton.addEventListener('pointerdown', startBlock, { signal });
  hud.blockButton.addEventListener('pointerup', endBlock, { signal });
  hud.blockButton.addEventListener('pointercancel', endBlock, { signal });
  hud.blockButton.addEventListener('lostpointercapture', endBlock, { signal });

  hud.jumpButton.addEventListener('click', () => {
    if (!player.grounded || roundOver) return;
    player.grounded = false;
    player.verticalVelocity = JUMP_SPEED_2D;
  }, { signal });

  // Interactive throwable object (per the design brief): one button picks
  // up an idle, in-reach prop, and — pressed again while holding it —
  // throws it at the rival. world2d.ts shows/labels this button for 2D.
  hud.interactButton?.addEventListener('click', () => {
    if (roundOver || !prop) return;
    const result = tryPickUpOrThrow2D(prop, player);
    if (result === 'picked_up') setCombatStatus(hud, 'Picked up!');
    else if (result === 'thrown') setCombatStatus(hud, 'Thrown!');
  }, { signal });

  function updateFighterPhysics(dt: number, fighter: Fighter2D) {
    fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
    fighter.attackAnimation = Math.max(0, fighter.attackAnimation - dt);
    fighter.stun = Math.max(0, fighter.stun - dt);
    fighter.hitFlash = Math.max(0, fighter.hitFlash - dt);
    if (Math.abs(fighter.knockback) > 0.05) {
      fighter.mesh.position.x += fighter.knockback * dt;
      fighter.mesh.position.x = Math.max(-STAGE_HALF_WIDTH, Math.min(STAGE_HALF_WIDTH, fighter.mesh.position.x));
      fighter.knockback *= Math.max(0, 1 - KNOCKBACK_DECAY_2D * dt);
    } else {
      fighter.knockback = 0;
    }
    fighter.material.emissiveColor = fighter.hitFlash > 0 ? new Color3(0.9, 0.8, 0.8) : Color3.Black();
    if (!fighter.grounded) {
      fighter.verticalVelocity -= GRAVITY_2D * dt;
      fighter.mesh.position.y += fighter.verticalVelocity * dt;
      if (fighter.mesh.position.y <= GROUND_Y_2D) {
        fighter.mesh.position.y = GROUND_Y_2D;
        fighter.verticalVelocity = 0;
        fighter.grounded = true;
      }
    }
  }

  function update(dt: number): boolean {
    if (roundOver) return false;

    rivalStateTimer = Math.max(0, rivalStateTimer - dt);

    updateFighterPhysics(dt, player);
    updateFighterPhysics(dt, rival);

    player.facing = rival.mesh.position.x >= player.mesh.position.x ? 1 : -1;
    rival.facing = player.mesh.position.x >= rival.mesh.position.x ? 1 : -1;
    syncFacingRotation(player);
    syncFacingRotation(rival);

    const playerBlocking = blocking && player.stun <= 0 && player.attackAnimation <= 0;

    if (player.attackAnimation > 0 && !player.attackHasHit && rival.health > 0) {
      if (hitLands(player, rival)) {
        const isCrit = Math.random() < CRIT_CHANCE_2D;
        const dmg = Math.round(ATTACK_DAMAGE_2D * playerStats.damageMultiplier * (isCrit ? CRIT_DAMAGE_MULTIPLIER_2D : 1));
        rival.health = Math.max(0, rival.health - dmg);
        player.attackHasHit = true;
        applyKnockbackAndStun(rival, player.mesh.position.x, STUN_ON_HIT_2D);
        rival.hitFlash = 0.16;
        rival.handle.playHit();
        hitstopRequest = Math.max(hitstopRequest, isCrit ? 0.14 : 0.08);
        vfx.playHitSparks(VFX_POSITION, isCrit ? 1.3 : 1);
        vfx.spawnDamageNumber(VFX_POSITION, dmg, isCrit);
        vfx.shakeCamera(isCrit ? 0.75 : 0.32);
        if (isCrit) {
          triggerXRayFlash();
          triggerXRayBurst(rival.mesh.getScene(), rival.mesh.position.clone());
          setCombatStatus(hud, `CRITICAL HIT! ${dmg} dmg`);
        } else {
          setCombatStatus(hud, `Hit! ${dmg} dmg`);
        }
        if (rival.health === 0) finish(true);
      }
    }

    // Rival AI: approach -> telegraph -> attack -> recover, same state
    // machine shape as the 3D training rival.
    if (rival.health > 0 && rival.stun <= 0 && !roundOver) {
      const distance = Math.abs(player.mesh.position.x - rival.mesh.position.x);
      if (rivalState === 'approach') {
        if (distance > 2.2) {
          // Fixed (31.12, real-bug found via automated play-test): this had
          // an extra, inverted sign (`facing * -2.6`) that sent the rival
          // walking AWAY from the player every match — distance only ever
          // grew, so the rival never reached attack range and the fight
          // could never actually progress. `facing` already points toward
          // the player this frame (set just above), so moving along it
          // at a plain positive speed is correct.
          rival.mesh.position.x += rival.facing * 2.6 * dt;
          rival.handle.setMoving(true);
        } else {
          rival.handle.setMoving(false);
          rivalState = 'telegraph';
          rivalStateTimer = 0.55;
          setCombatStatus(hud, 'Rival winding up — block!');
        }
      } else if (rivalState === 'telegraph' && rivalStateTimer <= 0) {
        rivalState = 'attack';
        rivalStateTimer = 0.18;
        if (hitLands(rival, player)) {
          if (playerBlocking) {
            vfx.playBlockFlash(VFX_POSITION);
            setCombatStatus(hud, 'Blocked!');
          } else {
            const isCrit = Math.random() < CRIT_CHANCE_2D;
            const dmg = Math.round(10 * playerStats.incomingDamageMultiplier * (isCrit ? CRIT_DAMAGE_MULTIPLIER_2D : 1));
            player.health = Math.max(0, player.health - dmg);
            applyKnockbackAndStun(player, rival.mesh.position.x, STUN_ON_BLOCKED_HIT_2D);
            player.hitFlash = 0.2;
            player.handle.playHit();
            hitstopRequest = Math.max(hitstopRequest, isCrit ? 0.14 : 0.08);
            vfx.playHitSparks(VFX_POSITION, isCrit ? 1.3 : 1);
            vfx.spawnDamageNumber(VFX_POSITION, dmg, isCrit);
            vfx.shakeCamera(isCrit ? 0.75 : 0.4);
            if (isCrit) {
              triggerXRayFlash();
              triggerXRayBurst(player.mesh.getScene(), player.mesh.position.clone());
              setCombatStatus(hud, `CRITICAL! Took ${dmg} dmg`);
            } else {
              setCombatStatus(hud, `Took ${dmg} dmg`);
            }
            if (player.health === 0) finish(false);
          }
        }
      } else if (rivalState === 'attack' && rivalStateTimer <= 0) {
        rivalState = 'recover';
        rivalStateTimer = 0.4;
      } else if (rivalState === 'recover' && rivalStateTimer <= 0) {
        rivalState = 'approach';
      }
    }

    if (prop) {
      updateProp2D(prop, dt, player, rival, (target, impulseX) => {
        const isCrit = Math.random() < CRIT_CHANCE_2D;
        const dmg = Math.round(PROP_HIT_DAMAGE_2D * (isCrit ? CRIT_DAMAGE_MULTIPLIER_2D : 1));
        target.health = Math.max(0, target.health - dmg);
        target.knockback = impulseX * PROP_HIT_KNOCKBACK_2D;
        target.stun = Math.max(target.stun, PROP_HIT_STUN_2D);
        target.hitFlash = 0.2;
        target.handle.playHit();
        hitstopRequest = Math.max(hitstopRequest, isCrit ? 0.14 : 0.1);
        vfx.playHitSparks(VFX_POSITION, isCrit ? 1.3 : 1.1);
        vfx.spawnDamageNumber(VFX_POSITION, dmg, isCrit);
        vfx.shakeCamera(isCrit ? 0.75 : 0.5);
        if (isCrit) { triggerXRayFlash(); triggerXRayBurst(target.mesh.getScene(), target.mesh.position.clone()); }
        setCombatStatus(hud, target === player ? `Hit by thrown object! ${dmg} dmg` : `Prop hit! ${dmg} dmg`);
        if (target.health === 0) finish(target !== player);
      });
    }

    refreshHud();
    return true;
  }

  function resetFighter(fighter: Fighter2D, x: number, maxHealth: number) {
    fighter.health = maxHealth;
    fighter.facing = x < 0 ? 1 : -1;
    fighter.mesh.position.set(x, GROUND_Y_2D, 0);
    syncFacingRotation(fighter);
    fighter.attackCooldown = 0;
    fighter.attackAnimation = 0;
    fighter.attackHasHit = false;
    fighter.stun = 0;
    fighter.knockback = 0;
    fighter.hitFlash = 0;
    fighter.verticalVelocity = 0;
    fighter.grounded = true;
    fighter.material.emissiveColor = Color3.Black();
    fighter.handle.setMoving(false);
  }

  function takeHitstop(): number {
    const value = hitstopRequest;
    hitstopRequest = 0;
    return value;
  }

  function reset() {
    roundOver = false;
    blocking = false;
    rivalState = 'approach';
    rivalStateTimer = 0;
    hitstopRequest = 0;
    resetFighter(player, -3, playerMaxHealth);
    resetFighter(rival, 3, rivalMaxHealth);
    if (prop) resetProp2D(prop);
    hud.blockButton.classList.remove('active');
    hud.resultOverlay?.classList.add('hidden');
    hud.attackButton.disabled = false;
    hud.jumpButton.disabled = false;
    hud.blockButton.disabled = false;
    refreshHud();
    setCombatStatus(hud, 'Ready to fight');
  }

  hud.restartButton?.addEventListener('click', reset, { signal });

  return { update, takeHitstop };
}
