import { Engine } from '@babylonjs/core';
import { createArena2DScene } from './arena2d/scene2d';
import { createCombat2D } from './arena2d/combat2d';
import type { Team2D } from './arena2d/combat2d';
import { getHudElements } from './arena/hud';
import { createJoystick } from './arena/controls';
import { MOVE_SPEED_2D, STAGE_HALF_WIDTH } from './arena2d/constants2d';
import { loadProfile, getFighterProgress, saveProfile } from './progression/store';
import { computeStatMultipliers, matchCurrencyReward } from './progression/economy';
import { DEFAULT_ARENA_ID } from './arena/arenaThemes';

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

/** Starts a 2D Classic 2v2 round: teamA is the player's duo, teamB is the AI-controlled rival duo. */
export function startArena2D(
  canvas: HTMLCanvasElement, teamA: [string, string], teamB: [string, string],
  arenaId: string = DEFAULT_ARENA_ID,
) {
  stopArena2D();

  const events = new AbortController();
  arenaEvents = events;
  const { signal } = events;

  const activeEngine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, antialias: false });
  engine = activeEngine;

  // Purchased upgrades affect the whole team: use the lead fighter's
  // progress for both team members this round (keeps the shop simple — one
  // upgrade track per fighter you've leveled, not per-slot).
  const profile = loadProfile();
  const progress = getFighterProgress(profile, teamA[0]);
  const stats = computeStatMultipliers(progress);
  const playerMaxHealth = 100 + stats.healthBonus;

  const customPhoto = (teamA[0] === 'CUSTOM' || teamA[1] === 'CUSTOM') ? profile.customFighter?.photoDataUrl : undefined;
  const built = createArena2DScene(activeEngine, teamA, teamB, playerMaxHealth, customPhoto, arenaId);
  scene = built.scene;

  const hud = getHudElements();
  if (!hud) {
    stopArena2D();
    throw new Error('Arena controls are missing from index.html');
  }
  hud.interactButton?.classList.add('hidden'); // hospital props are 3D-mode only
  hud.tagButton?.classList.remove('hidden');
  hud.assistButton?.classList.remove('hidden');
  const benchRow = document.getElementById('bench-row');
  benchRow?.classList.remove('hidden');

  const playerTeam: Team2D = {
    active: built.playerActive, bench: built.playerBench, tagCooldown: 0, assistCooldown: 0,
    baseHealth: playerMaxHealth,
  };
  const rivalTeam: Team2D = {
    active: built.rivalActive, bench: built.rivalBench, tagCooldown: 0, assistCooldown: 0, baseHealth: 100,
  };

  const combat = createCombat2D(playerTeam, rivalTeam, hud, signal, stats, (won) => {
    const reward = matchCurrencyReward(won);
    profile.currency += reward;
    saveProfile(profile);
    return `(+${reward} מטבעות)`;
  });

  // Horizontal movement: reuse the same joystick input as 3D mode, reading
  // only its X axis (classic 2D fighting-game plane movement).
  const moveInput = createJoystick(hud, signal);

  window.addEventListener('resize', () => activeEngine.resize(), { signal });

  activeEngine.runRenderLoop(() => {
    if (!scene || scene.isDisposed) return;
    const dt = Math.min(activeEngine.getDeltaTime() / 1000, 0.05);

    const player = playerTeam.active;
    const canMove = player.stun <= 0 && player.attackAnimation <= 0;
    if (canMove && Math.abs(moveInput.x) > 0.05) {
      const nextX = player.mesh.position.x + moveInput.x * MOVE_SPEED_2D * dt;
      player.mesh.position.x = Math.max(-STAGE_HALF_WIDTH, Math.min(STAGE_HALF_WIDTH, nextX));
    }

    combat.update(dt);
    scene.render();
  });

  activeEngine.resize();
}
