import type { TransformNode, Scene, ArcRotateCamera } from '@babylonjs/core';
import { Color3, Vector3 } from '@babylonjs/core';
import { GROUND_Y } from './constants';
import type { AttackData } from './attack-data';
import { ATTACKS } from './attack-data';
import {
  boxesOverlap,
  computeKnockback,
  isAttackActive,
  attackDuration,
  type FighterPhysics,
  DEFAULT_PHYSICS,
} from './combat-physics';
import type { CombatSounds } from './combat-sounds';
import { playSafe } from './combat-sounds';
import type { CombatVFX } from './combat-vfx';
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
  scene: Scene;
  camera: ArcRotateCamera;
  sounds?: CombatSounds;
  vfx?: CombatVFX;
  playAttack?: () => void;
  playHit?: () => void;
  playVictory?: () => void;
}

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

/**
 * Real frame-data hit/hurtbox combat: attacks are defined in `attack-data.ts`
 * (startup/active/recovery in seconds, AABB hitbox vs. a standing hurtbox)
 * and resolved in `combat-physics.ts` (Y-rotation-aware box overlap,
 * weight-scaled knockback, juggle bonus for airborne targets) - replacing
 * the previous single hardcoded sphere-vs-sphere hit check. `sounds`/`vfx`
 * are optional hooks for audio/particle feedback (see combat-sounds.ts /
 * combat-vfx.ts) - both no-op safely if omitted or not yet implemented.
 * See docs/DESIGN_NOTES.md for why/when this replaced the older system.
 */
