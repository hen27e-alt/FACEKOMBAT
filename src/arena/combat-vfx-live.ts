// A real (non-placeholder) implementation of the CombatVFX hooks that
// combat.ts already calls at every hit/parry/block point (see
// combat-vfx.ts's doc comment for why the shipped stub existed). This one:
//   - plays real procedural impact/parry/block sounds (src/audio/sfx.ts)
//   - shows floating damage numbers in the HUD
//   - gives a *separate* DOM-level screen-shake (shaking #game-screen via a
//     CSS class), deliberately NOT touching the Babylon camera — world.ts
//     already has a working camera-target shake driven by combat.takeHitstop(),
//     and this stays independent so the two don't fight or double up.
// Respects the Settings menu's "screen shake" and "reduce flashing" toggles.
import type { Vector3 } from '@babylonjs/core';
import type { CombatVFX } from './combat-vfx';
import { playImpactHeavy, playImpactLight, playBack, playPowerUp } from '../audio/sfx';

export interface LiveVfxOptions {
  screenShake: boolean;
  reduceFlashing: boolean;
}

export function createLiveCombatVFX(opts: LiveVfxOptions): CombatVFX {
  const damageLayer = document.getElementById('damage-number-layer');
  const gameScreen = document.getElementById('game-screen');

  let shakeTimer: number | null = null;
  const doDomShake = (intensity: number) => {
    if (!opts.screenShake || !gameScreen) return;
    // "Reduce flashing" also tones down the shake amplitude, not just flash
    // effects — some players who want less flashing also want less jolt.
    const amp = opts.reduceFlashing ? intensity * 0.4 : intensity;
    gameScreen.classList.remove('juice-shake');
    void (gameScreen as HTMLElement).offsetWidth;
    gameScreen.style.setProperty('--shake-amt', `${Math.min(10, amp * 10)}px`);
    gameScreen.classList.add('juice-shake');
    if (shakeTimer !== null) window.clearTimeout(shakeTimer);
    shakeTimer = window.setTimeout(() => gameScreen.classList.remove('juice-shake'), 220);
  };

  const spawnFloatingNumber = (amount: number, isCombo: boolean) => {
    if (!damageLayer) return;
    const el = document.createElement('div');
    el.className = `damage-number${isCombo ? ' combo' : ''}`;
    el.textContent = `-${amount}`;
    // Scatter a little so a fast combo doesn't stack numbers exactly on top of each other.
    el.style.left = `${46 + (Math.random() * 14 - 7)}%`;
    damageLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 900);
  };

  return {
    playHitSparks: (_position: Vector3, scale = 1) => {
      if (scale >= 1.3) playImpactHeavy(); else playImpactLight();
    },
    shakeCamera: (intensity: number) => doDomShake(intensity),
    spawnDamageNumber: (_position: Vector3, amount: number, isCombo: boolean) => spawnFloatingNumber(amount, isCombo),
    playParryBurst: () => { playPowerUp(); doDomShake(0.5); },
    playBlockFlash: () => { playBack(); },
  };
}
