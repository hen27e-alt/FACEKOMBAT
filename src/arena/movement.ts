import type { ArcRotateCamera, TransformNode } from '@babylonjs/core';
import { Vector3 } from '@babylonjs/core';
import { ARENA_LIMIT, GRAVITY, GROUND_Y, JUMP_SPEED, PLAYER_SPEED } from './constants';
import type { MoveInput } from './controls';

/**
 * Ground movement (camera-relative joystick translation + arena bounds) and
 * vertical jump/gravity integration for the local fighter. Combat-related
 * gating (can't move while attacking/blocking/stunned) is decided by the
 * combat module and passed in as `canMove` each frame. `setMoving` drives
 * the fighter's walk-cycle animation (no-op for placeholder capsules).
 */
export function createMovementController(
  fighter: TransformNode,
  camera: ArcRotateCamera,
  input: MoveInput,
  jumpButton: HTMLButtonElement,
  setMoving: (moving: boolean) => void,
  signal: AbortSignal,
) {
  let verticalVelocity = 0;
  let grounded = true;

  jumpButton.addEventListener('click', () => {
    if (!grounded) return;
    grounded = false;
    verticalVelocity = JUMP_SPEED;
  }, { signal });

  function update(dt: number, canMove: boolean) {
    const forward = new Vector3(Math.sin(camera.alpha), 0, Math.cos(camera.alpha));
    const right = new Vector3(forward.z, 0, -forward.x);
    const movement = right.scale(input.x).add(forward.scale(-input.z));
    const isWalking = movement.lengthSquared() > 0.001 && canMove;
    setMoving(isWalking);
    if (isWalking) {
      movement.normalize().scaleInPlace(PLAYER_SPEED * dt);
      fighter.position.addInPlace(movement);
      fighter.position.x = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, fighter.position.x));
      fighter.position.z = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, fighter.position.z));
      fighter.rotation.y = Math.atan2(movement.x, movement.z);
    }

    if (!grounded) {
      verticalVelocity -= GRAVITY * dt;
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
  }

  return { update, reset };
}
