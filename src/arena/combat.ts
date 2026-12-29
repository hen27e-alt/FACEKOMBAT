import type { TransformNode } from '@babylonjs/core';
import { Color3, Vector3 } from '@babylonjs/core';
import { ATTACK_COOLDOWN, ATTACK_DAMAGE, ATTACK_RANGE, GROUND_Y } from './constants';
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
}

/**
 * Owns attack/block/health/round state and the training-rival AI state
 * machine (approach -> telegraph -> attack -> recover). Calls back into
 * `movementUpdate` mid-frame so gating (can't move while attacking/
 * blocking/stunned) is applied in the same order as the original inline
 * render loop.
 */
export function createCombatController(
  refs: CombatRefs,
  movementUpdate: (dt: number, canMove: boolean) => void,
  resetMovement: () => void,
  signal: AbortSignal,
) {
  const { fighter, fighterMaterial, rival, rivalMaterial, hud } = refs;
  const { jumpButton, attackButton, blockButton, restartButton, resultOverlay, resultTitle, resultText } = hud;

  let attackCooldown = 0;
  let attackAnimation = 0;
  let attackHasHit = false;
  let rivalHealth = 100;
  let playerHealth = 100;
  let blocking = false;
  let roundOver = false;
  let rivalState: RivalState = 'approach';
  let rivalStateTimer = 0;
  let rivalCooldown = 0.8;
  let playerStun = 0;
  let rivalStun = 0;
  let playerHitFlash = 0;
  let hitFlash = 0;
  let defeatedTimer = 0;

  const finishRound = (won: boolean) => {
    if (roundOver) return;
    roundOver = true;
    blocking = false;
    blockButton.classList.remove('active');
    attackButton.disabled = true;
    jumpButton.disabled = true;
    blockButton.disabled = true;
    resultOverlay?.classList.remove('hidden');
    if (resultTitle) resultTitle.textContent = won ? 'ניצחון!' : 'הפסד!';
    if (resultText) {
      resultText.textContent = won ? 'היריב למד לא להתעסק איתך.' : 'הפעם היריב יצא עם היד על העליונה.';
    }
    setCombatStatus(hud, 'הקרב הוכרע');
  };

  const startBlock = () => {
    if (!roundOver && attackAnimation <= 0 && playerStun <= 0) {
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
    setCombatStatus(hud, 'מתקיף!');
  }, { signal });

  blockButton.addEventListener('pointerdown', startBlock, { signal });
  blockButton.addEventListener('pointerup', endBlock, { signal });
  blockButton.addEventListener('pointercancel', endBlock, { signal });
  blockButton.addEventListener('lostpointercapture', endBlock, { signal });

  restartButton?.addEventListener('click', () => {
    playerHealth = 100;
    rivalHealth = 100;
    roundOver = false;
    blocking = false;
    attackCooldown = 0;
    attackAnimation = 0;
    attackHasHit = false;
    playerStun = 0;
    rivalStun = 0;
    playerHitFlash = 0;
    hitFlash = 0;
    defeatedTimer = 0;
    rivalState = 'approach';
    rivalStateTimer = 0;
    rivalCooldown = 0.8;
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
    updateHealth(hud, playerHealth, rivalHealth);
    setCombatStatus(hud, 'מוכן לקרב');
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
    attackButton.disabled = attackCooldown > 0;

    const canMove = playerStun <= 0 && attackAnimation <= 0 && !blocking;
    movementUpdate(dt, canMove);

    if (blocking) fighter.scaling.set(0.9, 1.08, 0.9);
    if (attackAnimation > 0 && !blocking) {
      const punchScale = 1 + Math.sin((attackAnimation / 0.22) * Math.PI) * 0.16;
      fighter.scaling.set(punchScale, 1 - (punchScale - 1) * 0.55, punchScale);
      if (!attackHasHit) {
        const toRival = rival.position.subtract(fighter.position);
        const distance = toRival.length();
        const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
        const inFront = distance > 0 && Vector3.Dot(facing, toRival.normalize()) > 0.35;
        if (distance <= ATTACK_RANGE && inFront && rivalHealth > 0) {
          rivalHealth = Math.max(0, rivalHealth - ATTACK_DAMAGE);
          rivalStun = 0.3;
          rival.position.addInPlace(facing.scale(0.35));
          hitFlash = 0.16;
          attackHasHit = true;
          setCombatStatus(hud, `פגיעה! נזק ${ATTACK_DAMAGE}`);
          if (rivalHealth === 0) finishRound(true);
        }
      }
    } else {
      fighter.scaling.setAll(1);
      if (attackCooldown === 0 && defeatedTimer === 0) setCombatStatus(hud, 'מוכן לקרב');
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
          setCombatStatus(hud, 'היריב מתכונן למכה — חסום!');
        }
      } else if (rivalState === 'telegraph' && rivalStateTimer <= 0) {
        rivalState = 'attack';
        rivalStateTimer = 0.18;
        if (distanceToPlayer < 2.8) {
          const towardRival = rival.position.subtract(fighter.position);
          const playerFacing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
          const guardFacing = towardRival.lengthSquared() > 0
            && Vector3.Dot(playerFacing, towardRival.normalize()) > 0.15;
          if (blocking && guardFacing) {
            setCombatStatus(hud, 'חסימה מוצלחת!');
            rivalStun = 0.42;
          } else {
            playerHealth = Math.max(0, playerHealth - 10);
            playerStun = 0.2;
            playerHitFlash = 0.2;
            fighter.position.addInPlace(toPlayer.normalize().scale(0.22));
            setCombatStatus(hud, blocking ? 'החסימה לא הייתה בכיוון הנכון' : 'חטפת 10 נזק');
            if (playerHealth === 0) finishRound(false);
          }
          updateHealth(hud, playerHealth, rivalHealth);
        }
      } else if (rivalState === 'attack' && rivalStateTimer <= 0) {
        rivalState = 'recover';
        rivalStateTimer = 0.42;
      } else if (rivalState === 'recover' && rivalStateTimer <= 0) {
        rivalState = 'approach';
      }
    }
    updateHealth(hud, playerHealth, rivalHealth);

    // Note: if finishRound() fired above (health hit 0 this frame), the
    // original loop still finished this frame's camera lerp + render before
    // the `roundOver` guard takes effect on the *next* frame. Returning
    // `true` here (rather than `!roundOver`) preserves that exact timing.
    return true;
  }

  return { update };
}
