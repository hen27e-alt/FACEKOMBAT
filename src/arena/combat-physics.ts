import { Vector3 } from '@babylonjs/core';
import type { AttackData, Box } from './attack-data';
import { DEFAULT_HURTBOX } from './attack-data';

/** Simple Y-axis rotated AABB overlap test */
export function boxesOverlap(
  aPos: Vector3,
  aRotY: number,
  aBox: Box,
  bPos: Vector3,
  bBox: Box,
): boolean {
  // Transform aBox into world space (Y rotation only)
  const cos = Math.cos(aRotY);
  const sin = Math.sin(aRotY);

  const aOffset = aBox.offset;
  const aWorld = new Vector3(
    aPos.x + aOffset.x * cos + aOffset.z * sin,
    aPos.y + aOffset.y,
    aPos.z - aOffset.x * sin + aOffset.z * cos,
  );

  const bWorld = bPos.add(bBox.offset);

  const aHalf = aBox.size.scale(0.5);
  const bHalf = bBox.size.scale(0.5);

  return (
    Math.abs(aWorld.x - bWorld.x) <= aHalf.x + bHalf.x &&
    Math.abs(aWorld.y - bWorld.y) <= aHalf.y + bHalf.y &&
    Math.abs(aWorld.z - bWorld.z) <= aHalf.z + bHalf.z
  );
}

export interface FighterPhysics {
  weight: number;          // 1.0 = average. Higher = harder to launch
  moveSpeed: number;
  jumpSpeed: number;
  hurtbox: Box;
}

export const DEFAULT_PHYSICS: FighterPhysics = {
  weight: 1.0,
  moveSpeed: 4.2,
  jumpSpeed: 7.5,
  hurtbox: DEFAULT_HURTBOX,
};

/** Apply knockback with weight and optional air juggle behavior */
export function computeKnockback(
  attack: AttackData,
  targetWeight: number,
  isAirborne: boolean,
): Vector3 {
  const weightFactor = 1 / Math.max(0.4, targetWeight);
  const airBonus = isAirborne && attack.canJuggle ? 1.35 : 1;

  return new Vector3(
    attack.knockback * weightFactor * airBonus,
    attack.knockbackY * weightFactor * (isAirborne ? 0.85 : 1),
    0,
  );
}

/** Returns true if the attack is currently in its active window */
export function isAttackActive(elapsed: number, attack: AttackData): boolean {
  return elapsed >= attack.startup && elapsed < attack.startup + attack.active;
}

/** Total duration of an attack (startup + active + recovery) */
export function attackDuration(attack: AttackData): number {
  return attack.startup + attack.active + attack.recovery;
}
