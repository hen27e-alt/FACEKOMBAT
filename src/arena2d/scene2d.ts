import {
  Color3, Engine, FreeCamera, HemisphericLight, MeshBuilder, Scene, StandardMaterial, Texture, Vector3,
} from '@babylonjs/core';
import { FIGHTER_PALETTE } from '../arena/fighters';
import { GROUND_Y_2D, STAGE_HALF_WIDTH } from './constants2d';
import { DEFAULT_ARENA_ID, getArenaTheme } from '../arena/arenaThemes';

/**
 * Recomputes the orthographic camera's visible width/height from the
 * engine's CURRENT render size. Must be called again after every
 * `engine.resize()` (orientation change, window resize) — Babylon does not
 * recompute `orthoLeft`/`orthoRight` on its own, they're fixed values.
 */
export function updateOrthoBounds(camera: FreeCamera, engine: Engine) {
  const halfHeight = 5.5;
  const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
  camera.orthoTop = halfHeight;
  camera.orthoBottom = -halfHeight;
  camera.orthoLeft = -halfHeight * aspect;
  camera.orthoRight = halfHeight * aspect;
}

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
 * Builds the flat side-view stage and the 2 fighters (one each, on a shared
 * X line) for a classic 1v1 round. `playerMaxHealth` lets the player's own
 * purchased "vitality" upgrades raise their max health above the rival's
 * 100.
 *
 * Changed (31.12, per the user's own request): 2D mode used to be a 2v2
 * tag-team format (each side had a bench partner that followed the active
 * fighter and could be tagged in) — real-device testing found this
 * confusing ("I control 2, not 1"), and the user asked for a plain classic
 * 1v1 arcade fight instead. See docs/DESIGN_NOTES.md for the removed
 * tag/assist mechanic if it's ever wanted back.
 */
export function createArena2DScene(
  engine: Engine,
  playerFighterId: string,
  rivalFighterId: string,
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
  updateOrthoBounds(camera, engine);

  new HemisphericLight('arena2d-light', new Vector3(0, 1, 0), scene).intensity = 1;

  const floor = MeshBuilder.CreateGround('arena2d-floor', { width: 20, height: 6 }, scene);
  const floorMaterial = new StandardMaterial('arena2d-floor-mat', scene);
  floorMaterial.diffuseColor = theme.floor.scale(0.35); // darker than the 3D floor so fighters stay readable
  floor.material = floorMaterial;

  // Fixed (31.12, real-device test): the stage has a hard movement clamp at
  // +/-STAGE_HALF_WIDTH (combat2d.ts), but with nothing there to see, a
  // fighter walking into it just silently stops with no wall to explain why
  // — and if the camera's own view is narrower than the stage (see
  // updateOrthoBounds below, previously computed once from a stale aspect
  // ratio before the canvas had its final size), a fighter could walk clean
  // off-camera while still "on the stage" logically, making it look like
  // the game had no boundaries at all ("the character leaves the frame,
  // like there are no walls"). These two translucent barriers are a real,
  // visible wall at the exact clamp boundary, so what you see matches what
  // movement actually allows.
  [-STAGE_HALF_WIDTH, STAGE_HALF_WIDTH].forEach((x, i) => {
    const wall = MeshBuilder.CreateBox(`arena2d-wall-${i}`, { width: 0.35, height: 6, depth: 2.4 }, scene);
    wall.position.set(x, 2.4, 0);
    const wallMaterial = new StandardMaterial(`arena2d-wall-mat-${i}`, scene);
    wallMaterial.diffuseColor = Color3.Lerp(theme.floor, Color3.White(), 0.5);
    wallMaterial.emissiveColor = theme.floor.scale(0.4);
    wallMaterial.alpha = 0.7;
    wall.material = wallMaterial;
  });

  const playerFighter = createFighter2D(
    scene, playerFighterId, -3, FIGHTER_PALETTE[playerFighterId] ?? new Color3(0.8, 0.2, 0.3), playerMaxHealth,
    playerCustomPhotoDataUrl,
  );
  const rivalFighter = createFighter2D(scene, rivalFighterId, 3, FIGHTER_PALETTE[rivalFighterId] ?? new Color3(0.2, 0.3, 0.8));

  return { scene, camera, playerFighter, rivalFighter };
}
