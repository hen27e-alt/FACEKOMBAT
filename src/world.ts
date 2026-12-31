import { Engine, Scene, Vector3 } from '@babylonjs/core';
import { createArenaScene } from './arena/scene-setup';
import { createFighter, createRival } from './arena/fighters';
import { getHudElements } from './arena/hud';
import { bindCameraLook, createJoystick } from './arena/controls';
import { createMovementController } from './arena/movement';
import { createCombatController } from './arena/combat';
import { createCombatSounds } from './arena/combat-sounds';
import { createLiveCombatVFX } from './arena/combat-vfx-live';
import { DEFAULT_PHYSICS } from './arena/combat-physics';
import { physicsForFighter } from './arena/fighter-physics';
import { PROP_CARRY_RADIUS, PROP_HIT_RIVAL_DAMAGE, PROP_HIT_RIVAL_STUN, PROP_PICKUP_RADIUS } from './arena/constants';
import { getChaosState, resetChaos, rollChaos } from './arena/chaos';
import { createMeteorSystem, type MeteorSystem } from './arena/meteors';
import type { ThrowableProp } from './arena/props';
import {
  createArenaProps, findNearbyIdleProp, pickUpProp, resetArenaProps, throwProp, updatePropsAndNpcs,
} from './arena/props';
import { DEFAULT_ARENA_ID } from './arena/arenaThemes';
import { loadProfile, getFighterProgress, saveProfile, addMatchToMastery, recordMatchOutcome } from './progression/store';
import { computeStatMultipliers, matchCurrencyReward } from './progression/economy';
import { computeStyleScore, styleRank, styleAnnouncerLine } from './progression/style';
import { recordMatchForMissions } from './progression/missions';
import { announce, announceChaosModifiers, STREAK_LINE } from './announcer';
import { playKoSting } from './audio/sfx';

let engine: Engine | null = null;
let scene: Scene | null = null;
let arenaEvents: AbortController | null = null;
let activeMeteors: MeteorSystem | null = null;

