import {
  Color3, Engine, FreeCamera, HemisphericLight, MeshBuilder, Scene, StandardMaterial, Texture, Vector3,
} from '@babylonjs/core';
import { FIGHTER_PALETTE } from '../arena/fighters';
import { GROUND_Y_2D } from './constants2d';
import { DEFAULT_ARENA_ID, getArenaTheme } from '../arena/arenaThemes';

export interface Fighter2D {
  mesh: import('@babylonjs/core').Mesh;
  material: StandardMaterial;
  health: number;
  facing: 1 | -1;
  attackCooldown: number;
  attackAnimation: number;
  attackHasHit: boolean;
  stun: number;
  knockback: number; // signed x-velocity, decays
  hitFlash: number;
  verticalVelocity: number;
  grounded: boolean;
}

function createFighter2D(
  scene: Scene, id: string, x: number, tint: Color3, maxHealth = 100, customPhotoDataUrl?: string,
): Fighter2D {
  const mesh = MeshBuilder.CreateCapsule(`fighter2d-${id}-${x}`, { height: 1.8, radius: 0.42 }, scene);
  mesh.position.set(x, GROUND_Y_2D, 0);
  const material = new StandardMaterial(`fighter2d-mat-${id}-${x}`, scene);
  material.diffuseColor = tint;
  material.emissiveColor = Color3.Black();
  if (id === 'CUSTOM' && customPhotoDataUrl) {
    // 2D mode has no separate "head" mesh (unlike the 3D crazy-fighter rig
    // in arena/fighters.ts) — the player's own face wraps the whole
    // capsule body instead. Simpler, still reads as "crazy".
    material.diffuseTexture = new Texture(customPhotoDataUrl, scene);
    material.specularColor = Color3.Black();
  }
  mesh.material = material;
  return {
    mesh, material, health: maxHealth, facing: x < 0 ? 1 : -1, attackCooldown: 0, attackAnimation: 0,
    attackHasHit: false, stun: 0, knockback: 0, hitFlash: 0, verticalVelocity: 0, grounded: true,
  };
}

/**
 * Builds the flat side-view stage and the 4 fighters (2 per team, on a
 * shared X line). `playerMaxHealth` lets the player's own purchased
 * "vitality" upgrades raise their team's max health above the rival's 100.
 */
export function createArena2DScene(
  engine: Engine,
  teamA: [string, string],
  teamB: [string, string],
  playerMaxHealth = 100,
  playerCustomPhotoDataUrl?: string,
  arenaId: string = DEFAULT_ARENA_ID,
) {
  const theme = getArenaTheme(arenaId);
  const scene = new Scene(engine);
  scene.clearColor = theme.sky.toColor4(1);

  // Orthographic side camera: a classic 2D fighting-game "stage line" view.
  const camera = new FreeCamera('side-camera', new Vector3(0, 2.4, -14), scene);
  camera.setTarget(new Vector3(0, 1.2, 0));
  camera.mode = FreeCamera.ORTHOGRAPHIC_CAMERA;
  const halfHeight = 5.5;
  const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
  camera.orthoTop = halfHeight;
  camera.orthoBottom = -halfHeight;
  camera.orthoLeft = -halfHeight * aspect;
  camera.orthoRight = halfHeight * aspect;

  new HemisphericLight('arena2d-light', new Vector3(0, 1, 0), scene).intensity = 1;

  const floor = MeshBuilder.CreateGround('arena2d-floor', { width: 20, height: 6 }, scene);
  const floorMaterial = new StandardMaterial('arena2d-floor-mat', scene);
  floorMaterial.diffuseColor = theme.floor.scale(0.35); // darker than the 3D floor so fighters stay readable
  floor.material = floorMaterial;

  const playerActive = createFighter2D(
    scene, teamA[0], -3, FIGHTER_PALETTE[teamA[0]] ?? new Color3(0.8, 0.2, 0.3), playerMaxHealth,
    playerCustomPhotoDataUrl,
  );
  const playerBench = createFighter2D(
    scene, teamA[1], -4.6, FIGHTER_PALETTE[teamA[1]] ?? new Color3(0.8, 0.5, 0.3), playerMaxHealth,
    playerCustomPhotoDataUrl,
  );
  const rivalActive = createFighter2D(scene, teamB[0], 3, FIGHTER_PALETTE[teamB[0]] ?? new Color3(0.2, 0.3, 0.8));
  const rivalBench = createFighter2D(scene, teamB[1], 4.6, FIGHTER_PALETTE[teamB[1]] ?? new Color3(0.3, 0.5, 0.8));
  playerBench.mesh.scaling.setAll(0.82);
  rivalBench.mesh.scaling.setAll(0.82);
  // Fixed (31.12, real-device test): the bench partner mirrors the active
  // fighter's every movement 1:1 (see combat2d.ts's updateTeamPhysics call,
  // a fixed trailing offset) so it stays in formation, ready to tag in.
  // With only an 18% size difference between them, that made it look like
  // the joystick was moving two fully-controlled characters at once
  // ("I control 2, not 1"). Dimming the bench fighter is a much stronger,
  // more standard "this one isn't who you're playing" signal, without
  // touching the tag-team following behavior itself.
  playerBench.material.alpha = 0.5;
  rivalBench.material.alpha = 0.5;

  return { scene, camera, playerActive, playerBench, rivalActive, rivalBench };
}
