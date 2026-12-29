import { Engine, Scene, Vector3 } from '@babylonjs/core';
import { createArenaScene } from './arena/scene-setup';
import { createFighter, createRival } from './arena/fighters';
import { getHudElements } from './arena/hud';
import { bindCameraLook, createJoystick } from './arena/controls';
import { createMovementController } from './arena/movement';
import { createCombatController } from './arena/combat';

let engine: Engine | null = null;
let scene: Scene | null = null;
let arenaEvents: AbortController | null = null;

export function stopArena() {
  arenaEvents?.abort();
  arenaEvents = null;
  if (engine) engine.stopRenderLoop();
  scene?.dispose();
  engine?.dispose();
  scene = null;
  engine = null;
}

export function startArena(canvas: HTMLCanvasElement, fighterId = 'FK01') {
  stopArena();

  const events = new AbortController();
  arenaEvents = events;
  const { signal } = events;

  const activeEngine = new Engine(canvas, true, {
    preserveDrawingBuffer: false,
    stencil: true,
    antialias: false,
  });
  engine = activeEngine;

  const { scene: activeScene, camera } = createArenaScene(activeEngine);
  scene = activeScene;
  const { mesh: fighter, material: fighterMaterial } = createFighter(activeScene, fighterId);
  const { mesh: rival, material: rivalMaterial } = createRival(activeScene);

  const hud = getHudElements();
  if (!hud) {
    stopArena();
    throw new Error('Arena controls are missing from index.html');
  }

  const moveInput = createJoystick(hud, signal);
  bindCameraLook(canvas, camera, signal);

  const movement = createMovementController(fighter, camera, moveInput, hud.jumpButton, signal);
  const combat = createCombatController(
    { fighter, fighterMaterial, rival, rivalMaterial, hud },
    movement.update,
    movement.reset,
    signal,
  );

  window.addEventListener('resize', () => activeEngine.resize(), { signal });

  activeEngine.runRenderLoop(() => {
    if (activeScene.isDisposed) return;
    const dt = Math.min(activeEngine.getDeltaTime() / 1000, 0.05);

    const roundStillLive = combat.update(dt);
    if (roundStillLive) {
      const cameraTarget = fighter.position.add(new Vector3(0, 0.5, 0));
      camera.target.copyFrom(Vector3.Lerp(camera.target, cameraTarget, Math.min(1, dt * 8)));
    }
    activeScene.render();
  });

  activeEngine.resize();
}
