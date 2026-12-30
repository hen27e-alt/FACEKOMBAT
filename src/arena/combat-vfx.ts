import type { Vector3 } from '@babylonjs/core';

/**
 * PLACEHOLDER: `combat.ts` (as supplied) imports this interface, but no
 * `combat-vfx.ts` implementation was provided alongside it. This file
 * defines the shape combat.ts actually calls (`vfx?.playHitSparks(...)`,
 * `vfx?.shakeCamera(...)`, etc.) so the project type-checks and builds, with
 * every method currently a documented no-op - not wired into
 * `createCombatController`'s `vfx` param in `world.ts` (left undefined
 * there), since `world.ts` already has its own working camera-shake-on-
 * hitstop system (see `startArena`'s `takeHitstop()` usage) and wiring an
 * unimplemented second shake system in alongside it risked a visual
 * regression (double-shake, or one fighting the other). Supply a real
 * implementation (particle hit-sparks, floating damage numbers, a parry
 * burst, a block flash) and pass it as `vfx` in world.ts's
 * `createCombatController` call to actually enable this.
 */
export interface CombatVFX {
  playHitSparks: (position: Vector3, scale?: number) => void;
  shakeCamera: (intensity: number, duration?: number) => void;
  spawnDamageNumber: (position: Vector3, amount: number, isCombo: boolean) => void;
  playParryBurst: (position: Vector3) => void;
  playBlockFlash: (position: Vector3) => void;
}

export function createNoopCombatVFX(): CombatVFX {
  return {
    playHitSparks: () => {},
    shakeCamera: () => {},
    spawnDamageNumber: () => {},
    playParryBurst: () => {},
    playBlockFlash: () => {},
  };
}
