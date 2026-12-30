import type { TransformNode } from '@babylonjs/core';
import { Color3, Vector3 } from '@babylonjs/core';
import {
  ATTACK_COOLDOWN, ATTACK_DAMAGE, BLOCK_STUN, COMBO_STUN_MULTIPLIER, GROUND_Y,
  HITBOX_FORWARD_OFFSET, HITBOX_RADIUS, HURTBOX_RADIUS, KNOCKBACK_COMBO, KNOCKBACK_LIGHT,
  PARRY_WINDOW, PERFECT_PARRY_STUN, STUN_PLAYER, STUN_RIVAL,
} from './constants';
import type { EmissiveTarget } from './fighters';
import type { HudElements } from './hud';
import { setCombatStatus, updateHealth } from './hud';

type RivalState = 'approach' | 'telegraph' | 'attack' | 'recover';

export interface CombatRefs {
  fighter: TransformNode;
  fighterMaterial: EmissiveTarget;
  rival: TransformNode;
  rivalMaterial: EmissiveTarget;
  hud: HudElements;
  /** Optional one-shot model animations (see arena/fighters.ts) - purely
   * additive visual polish alongside the existing scale-squish/flash-tint
   * feedback below; never gates or times any combat logic. */
  playAttack?: () => void;
  playHit?: () => void;
  playVictory?: () => void;
}

/** A sphere hitbox projected `offset` units in front of `origin`, vs. a sphere hurtbox at `target`. */
function hitboxOverlaps(origin: Vector3, facing: Vector3, target: Vector3): boolean {
  const hitboxCenter = origin.add(facing.scale(HITBOX_FORWARD_OFFSET));
  return Vector3.Distance(hitboxCenter, target) <= HITBOX_RADIUS + HURTBOX_RADIUS;
}

/**
 * Owns attack/block/health/round state and the training-rival AI state
 * machine (approach -> telegraph -> attack -> recover). Calls back into
 * `movementUpdate`/`applyPlayerKnockback` mid-frame so gating and knockback
 * are applied in the same order as the original inline render loop.
 */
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

