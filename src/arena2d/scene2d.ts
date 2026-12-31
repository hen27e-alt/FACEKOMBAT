import {
  Color3, Engine, FreeCamera, HemisphericLight, MeshBuilder, Scene, StandardMaterial, Vector3,
} from '@babylonjs/core';
import type { EmissiveTarget, FighterHandle } from '../arena/fighters';
import { createFighter } from '../arena/fighters';
import { GROUND_Y_2D, STAGE_HALF_WIDTH } from './constants2d';
import { DEFAULT_ARENA_ID, getArenaTheme } from '../arena/arenaThemes';
import { addAccentLight, dressArena } from '../arena/arenaDressing';
import { createProp2D } from './props2d';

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
  /** Gameplay transform (position/rotation/scaling) — same TransformNode
   * pattern 3D mode uses (arena/fighters.ts), not a bare mesh, so this can
   * carry a real multi-mesh glTF model instead of always being a capsule. */
  mesh: import('@babylonjs/core').TransformNode;
  material: EmissiveTarget;
  handle: FighterHandle;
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

// A real model's canonical "forward" (rotation.y = 0) is +Z, matching 3D
// mode's convention (arena/combat.ts's reset: fighter faces +Z, rival faces
// -Z) — see the facing-vector math in arena/combat.ts/movement.ts. For this
// side-view stage we want that same forward pointing along the X axis
// instead: rotation.y = +PI/2 faces +X, -PI/2 faces -X.
export const FACING_ROTATION_Y: Record<1 | -1, number> = { 1: Math.PI / 2, [-1]: -Math.PI / 2 };

/**
 * Changed (31.12, real-device test — "replace the capsule with a real 3D
 * character"): 2D fighters used to always be a plain colored capsule, even
 * though FK01-FK15 already have real rigged Mixamo models wired up for 3D
 * mode (arena/fighters.ts's createFighter). This reuses that exact same
 * loader (capsule-first, hot-swaps to the real model once it streams in)
 * instead of duplicating capsule-only logic, so 2D gets the same real
 * models 3D already has, with zero new assets needed.
 */
function createFighter2D(
  scene: Scene, id: string, x: number, maxHealth = 100, customPhotoDataUrl?: string,
): Fighter2D {
  const facing: 1 | -1 = x < 0 ? 1 : -1;
  const handle = createFighter(scene, id, customPhotoDataUrl);
  handle.root.position.set(x, GROUND_Y_2D, 0);
  handle.root.rotation.y = FACING_ROTATION_Y[facing];
  return {
    mesh: handle.root, material: handle.material, handle, health: maxHealth, facing, attackCooldown: 0,
    attackAnimation: 0, attackHasHit: false, stun: 0, knockback: 0, hitFlash: 0, verticalVelocity: 0, grounded: true,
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

  const floor = MeshBuilder.CreateGround('arena2d-floor', { width: 20, height: 20 }, scene);
  const floorMaterial = new StandardMaterial('arena2d-floor-mat', scene);
  floorMaterial.diffuseColor = theme.floor.scale(0.35); // darker than the 3D floor so fighters stay readable
  floor.material = floorMaterial;

  // Fixed (31.12, per the user's own design feedback — "replace the black
  // background with a themed 3D arena"): 2D used to render against a flat
  // solid-color sky with nothing behind the stage at all. This reuses the
  // same per-arena set-dressing 3D mode already has (arenaDressing.ts) —
  // the same igloo/rover/counter/goal-frame/etc. geometry, placed a few
  // units behind the fight line (z=5-9) so it reads as a backdrop rather
  // than an obstacle. The 2D ground was widened from 6 to 20 deep to
  // actually reach back far enough to show it under an orthographic camera
  // (no perspective falloff to hide a short floor's edge).
  dressArena(scene, theme);
  addAccentLight(scene, theme);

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
  // z=1.4 (behind the fighters' own z=0 stage line, further from the camera
  // at z=-14) so a fighter clamped all the way to the wall stands in front
  // of it, not inside its collision volume — the wall reads as a visible
  // backdrop boundary, never occludes the fighter standing at the edge.
  [-STAGE_HALF_WIDTH, STAGE_HALF_WIDTH].forEach((x, i) => {
    const wall = MeshBuilder.CreateBox(`arena2d-wall-${i}`, { width: 0.35, height: 6, depth: 2.4 }, scene);
    wall.position.set(x, 2.4, 1.4);
    const wallMaterial = new StandardMaterial(`arena2d-wall-mat-${i}`, scene);
    wallMaterial.diffuseColor = Color3.Lerp(theme.floor, Color3.White(), 0.5);
    wallMaterial.emissiveColor = theme.floor.scale(0.4);
    wallMaterial.alpha = 0.7;
    wall.material = wallMaterial;
  });

  const playerFighter = createFighter2D(scene, playerFighterId, -3, playerMaxHealth, playerCustomPhotoDataUrl);
  const rivalFighter = createFighter2D(scene, rivalFighterId, 3);

  // Interactive throwable object (per the design brief), placed between the
  // two fighters' starting spots.
  const prop = createProp2D(scene);

  return { scene, camera, playerFighter, rivalFighter, prop };
}
