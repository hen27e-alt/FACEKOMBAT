import type { ArcRotateCamera, TransformNode } from '@babylonjs/core';
import { Vector3 } from '@babylonjs/core';
import { ARENA_LIMIT, GRAVITY, GROUND_Y, KNOCKBACK_DECAY } from './constants';
import type { MoveInput } from './controls';
import { getChaosState } from './chaos';
import type { FighterPhysics } from './combat-physics';
import { DEFAULT_PHYSICS } from './combat-physics';

/**
 * Ground movement (camera-relative joystick translation + arena bounds) and
 * vertical jump/gravity integration for the local fighter. Combat-related
 * gating (can't move while attacking/blocking/stunned) is decided by the
 * combat module and passed in as `canMove` each frame. `setMoving` drives
 * the fighter's walk-cycle animation (no-op for placeholder capsules).
 *
 * `physics` carries the selected fighter's moveSpeed/jumpSpeed (brawler/
 * speedster/tank — see fighter-physics.ts); defaults to DEFAULT_PHYSICS
 * (combat-physics.ts) when omitted, same as createCombatController's
 * playerPhysics/rivalPhysics params. world.ts always passes the resolved
 * per-fighter physics explicitly.
 */
export function createMovementController(
  fighter: TransformNode,
  camera: ArcRotateCamera,
  input: MoveInput,
  jumpButton: HTMLButtonElement,
  setMoving: (moving: boolean) => void,
  signal: AbortSignal,
  physics: FighterPhysics = DEFAULT_PHYSICS,
) {
  let verticalVelocity = 0;
  let grounded = true;
  const knockback = new Vector3(0, 0, 0);

  jumpButton.addEventListener('click', () => {
    if (!grounded) return;
    grounded = false;
    verticalVelocity = physics.jumpSpeed;
  }, { signal });

  /** Adds an instantaneous knockback impulse (units/second); it decays on its own. */
  function applyKnockback(impulse: Vector3) {
    knockback.addInPlace(impulse);
  }

  function update(dt: number, canMove: boolean) {
    // Chaos / Party Mode modifiers (src/arena/chaos.ts) — all default to 1
    // (no effect) outside Chaos Mode; see rollChaos()'s callers in world.ts.
    const chaos = getChaosState();
    const forward = new Vector3(Math.sin(camera.alpha), 0, Math.cos(camera.alpha));
    const right = new Vector3(forward.z, 0, -forward.x);
    const movement = right.scale(input.x).add(forward.scale(-input.z));
    const isWalking = movement.lengthSquared() > 0.001 && canMove;
    setMoving(isWalking);
    if (isWalking) {
      movement.normalize().scaleInPlace(physics.moveSpeed * chaos.speedMul * dt);
      fighter.position.addInPlace(movement);
    }

    // Knockback applies even while stunned/attacking/blocking (canMove
    // false) — getting hit should still push you, unlike voluntary movement.
    // Slippery Floor (lower frictionMul) makes knockback decay slower, so a
    // hit sends you sliding much further before you stop.
    if (knockback.lengthSquared() > 0.0025) {
      fighter.position.addInPlace(knockback.scale(dt));
      knockback.scaleInPlace(Math.max(0, 1 - KNOCKBACK_DECAY * chaos.frictionMul * dt));
    } else {
      knockback.setAll(0);
    }

    if (isWalking || knockback.lengthSquared() > 0.0025) {
      fighter.position.x = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, fighter.position.x));
      fighter.position.z = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, fighter.position.z));
    }
    if (isWalking) fighter.rotation.y = Math.atan2(movement.x, movement.z);

    if (!grounded) {
      verticalVelocity -= GRAVITY * chaos.gravityMul * dt;
      fighter.position.y += verticalVelocity * dt;
      if (fighter.position.y <= GROUND_Y) {
        fighter.position.y = GROUND_Y;
        verticalVelocity = 0;
        grounded = true;
      }
    }
  }

  function reset() {
    grounded = true;
    verticalVelocity = 0;
    knockback.setAll(0);
  }

  return { update, reset, applyKnockback };
}
