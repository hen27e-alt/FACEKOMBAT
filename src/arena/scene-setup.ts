import {
  ArcRotateCamera, Color3, Engine, HemisphericLight, MeshBuilder,
  Scene, StandardMaterial, Vector3,
} from '@babylonjs/core';
import { ARENA_THEMES, DEFAULT_ARENA_ID, getArenaTheme } from './arenaThemes';
import type { ArenaTheme } from './arenaThemes';
import { addAccentLight, createFloorTexture, dressArena } from './arenaDressing';

/**
 * Builds the static arena environment for the given theme: scene
 * background, camera, light, floor, ring and the ring of blockout props
 * around the edge. Contains no fighter/combat/input logic. Defaults to the
 * hospital theme so existing callers keep working unchanged.
 */
export function createArenaScene(engine: Engine, arenaId: string = DEFAULT_ARENA_ID) {
  const theme = getArenaTheme(arenaId);
  const scene = new Scene(engine);
  scene.clearColor = theme.sky.toColor4(1);

  const camera = new ArcRotateCamera(
    'local-player-camera', -Math.PI / 2, 1.08, 13,
    new Vector3(0, 1, 0), scene,
  );
  camera.lowerRadiusLimit = 7;
  camera.upperRadiusLimit = 19;
  camera.lowerBetaLimit = 0.55;
  camera.upperBetaLimit = 1.4;
  camera.panningSensibility = 0;

  new HemisphericLight('arena-light', new Vector3(0, 1, 0), scene).intensity = 0.95;

  const floor = MeshBuilder.CreateGround('arena-floor', { width: 24, height: 24 }, scene);
  const floorMaterial = new StandardMaterial('floor-mat', scene);
  floorMaterial.diffuseColor = theme.floor;
  floorMaterial.diffuseTexture = createFloorTexture(scene, theme);
  floor.material = floorMaterial;

  const ring = MeshBuilder.CreateTorus('arena-ring', {
    diameter: 17, thickness: 0.12, tessellation: 96,
  }, scene);
  ring.position.y = 0.08;
  const ringMaterial = new StandardMaterial('ring-mat', scene);
  ringMaterial.emissiveColor = theme.ring;
  ring.material = ringMaterial;

  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8;
    const prop = MeshBuilder.CreateBox(`blockout-prop-${i}`, { size: 1.1 }, scene);
    prop.position.set(Math.cos(angle) * 8, 0.55, Math.sin(angle) * 8);
    const material = new StandardMaterial(`prop-mat-${i}`, scene);
    material.diffuseColor = theme.blockout;
    prop.material = material;
  }

  dressArena(scene, theme);
  addAccentLight(scene, theme);

  return { scene, camera, theme };
}

export { ARENA_THEMES, DEFAULT_ARENA_ID };
export type { ArenaTheme };
