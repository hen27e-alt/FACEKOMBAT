import { Engine, Scene, Vector3 } from '@babylonjs/core';
import { createArenaScene } from './arena/scene-setup';
import { createFighter, createRival } from './arena/fighters';
import { getHudElements } from './arena/hud';
import { bindCameraLook, createJoystick } from './arena/controls';
import { createMovementController } from './arena/movement';
import { createCombatController } from './arena/combat';
import { createCombatSounds } from './arena/combat-sounds';
import { createNoopCombatVFX } from './arena/combat-vfx';
import { DEFAULT_PHYSICS } from './arena/combat-physics';
import { PROP_CARRY_RADIUS, PROP_HIT_RIVAL_DAMAGE, PROP_HIT_RIVAL_STUN, PROP_PICKUP_RADIUS } from './arena/constants';
import type { ThrowableProp } from './arena/props';
import {
  createArenaProps, findNearbyIdleProp, pickUpProp, resetArenaProps, throwProp, updatePropsAndNpcs,
} from './arena/props';
import { DEFAULT_ARENA_ID } from './arena/arenaThemes';
import { loadProfile, getFighterProgress, saveProfile } from './progression/store';
import { computeStatMultipliers, matchCurrencyReward } from './progression/economy';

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

export function startArena(canvas: HTMLCanvasElement, fighterId = 'FK01', arenaId: string = DEFAULT_ARENA_ID) {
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

  const { scene: activeScene, camera } = createArenaScene(activeEngine, arenaId);
  scene = activeScene;

  const profile = loadProfile();
  const progress = getFighterProgress(profile, fighterId);
  const stats = computeStatMultipliers(progress);

  // Fighters appear instantly (placeholder capsule); FK01 hot-swaps to a
  // real glTF model in the background once it finishes loading (see
  // arena/fighters.ts) so controls stay responsive from frame one. The
  // 'CUSTOM' fighter (face-capture "crazy" character) carries the player's
  // saved photo along.
  const {
    root: fighter, material: fighterMaterial, setMoving, playAttack, playHit, playVictory,
  } = createFighter(
    activeScene, fighterId, fighterId === 'CUSTOM' ? profile.customFighter?.photoDataUrl : undefined,
  );
  const { root: rival, material: rivalMaterial } = createRival(activeScene);

  const hud = getHudElements();
  if (!hud) {
    stopArena();
    throw new Error('Arena controls are missing from index.html');
  }
  hud.tagButton?.classList.add('hidden'); // tag + assist are 2D-mode only
  hud.assistButton?.classList.add('hidden');
  document.getElementById('bench-row')?.classList.add('hidden');

  const moveInput = createJoystick(hud, signal);
  bindCameraLook(canvas, camera, signal);

  const movement = createMovementController(fighter, camera, moveInput, hud.jumpButton, setMoving, signal);
  const combat = createCombatController(
    {
      fighter,
      fighterMaterial,
      rival,
      rivalMaterial,
      hud,
      scene: activeScene,
      camera,
      // Real .mp3 files aren't in the project yet (see combat-sounds.ts) -
      // these stay silently unready and playSafe() no-ops, by design.
      sounds: createCombatSounds(activeScene),
      // No real particle/shake implementation exists yet (see
      // combat-vfx.ts) - a no-op stub keeps every vfx?.___() call safe.
      // world.ts's own existing hitstop-driven camera shake (below, via
      // combat.takeHitstop()) is unaffected either way.
      vfx: createNoopCombatVFX(),
      playAttack,
      playHit,
      playVictory,
    },
    movement.update,
    movement.applyKnockback,
    movement.reset,
    signal,
    stats,
    DEFAULT_PHYSICS,
    DEFAULT_PHYSICS,
    (won) => {
      const reward = matchCurrencyReward(won);
      profile.currency += reward;
      saveProfile(profile);
      return `(+${reward} coins)`;
    },
  );

  // Arena props: throwable set-pieces + bystander NPCs you can fling into
  // each other, themed per arena (see arenaThemes.ts). Purely additive —
  // doesn't touch the attack/block/parry logic.
  const { props: hospitalProps, npcs: patientNpcs } = createArenaProps(activeScene, arenaId);
  let heldProp: ThrowableProp | null = null;

  const updateInteractButton = () => {
    if (!hud.interactButton) return;
    if (heldProp) {
      hud.interactButton.textContent = 'Throw!';
      hud.interactButton.classList.remove('hidden');
    } else if (findNearbyIdleProp(hospitalProps, fighter.position, PROP_PICKUP_RADIUS)) {
      hud.interactButton.textContent = 'Pick up';
      hud.interactButton.classList.remove('hidden');
    } else {
      hud.interactButton.classList.add('hidden');
    }
  };

  hud.interactButton?.addEventListener('click', () => {
    if (heldProp) {
      const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
      const throwOrigin = fighter.position.add(facing.scale(0.9)).add(new Vector3(0, 0.6, 0));
      throwProp(heldProp, throwOrigin, facing);
      heldProp = null;
    } else {
      const nearby = findNearbyIdleProp(hospitalProps, fighter.position, PROP_PICKUP_RADIUS);
      if (nearby) {
        pickUpProp(nearby);
        heldProp = nearby;
      }
    }
    updateInteractButton();
  }, { signal });

  hud.restartButton?.addEventListener('click', () => {
    resetArenaProps(hospitalProps, patientNpcs, arenaId);
    heldProp = null;
    updateInteractButton();
  }, { signal });

  window.addEventListener('resize', () => activeEngine.resize(), { signal });

  // Hitstop (brief freeze on a meaningful hit) + camera shake, scaled by how
  // hard the hit was — makes impacts read as arcade-exaggerated rather than
  // a realistic fighting sim, per the requested "psychotically funny" tone.
  let hitstopTimer = 0;
  let shakeTimer = 0;
  let shakeStrength = 0;
  const SHAKE_DURATION = 0.22;

  activeEngine.runRenderLoop(() => {
    if (activeScene.isDisposed) return;
    const realDt = Math.min(activeEngine.getDeltaTime() / 1000, 0.05);

    let roundStillLive = true;
    if (hitstopTimer > 0) {
      hitstopTimer = Math.max(0, hitstopTimer - realDt);
    } else {
      roundStillLive = combat.update(realDt);

      if (heldProp) {
        const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
        heldProp.root.position.copyFrom(
          fighter.position.add(facing.scale(PROP_CARRY_RADIUS)).add(new Vector3(0, 0.5, 0)),
        );
      } else {
        updateInteractButton();
      }
      const propHitstop = updatePropsAndNpcs(realDt, hospitalProps, patientNpcs, {
        position: rival.position,
        radius: 0.7,
        onHit: (impulse) => combat.applyExternalHitOnRival(impulse, PROP_HIT_RIVAL_STUN, PROP_HIT_RIVAL_DAMAGE),
      });

      const hitstop = Math.max(combat.takeHitstop(), propHitstop);
      if (hitstop > 0) {
        hitstopTimer = hitstop;
        shakeTimer = SHAKE_DURATION;
        shakeStrength = Math.min(0.35, 0.15 + hitstop);
      }
    }

    if (roundStillLive) {
      const cameraTarget = fighter.position.add(new Vector3(0, 0.5, 0));
      camera.target.copyFrom(Vector3.Lerp(camera.target, cameraTarget, Math.min(1, realDt * 8)));
    }
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - realDt);
      const falloff = shakeTimer / SHAKE_DURATION;
      camera.target.x += (Math.random() - 0.5) * shakeStrength * falloff;
      camera.target.y += (Math.random() - 0.5) * shakeStrength * falloff * 0.5;
    }
    activeScene.render();
  });

  activeEngine.resize();
}