export function stopArena() {
  arenaEvents?.abort();
  arenaEvents = null;
  if (engine) engine.stopRenderLoop();
  scene?.dispose();
  engine?.dispose();
  scene = null;
  engine = null;
  activeMeteors?.dispose();
  activeMeteors = null;
  resetChaos();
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

  // Moon Arena only — Meteor Chaos (src/arena/meteors.ts): shake the phone
  // hard enough and meteors rain down for a few seconds. Completely absent
  // (not even constructed) in every other arena.
  activeMeteors = arenaId === 'MOON' ? createMeteorSystem(activeScene) : null;
  activeMeteors?.requestMotionPermissionIfNeeded();

  const profile = loadProfile();
  const progress = getFighterProgress(profile, fighterId);
  const stats = computeStatMultipliers(progress);

  // Chaos / Party Mode (src/arena/chaos.ts): only rolls modifiers when the
  // player has turned Chaos Mode on in Settings. Announced right away so the
  // player knows what they're walking into.
  const chaosRolled = rollChaos(profile.settings.chaosMode);
  if (chaosRolled.length > 0) announceChaosModifiers(chaosRolled.map(m => m.announce));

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

  // Per-fighter physics (weight/moveSpeed/jumpSpeed) from the brawler/
  // speedster/tank archetypes already defined in fighters-extended.json —
  // see fighter-physics.ts for the id->archetype mapping. The training
  // rival is always a fixed generic dummy with no fighter identity (see
  // createRival above), so it keeps DEFAULT_PHYSICS rather than resolving
  // to an archetype.
  const playerPhysics = physicsForFighter(fighterId);
  const rivalPhysics = DEFAULT_PHYSICS;

  // Big Heads chaos modifier: no head-bone rig exists yet to scale just the
  // head (placeholder capsules / hot-swapped glTF models), so this scales
  // the whole fighter — an honest approximation, not a 1:1 "big head".
  const chaosScale = getChaosState().scaleMul;
  if (chaosScale !== 1) {
    fighter.scaling.scaleInPlace(chaosScale);
    rival.scaling.scaleInPlace(chaosScale);
  }

  const hud = getHudElements();
  if (!hud) {
    stopArena();
    throw new Error('Arena controls are missing from index.html');
  }
  hud.tagButton?.classList.add('hidden'); // tag + assist are unused now (2D dropped its tag-team mechanic; see world2d.ts)
  hud.assistButton?.classList.add('hidden');
  document.getElementById('bench-row')?.classList.add('hidden');
  // Fixed (31.12): world2d.ts now hides dash/special for its own matches
  // (they were previously visible but dead there); re-show them here so a
  // 3D match started right after a 2D one doesn't inherit that hidden state.
  hud.dashButton?.classList.remove('hidden');
  hud.specialButton?.classList.remove('hidden');

  const moveInput = createJoystick(hud, signal);
  bindCameraLook(canvas, camera, signal);

  const movement = createMovementController(
    fighter, camera, moveInput, hud.jumpButton, setMoving, signal, playerPhysics,
  );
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
      // Real procedural sound (src/audio/sfx.ts) + DOM-level juice (damage
      // numbers, a screen-shake independent of the Babylon camera shake
      // below) — see combat-vfx-live.ts. Respects the Settings menu.
      vfx: createLiveCombatVFX({
        screenShake: profile.settings.screenShake,
        reduceFlashing: profile.settings.reduceFlashing,
      }),
      playAttack,
      playHit,
      playVictory,
    },
    movement.update,
    movement.applyKnockback,
    movement.reset,
    signal,
    stats,
    playerPhysics,
    rivalPhysics,
    ({ won, stats: matchStats, elapsedMs }) => {
      const reward = matchCurrencyReward(won);
      profile.currency += reward;

      const styleScore = computeStyleScore(matchStats);
      const mastery = addMatchToMastery(profile, fighterId, won, matchStats.finisherDamage, styleScore);
      const outcome = recordMatchOutcome(profile, won, styleScore, won ? elapsedMs : null);
      const { completed: completedMissions, coinsEarned: missionCoins } = recordMatchForMissions(
        profile, matchStats, styleScore, matchStats.maxComboHits,
      );
      saveProfile(profile);

      playKoSting();
      if (outcome.newBestStreak && outcome.streak >= 3) announce(STREAK_LINE);
      announce(styleAnnouncerLine(styleScore));
      if (completedMissions.length > 0) {
        announce(`Mission complete! ${completedMissions.length > 1 ? 'Daily missions' : completedMissions[0].flavor}`);
      }

      const rank = styleRank(styleScore);
      const bits = [
        `(+${reward} coins)`,
        `Style: ${styleScore} — "${rank}"`,
        `Fighter level ${Math.min(10, 1 + Math.floor(mastery.xp / 150))}`,
      ];
      // Mission coins aren't auto-granted anymore — claimed from the Missions
      // Board — so this is a "go collect it" nudge, not an amount already paid.
      if (missionCoins > 0) bits.push(`+${missionCoins} mission coins ready to claim`);
      if (outcome.newBestStyle) bits.push('New best Style score!');
      if (outcome.newBestStreak) bits.push(`${outcome.streak}-win streak!`);
      return bits.join(' · ');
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

      activeMeteors?.update(realDt, [
        { position: fighter.position, radius: 0.7, onHit: (impulse, dmg) => combat.applyExternalHitOnPlayer(impulse, dmg) },
        { position: rival.position, radius: 0.7, onHit: (impulse, dmg) => combat.applyExternalHitOnRival(impulse, 0.4, dmg) },
      ]);

      const hitstop = Math.max(combat.takeHitstop(), propHitstop);
      if (hitstop > 0) {
        hitstopTimer = hitstop;
        shakeTimer = SHAKE_DURATION;
        shakeStrength = profile.settings.screenShake ? Math.min(0.35, 0.15 + hitstop) : 0;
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