export function createCombatController(
  refs: CombatRefs,
  movementUpdate: (dt: number, canMove: boolean) => void,
  applyPlayerKnockback: (impulse: Vector3) => void,
  resetMovement: () => void,
  signal: AbortSignal,
  playerStats: PlayerStatMultipliers = DEFAULT_PLAYER_STATS,
  playerPhysics: FighterPhysics = DEFAULT_PHYSICS,
  rivalPhysics: FighterPhysics = DEFAULT_PHYSICS,
  onRoundEnd?: (won: boolean) => string | void,
) {
  const {
    fighter, fighterMaterial, rival, rivalMaterial, hud, sounds, vfx,
  } = refs;
  const { jumpButton, attackButton, blockButton, restartButton, resultOverlay, resultTitle, resultText } = hud;

  let currentAttack: AttackData | null = null;
  let attackElapsed = 0;
  let attackHasHit = false;

  let rivalHealth = 100;
  let playerHealth = 100 + playerStats.healthBonus;
  let blocking = false;
  let parryWindow = 0;
  let roundOver = false;
  let rivalState: RivalState = 'approach';
  let rivalStateTimer = 0;
  let playerStun = 0;
  let rivalStun = 0;
  let playerHitFlash = 0;
  let hitFlash = 0;
  let hitstopRequest = 0;

  const rivalKnockback = new Vector3(0, 0, 0);
  const PARRY_WINDOW = 0.18;

  const WIN_LINES = [
    'Sent straight to the ER!',
    'Knocked clear into reception!',
    'Left without the condiments!',
    'VIP treatment from the fridge!',
    'Woke up already in the parking lot!',
  ];
  const LOSE_LINES = [
    "This time it's you headed to the ER...",
    "This time you're the one without condiments.",
    'This time you got knocked into reception.',
    "You got the rival's VIP treatment.",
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
    playSafe(sounds?.ko);
    const base = pick(won ? WIN_LINES : LOSE_LINES);
    const extra = onRoundEnd?.(won);
    if (resultText) resultText.textContent = extra ? `${base} ${extra}` : base;
    hitstopRequest = Math.max(hitstopRequest, 0.15);
    setCombatStatus(hud, 'Round over');
  };

  const startBlock = () => {
    if (!roundOver && !currentAttack && playerStun <= 0) {
      if (!blocking) parryWindow = PARRY_WINDOW;
      blocking = true;
      blockButton.classList.add('active');
    }
  };
  const endBlock = () => {
    blocking = false;
    blockButton.classList.remove('active');
  };

  attackButton.addEventListener('click', () => {
    if (currentAttack || playerStun > 0 || roundOver) return;
    currentAttack = ATTACKS.light_punch;
    attackElapsed = 0;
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
    currentAttack = null;
    attackElapsed = 0;
    attackHasHit = false;
    playerStun = 0;
    rivalStun = 0;
    playerHitFlash = 0;
    hitFlash = 0;
    hitstopRequest = 0;
    rivalState = 'approach';
    rivalStateTimer = 0;
    rivalKnockback.setAll(0);
    resetMovement();
    // NOTE: the supplied source reset these to literal y=0; this project's
    // ground plane is y=GROUND_Y (1.1, see constants.ts), not 0 - using the
    // literal would have sunk both fighters into the floor after a rematch.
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

  function update(dt: number): boolean {
    if (roundOver) return false;

    playerStun = Math.max(0, playerStun - dt);
    rivalStun = Math.max(0, rivalStun - dt);
    playerHitFlash = Math.max(0, playerHitFlash - dt);
    hitFlash = Math.max(0, hitFlash - dt);
    parryWindow = Math.max(0, parryWindow - dt);
    rivalStateTimer = Math.max(0, rivalStateTimer - dt);

    if (currentAttack) {
      attackElapsed += dt;
      if (attackElapsed >= attackDuration(currentAttack)) {
        currentAttack = null;
        attackElapsed = 0;
        attackHasHit = false;
        setCombatStatus(hud, 'Ready to fight');
      }
    }

    const canMove = playerStun <= 0 && !currentAttack && !blocking;
    movementUpdate(dt, canMove);

    if (rivalKnockback.lengthSquared() > 0.0025) {
      rival.position.addInPlace(rivalKnockback.scale(dt));
      rivalKnockback.scaleInPlace(Math.max(0, 1 - 7 * dt));
    } else {
      rivalKnockback.setAll(0);
    }

    // Player attack
    if (currentAttack && isAttackActive(attackElapsed, currentAttack) && !attackHasHit) {
      const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
      if (
        rivalHealth > 0 &&
        boxesOverlap(fighter.position, fighter.rotation.y, currentAttack.hitbox, rival.position, rivalPhysics.hurtbox)
      ) {
        const isCombo = rivalStun > 0;
        const dmg = Math.round(currentAttack.damage * playerStats.damageMultiplier);
        rivalHealth = Math.max(0, rivalHealth - dmg);

        const isAirborne = rival.position.y > GROUND_Y + 0.3;
        const kb = computeKnockback(currentAttack, rivalPhysics.weight, isAirborne);
        const dir = facing.clone().normalize();
        rivalKnockback.addInPlace(new Vector3(dir.x * kb.x, kb.y, dir.z * kb.x));

        rivalStun = currentAttack.hitstun * (isCombo ? 1.25 : 1);
        hitFlash = 0.16;
        attackHasHit = true;
        hitstopRequest = Math.max(hitstopRequest, isCombo ? 0.09 : 0.06);

        // VFX + Sound
        vfx?.playHitSparks(rival.position, dmg >= 15 ? 1.5 : 1);
        vfx?.shakeCamera(dmg >= 15 ? 0.6 : 0.32);
        vfx?.spawnDamageNumber(rival.position, dmg, isCombo);
        playSafe(dmg >= 15 ? sounds?.heavyHit : sounds?.hit);

        setCombatStatus(hud, isCombo ? `Combo! ${dmg} dmg` : `Hit! ${dmg} dmg`);
        if (rivalHealth === 0) finishRound(true);
      }
    }

    fighterMaterial.emissiveColor = playerHitFlash > 0 ? new Color3(0.9, 0.8, 0.8) : Color3.Black();
    rivalMaterial.emissiveColor = hitFlash > 0 ? new Color3(0.9, 0.8, 0.8) : Color3.Black();

    // Rival AI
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
        if (boxesOverlap(rival.position, rival.rotation.y, ATTACKS.light_punch.hitbox, fighter.position, playerPhysics.hurtbox)) {
          const towardRival = rival.position.subtract(fighter.position);
          const playerFacing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
          const guardFacing = towardRival.lengthSquared() > 0 && Vector3.Dot(playerFacing, towardRival.normalize()) > 0.15;

          if (blocking && guardFacing && parryWindow > 0) {
            setCombatStatus(hud, 'Perfect parry! Rival stunned');
            rivalStun = 0.7;
            rivalKnockback.addInPlace(toPlayer.normalize().scale(4));
            hitstopRequest = Math.max(hitstopRequest, 0.12);
            vfx?.playParryBurst(fighter.position);
            vfx?.shakeCamera(0.75, 0.28);
            playSafe(sounds?.parry);
          } else if (blocking && guardFacing) {
            setCombatStatus(hud, 'Blocked!');
            rivalStun = 0.35;
            vfx?.playBlockFlash(fighter.position);
            playSafe(sounds?.block);
          } else {
            const isCombo = playerStun > 0;
            const dmg = Math.round(10 * playerStats.incomingDamageMultiplier);
            playerHealth = Math.max(0, playerHealth - dmg);
            playerStun = isCombo ? 0.5 : 0.35;
            playerHitFlash = 0.2;
            refs.playHit?.();
            applyPlayerKnockback(toPlayer.normalize().scale(isCombo ? 5 : 3));
            hitstopRequest = Math.max(hitstopRequest, 0.08);
            vfx?.playHitSparks(fighter.position, 1.1);
            vfx?.shakeCamera(0.45);
            playSafe(sounds?.hit);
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
    return true;
  }

  function applyExternalHitOnRival(impulse: Vector3, stunBonus: number, damage: number) {
    if (roundOver || rivalHealth <= 0) return;
    rivalHealth = Math.max(0, rivalHealth - damage);
    rivalStun = Math.max(rivalStun, stunBonus);
    rivalKnockback.addInPlace(impulse);
    hitFlash = 0.2;
    hitstopRequest = Math.max(hitstopRequest, 0.1);
    vfx?.playHitSparks(rival.position, 1.3);
    vfx?.shakeCamera(0.5);
    playSafe(sounds?.hit);
    setCombatStatus(hud, 'Hit by a flying prop!');
    updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
    if (rivalHealth === 0) finishRound(true);
  }

  function takeHitstop(): number {
    const value = hitstopRequest;
    hitstopRequest = 0;
    return value;
  }

  return { update, applyExternalHitOnRival, takeHitstop };
}
