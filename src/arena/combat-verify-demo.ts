/**
 * Runnable verification for the 3D, continuous-time (seconds, not frames)
 * hitbox variant the user supplied directly (attackData.ts / combatPhysics.ts
 * / fighters-extended.json): a Babylon.js Vector3-based AABB overlap test
 * with Y-axis rotation (matching the live 3D arena's facing convention,
 * unlike combat2's 2D ±1 facing), plus weight-scaled knockback and a
 * juggle-airborne bonus. Run with `npx tsx src/arena/combat3d/demo.ts`.
 */
import { Vector3 } from '@babylonjs/core';
import { boxesOverlap, computeKnockback, isAttackActive, attackDuration, DEFAULT_PHYSICS } from './combat-physics';
import { LIGHT_PUNCH, HEAVY_KICK, LAUNCHER, DEFAULT_HURTBOX } from './attack-data';
import fightersExtended from './fighters-extended.json';

let failures = 0;
function assert(condition: boolean, message: string): void {
  if (condition) console.log(`  OK   ${message}`);
  else { failures += 1; console.error(`  FAIL ${message}`); }
}

console.log('\n1. isAttackActive / attackDuration match the authored frame data');
{
  assert(!isAttackActive(0.05, LIGHT_PUNCH), 'not active during startup (0.05s < 0.10s startup)');
  assert(isAttackActive(0.15, LIGHT_PUNCH), 'active once past startup (0.15s is within 0.10-0.18s active window)');
  assert(!isAttackActive(0.25, LIGHT_PUNCH), 'not active during recovery (0.25s is past the 0.18s active-window end)');
  const expectedTotal = 0.10 + 0.08 + 0.18;
  assert(Math.abs(attackDuration(LIGHT_PUNCH) - expectedTotal) < 1e-9, `total duration sums startup+active+recovery (${attackDuration(LIGHT_PUNCH).toFixed(2)}s)`);
}

console.log('\n2. Y-rotation-aware hitbox vs. hurtbox overlap (facing right, then facing left)');
{
  // Attacker at origin facing +Z (rotY=0), hitbox offset forward in +Z.
  // Defender standing where that hitbox should land.
  const attackerPos = new Vector3(0, 0, 0);
  const defenderPos = new Vector3(0, 0, 0.9); // within LIGHT_PUNCH's offset.z 0.55 + half-depth 0.275 reach
  const hit = boxesOverlap(attackerPos, 0, LIGHT_PUNCH.hitbox, defenderPos, DEFAULT_HURTBOX);
  assert(hit, 'hitbox reaches a defender standing directly in front (rotY=0)');

  // Rotate the attacker 180 degrees (facing the other way) - same world
  // positions, the hitbox should now project AWAY from the defender instead.
  const missed = boxesOverlap(attackerPos, Math.PI, LIGHT_PUNCH.hitbox, defenderPos, DEFAULT_HURTBOX);
  assert(!missed, 'the same hitbox does NOT reach the defender once the attacker faces 180° the other way');
}

console.log('\n3. Weight-scaled knockback: a heavier target takes less knockback from the same hit');
{
  const lightTarget = computeKnockback(HEAVY_KICK, 0.82, false); // "speedster" archetype weight
  const heavyTarget = computeKnockback(HEAVY_KICK, 1.45, false); // "tank" archetype weight
  assert(lightTarget.x > heavyTarget.x, `lighter target (${lightTarget.x.toFixed(2)}) launches further than heavier target (${heavyTarget.x.toFixed(2)}) from the identical hit`);
}

console.log('\n4. Juggle bonus: an airborne target hit by a canJuggle attack gets extra knockback');
{
  const grounded = computeKnockback(LAUNCHER, 1.0, false);
  const airborne = computeKnockback(LAUNCHER, 1.0, true);
  assert(airborne.x > grounded.x, `airborne juggle bonus increases horizontal knockback (${grounded.x.toFixed(2)} -> ${airborne.x.toFixed(2)})`);
  assert(airborne.y < grounded.y, `airborne vertical knockback is dampened relative to a fresh ground launch (${grounded.y.toFixed(2)} -> ${airborne.y.toFixed(2)}, ×0.85)`);
}

console.log('\n5. fighters-extended.json archetypes resolve to valid attack ids and plausible physics');
{
  const ATTACK_IDS = new Set(['light_punch', 'heavy_kick', 'launcher']);
  for (const fighter of fightersExtended as Array<{ id: string; weight: number; moveSpeed: number; jumpSpeed: number; attacks: string[] }>) {
    const allKnown = fighter.attacks.every((id) => ATTACK_IDS.has(id));
    assert(allKnown, `${fighter.id}: every listed attack id exists in ATTACKS (${fighter.attacks.join(', ')})`);
    assert(fighter.weight > 0 && fighter.moveSpeed > 0 && fighter.jumpSpeed > 0, `${fighter.id}: weight/moveSpeed/jumpSpeed are all positive (${fighter.weight}, ${fighter.moveSpeed}, ${fighter.jumpSpeed})`);
  }
  assert(DEFAULT_PHYSICS.weight === 1.0, 'DEFAULT_PHYSICS baseline weight is 1.0 (archetypes above/below it are heavier/lighter)');
}

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`);
if (failures > 0) throw new Error(`${failures} combat3d demo check(s) failed - see console output above`);
