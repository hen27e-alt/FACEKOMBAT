import { Engine } from '@babylonjs/core';
import { createArena2DScene, updateOrthoBounds } from './arena2d/scene2d';
import { createCombat2D } from './arena2d/combat2d';
import { getHudElements } from './arena/hud';
import { createJoystick } from './arena/controls';
import { MOVE_SPEED_2D, STAGE_HALF_WIDTH } from './arena2d/constants2d';
import { loadProfile, getFighterProgress, saveProfile } from './progression/store';
import { computeStatMultipliers, matchCurrencyReward } from './progression/economy';
import { DEFAULT_ARENA_ID } from './arena/arenaThemes';
import { createLiveCombatVFX } from './arena/combat-vfx-live';

let engine: Engine | null = null;
let scene: import('@babylonjs/core').Scene | null = null;
let arenaEvents: AbortController | null = null;

export function stopArena2D() {
  arenaEvents?.abort();
  arenaEvents = null;
  if (engine) engine.stopRenderLoop();
  scene?.dispose();
  engine?.dispose();
  scene = null;
  engine = null;
}

/**
 * Starts a 2D Classic 1v1 round: playerFighterId vs an AI-controlled
 * rivalFighterId.
 *
 * Changed (31.12, per the user's own request): this used to be a 2v2
 * tag-team format (teamA/teamB duos, a bench partner each, Tag/Assist
 * buttons) — real-device testing found that confusing ("I control 2, not
 * 1"), and the user asked for a plain classic 1v1 arcade fight instead.
 */
export function startArena2D(
  canvas: HTMLCanvasElement, playerFighterId: string, rivalFighterId: string,
  arenaId: string = DEFAULT_ARENA_ID,
) {
  stopArena2D();

  const events = new AbortController();
  arenaEvents = events;
  const { signal } = events;

  const activeEngine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, antialias: false });
  engine = activeEngine;
  // Fixed (31.12, real-device test): the orthographic camera's visible
  // width is computed once from the canvas's render size at scene-creation
  // time (scene2d.ts's updateOrthoBounds). If that happens before the
  // canvas has settled into its final on-screen size, the camera's visible
  // area can end up narrower than the stage itself — a fighter clamped to
  // the stage's real bounds could then walk clean off-camera and vanish,
  // looking like the arena had no walls at all. Resizing the engine here,
  // before the scene/camera are built, makes sure the render size (and so
  // the camera bounds computed from it) matches the canvas's real size.
  activeEngine.resize();

  const profile = loadProfile();
  const progress = getFighterProgress(profile, playerFighterId);
  const stats = computeStatMultipliers(progress);
  const playerMaxHealth = 100 + stats.healthBonus;
  const rivalMaxHealth = 100;

  const customPhoto = playerFighterId === 'CUSTOM' ? profile.customFighter?.photoDataUrl : undefined;
  const built = createArena2DScene(activeEngine, playerFighterId, rivalFighterId, playerMaxHealth, customPhoto, arenaId);
  scene = built.scene;

  const hud = getHudElements();
  if (!hud) {
    stopArena2D();
    throw new Error('Arena controls are missing from index.html');
  }
  // Fixed (31.12): dash/special (3D-only moves, never wired by
  // combat2d.ts) used to stay visible and tappable but completely dead
  // during a 2D match. Tag/assist/bench-row are no longer unhidden at all
  // now that 2D is a plain 1v1 (left at their default "hidden" from
  // index.html). Interact IS now wired for 2D's own throwable prop (see
  // createProp2D/props2d.ts) — shown and relabeled for this mode rather
  // than left hidden like the true 3D-only buttons above.
  hud.interactButton?.classList.remove('hidden');
  if (hud.interactButton) hud.interactButton.textContent = 'Pick up';
  hud.dashButton?.classList.add('hidden');
  hud.specialButton?.classList.add('hidden');

  // Real procedural sound + DOM-level juice (floating damage numbers, a
  // screen-shake that targets #game-screen via CSS — no Babylon-camera
  // dependency, so it works the same for this orthographic 2D stage as it
  // does for 3D's free camera). Same module 3D mode already uses
  // (world.ts), added here per the user's own request for hitstop + screen
  // shake on every hit.
  const vfx = createLiveCombatVFX({
    screenShake: profile.settings.screenShake,
    reduceFlashing: profile.settings.reduceFlashing,
  });

  const combat = createCombat2D(built.playerFighter, built.rivalFighter, playerMaxHealth, rivalMaxHealth, hud, signal, stats, (won) => {
    const reward = matchCurrencyReward(won);
    profile.currency += reward;
    saveProfile(profile);
    return `(+${reward} coins)`;
  }, vfx, built.prop);

  // Horizontal movement: reuse the same joystick input as 3D mode, reading
  // only its X axis (classic 2D fighting-game plane movement).
  const moveInput = createJoystick(hud, signal);

  window.addEventListener('resize', () => {
    activeEngine.resize();
    updateOrthoBounds(built.camera, activeEngine);
  }, { signal });

  // Hitstop: same pattern as 3D mode's startArena (world.ts) — a brief
  // total freeze of movement/combat updates on every real hit, requested by
  // combat2d.ts and read once per frame here, so an impact reads as a real
  // stop-motion punch instead of damage just silently ticking down.
  let hitstopTimer = 0;

  activeEngine.runRenderLoop(() => {
    if (!scene || scene.isDisposed) return;
    const dt = Math.min(activeEngine.getDeltaTime() / 1000, 0.05);

    if (hitstopTimer > 0) {
      hitstopTimer = Math.max(0, hitstopTimer - dt);
    } else {
      const player = built.playerFighter;
      const canMove = player.stun <= 0 && player.attackAnimation <= 0;
      const isMoving = canMove && Math.abs(moveInput.x) > 0.05;
      if (isMoving) {
        const nextX = player.mesh.position.x + moveInput.x * MOVE_SPEED_2D * dt;
        player.mesh.position.x = Math.max(-STAGE_HALF_WIDTH, Math.min(STAGE_HALF_WIDTH, nextX));
      }
      player.handle.setMoving(isMoving);

      combat.update(dt);
      const hitstop = combat.takeHitstop();
      if (hitstop > 0) hitstopTimer = hitstop;

      if (hud.interactButton) {
        hud.interactButton.textContent = built.prop.state === 'held' ? 'Throw' : 'Pick up';
      }
    }
    scene.render();
  });

  activeEngine.resize();
  updateOrthoBounds(built.camera, activeEngine);
}