export function createCombatController(
  refs: CombatRefs,
  movementUpdate: (dt: number, canMove: boolean) => void,
  applyPlayerKnockback: (impulse: Vector3) => void,
  resetMovement: () => void,
  signal: AbortSignal,
  playerStats: PlayerStatMultipliers = DEFAULT_PLAYER_STATS,
  // Called once when a round ends; may return a short status suffix (e.g. a
  // currency-earned line) to append to the result text.
  onRoundEnd?: (won: boolean) => string | void,
) {
  const { fighter, fighterMaterial, rival, rivalMaterial, hud } = refs;
  const { jumpButton, attackButton, blockButton, restartButton, resultOverlay, resultTitle, resultText } = hud;

  let attackCooldown = 0;
  let attackAnimation = 0;
  let attackHasHit = false;
  let rivalHealth = 100;
  let playerHealth = 100 + playerStats.healthBonus;
  let blocking = false;
  let parryWindow = 0;
  let roundOver = false;
  let rivalState: RivalState = 'approach';
  let rivalStateTimer = 0;
  let rivalCooldown = 0.8;
  let playerStun = 0;
  let rivalStun = 0;
  let playerHitFlash = 0;
  let hitFlash = 0;
  let defeatedTimer = 0;
  let hitstopRequest = 0;
  const rivalKnockback = new Vector3(0, 0, 0);

  const WIN_LINES = [
    'Sent straight to the ER!', 'Knocked clear into reception!', 'Left without the condiments!', 'VIP treatment from the fridge!', 'Woke up already in the parking lot!',
  ];
  const LOSE_LINES = [
    'This time it\'s you headed to the ER...', 'This time you\'re the one without condiments.', 'This time you got knocked into reception.', 'You got the rival\'s VIP treatment.',
  ];
  const pick = (lines: string[]) => lines[Math.floor(Math.random() * lines.length)];

  const finishRound = (won: boolean) => {
    if (roundOver) return;
    roundOver = true;
    blocking = false;
    blockButton.classList.remove('active');
    attackButton.disabled = true;
    jumpButton.disabled = true;
    blockButton.disabled = true;
    resultOverlay?.classList.remove('hidden');
    if (resultTitle) resultTitle.textContent = won ? 'Victory!' : 'Defeat!';
    if (won) refs.playVictory?.(); else refs.playHit?.();
    const base = pick(won ? WIN_LINES : LOSE_LINES);
    const extra = onRoundEnd?.(won);
    if (resultText) resultText.textContent = extra ? `${base} ${extra}` : base;
    hitstopRequest = Math.max(hitstopRequest, 0.15);
    setCombatStatus(hud, 'Round over');
  };

  const startBlock = () => {
    if (!roundOver && attackAnimation <= 0 && playerStun <= 0) {
      if (!blocking) parryWindow = PARRY_WINDOW; // only the initial press opens the parry window
      blocking = true;
      blockButton.classList.add('active');
    }
  };
  const endBlock = () => {
    blocking = false;
    blockButton.classList.remove('active');
  };

  attackButton.addEventListener('click', () => {
    if (attackCooldown > 0 || defeatedTimer > 0) return;
    attackCooldown = ATTACK_COOLDOWN;
    attackAnimation = 0.22;
    attackHasHit = false;
    refs.playAttack?.();
    setCombatStatus(hud, 'Attacking!');
  }, { signal });

  blockButton.addEventListener('pointerdown', startBlock, { signal });
  blockButton.addEventListener('pointerup', endBlock, { signal });
  blockButton.addEventListener('pointercancel', endBlock, { signal });
  blockButton.addEventListener('lostpointercapture', endBlock, { signal });

  restartButton?.addEventListener('click', () => {
    playerHealth = 100 + playerStats.healthBonus;
    rivalHealth = 100;
    roundOver = false;
    blocking = false;
    parryWindow = 0;
    attackCooldown = 0;
    attackAnimation = 0;
    attackHasHit = false;
    playerStun = 0;
    rivalStun = 0;
    playerHitFlash = 0;
    hitFlash = 0;
    defeatedTimer = 0;
    hitstopRequest = 0;
    rivalState = 'approach';
    rivalStateTimer = 0;
    rivalCooldown = 0.8;
    rivalKnockback.setAll(0);
    resetMovement();
    fighter.position.set(0, GROUND_Y, 0);
    fighter.rotation.y = 0;
    rival.position.set(0, GROUND_Y, 3.2);
    rival.rotation.y = Math.PI;
    fighter.scaling.setAll(1);
    rival.scaling.setAll(1);
    fighterMaterial.emissiveColor = Color3.Black();
    rivalMaterial.emissiveColor = Color3.Black();
    endBlock();
    resultOverlay?.classList.add('hidden');
    attackButton.disabled = false;
    jumpButton.disabled = false;
    blockButton.disabled = false;
    updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
    setCombatStatus(hud, 'Ready to fight');
  }, { signal });

  /** Advances one frame. Returns true while the round is still live. */
  function update(dt: number): boolean {
    if (roundOver) return false;

    attackCooldown = Math.max(0, attackCooldown - dt);
    rivalCooldown = Math.max(0, rivalCooldown - dt);
    rivalStateTimer = Math.max(0, rivalStateTimer - dt);
    playerStun = Math.max(0, playerStun - dt);
    rivalStun = Math.max(0, rivalStun - dt);
    playerHitFlash = Math.max(0, playerHitFlash - dt);
    attackAnimation = Math.max(0, attackAnimation - dt);
    hitFlash = Math.max(0, hitFlash - dt);
    defeatedTimer = Math.max(0, defeatedTimer - dt);
    parryWindow = Math.max(0, parryWindow - dt);
    attackButton.disabled = attackCooldown > 0;

    const canMove = playerStun <= 0 && attackAnimation <= 0 && !blocking;
    movementUpdate(dt, canMove);

    // Rival knockback: same decaying-impulse approach as the player's, but
    // inlined here since the training rival has no movement module of its own.
    if (rivalKnockback.lengthSquared() > 0.0025) {
      rival.position.addInPlace(rivalKnockback.scale(dt));
      rivalKnockback.scaleInPlace(Math.max(0, 1 - 7 * dt));
    } else {
      rivalKnockback.setAll(0);
    }

    if (blocking) fighter.scaling.set(0.9, 1.08, 0.9);
    if (attackAnimation > 0 && !blocking) {
      const punchScale = 1 + Math.sin((attackAnimation / 0.22) * Math.PI) * 0.16;
      fighter.scaling.set(punchScale, 1 - (punchScale - 1) * 0.55, punchScale);
      if (!attackHasHit) {
        const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
        if (rivalHealth > 0 && hitboxOverlaps(fighter.position, facing, rival.position)) {
          const isCombo = rivalStun > 0;
          const dmg = Math.round(ATTACK_DAMAGE * playerStats.damageMultiplier);
          rivalHealth = Math.max(0, rivalHealth - dmg);
          rivalStun = isCombo ? STUN_RIVAL * COMBO_STUN_MULTIPLIER : STUN_RIVAL;
          rivalKnockback.addInPlace(facing.scale(isCombo ? KNOCKBACK_COMBO : KNOCKBACK_LIGHT));
          hitFlash = 0.16;
          attackHasHit = true;
          hitstopRequest = Math.max(hitstopRequest, isCombo ? 0.09 : 0.06);
          setCombatStatus(hud, isCombo ? `Combo! ${dmg} dmg` : `Hit! ${dmg} dmg`);
          if (rivalHealth === 0) finishRound(true);
        }
      }
    } else {
      fighter.scaling.setAll(1);
      if (attackCooldown === 0 && defeatedTimer === 0) setCombatStatus(hud, 'Ready to fight');
    }

    fighterMaterial.emissiveColor = playerHitFlash > 0 ? new Color3(0.9, 0.8, 0.8) : Color3.Black();
    rivalMaterial.emissiveColor = hitFlash > 0 ? new Color3(0.9, 0.8, 0.8) : Color3.Black();

    const toPlayer = fighter.position.subtract(rival.position);
    const distanceToPlayer = toPlayer.length();
    if (rivalHealth > 0 && rivalStun <= 0) {
      if (rivalState === 'approach') {
        if (distanceToPlayer > 2.25) {
          const direction = toPlayer.normalize();
          rival.position.addInPlace(direction.scale(2.6 * dt));
          rival.rotation.y = Math.atan2(direction.x, direction.z);
        } else {
          rivalState = 'telegraph';
          rivalStateTimer = 0.58;
          setCombatStatus(hud, 'Rival winding up — block!');
        }
      } else if (rivalState === 'telegraph' && rivalStateTimer <= 0) {
        rivalState = 'attack';
        rivalStateTimer = 0.18;
        const rivalFacing = new Vector3(Math.sin(rival.rotation.y), 0, Math.cos(rival.rotation.y));
        if (hitboxOverlaps(rival.position, rivalFacing, fighter.position)) {
          const towardRival = rival.position.subtract(fighter.position);
          const playerFacing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
          const guardFacing = towardRival.lengthSquared() > 0
            && Vector3.Dot(playerFacing, towardRival.normalize()) > 0.15;
          if (blocking && guardFacing && parryWindow > 0) {
            setCombatStatus(hud, 'Perfect parry! Rival stunned');
            rivalStun = PERFECT_PARRY_STUN;
            rivalKnockback.addInPlace(toPlayer.normalize().scale(KNOCKBACK_COMBO));
            hitstopRequest = Math.max(hitstopRequest, 0.12);
          } else if (blocking && guardFacing) {
            setCombatStatus(hud, 'Blocked!');
            rivalStun = BLOCK_STUN;
          } else {
            const isCombo = playerStun > 0;
            const dmg = Math.round(10 * playerStats.incomingDamageMultiplier);
            playerHealth = Math.max(0, playerHealth - dmg);
            playerStun = isCombo ? STUN_PLAYER * COMBO_STUN_MULTIPLIER : STUN_PLAYER;
            playerHitFlash = 0.2;
            refs.playHit?.();
            applyPlayerKnockback(toPlayer.normalize().scale(isCombo ? KNOCKBACK_COMBO : KNOCKBACK_LIGHT));
            hitstopRequest = Math.max(hitstopRequest, 0.08);
            setCombatStatus(hud, blocking ? 'Blocked the wrong direction' : `Took ${dmg} dmg`);
            if (playerHealth === 0) finishRound(false);
          }
          updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
        }
      } else if (rivalState === 'attack' && rivalStateTimer <= 0) {
        rivalState = 'recover';
        rivalStateTimer = 0.42;
      } else if (rivalState === 'recover' && rivalStateTimer <= 0) {
        rivalState = 'approach';
      }
    }
    updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);

    // Note: if finishRound() fired above (health hit 0 this frame), the
    // original loop still finished this frame's camera lerp + render before
    // the `roundOver` guard takes effect on the *next* frame. Returning
    // `true` here (rather than `!roundOver`) preserves that exact timing.
    return true;
  }

  /** Called when a thrown prop (e.g. a hospital bed) hits the rival. */
  function applyExternalHitOnRival(impulse: Vector3, stunBonus: number, damage: number) {
    if (roundOver || rivalHealth <= 0) return;
    rivalHealth = Math.max(0, rivalHealth - damage);
    rivalStun = Math.max(rivalStun, stunBonus);
    rivalKnockback.addInPlace(impulse);
    hitFlash = 0.2;
    hitstopRequest = Math.max(hitstopRequest, 0.1);
    setCombatStatus(hud, 'Hit by a flying prop!');
    updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
    if (rivalHealth === 0) finishRound(true);
  }

  /** Returns the pending hitstop duration (seconds) and clears it. */
  function takeHitstop(): number {
    const value = hitstopRequest;
    hitstopRequest = 0;
    return value;
  }

  return { update, applyExternalHitOnRival, takeHitstop };
}
