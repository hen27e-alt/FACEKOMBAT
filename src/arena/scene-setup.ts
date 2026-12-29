import {
  ArcRotateCamera, Color3, Engine, HemisphericLight, MeshBuilder,
  PBRMaterial, Scene, Vector3,
} from '@babylonjs/core';
import { ARENA_THEMES, DEFAULT_ARENA_ID, getArenaTheme } from './arenaThemes';
import type { ArenaTheme } from './arenaThemes';
import { addAccentLight, createFloorTexture, dressArena } from './arenaDressing';
import { applyArenaPostProcessing } from './postProcessing';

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
  const floorMaterial = new PBRMaterial('floor-mat', scene);
  floorMaterial.albedoColor = theme.floor;
  floorMaterial.albedoTexture = createFloorTexture(scene, theme);
  floorMaterial.roughness = theme.floorRoughness;
  floorMaterial.metallic = theme.floorMetallic;
  floor.material = floorMaterial;

  const ring = MeshBuilder.CreateTorus('arena-ring', {
    diameter: 17, thickness: 0.12, tessellation: 96,
  }, scene);
  ring.position.y = 0.08;
  const ringMaterial = new PBRMaterial('ring-mat', scene);
  ringMaterial.albedoColor = theme.ring.scale(0.3);
  ringMaterial.emissiveColor = theme.ring;
  ringMaterial.roughness = 0.35;
  ringMaterial.metallic = 0.2;
  ring.material = ringMaterial;

  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8;
    const prop = MeshBuilder.CreateBox(`blockout-prop-${i}`, { size: 1.1 }, scene);
    prop.position.set(Math.cos(angle) * 8, 0.55, Math.sin(angle) * 8);
    const material = new PBRMaterial(`prop-mat-${i}`, scene);
    material.albedoColor = theme.blockout;
    material.roughness = 0.7;
    material.metallic = 0.05;
    prop.material = material;
  }

  dressArena(scene, theme);
  addAccentLight(scene, theme);
  applyArenaPostProcessing(scene, camera, theme);

  return { scene, camera, theme };
}

export { ARENA_THEMES, DEFAULT_ARENA_ID };
export type { ArenaTheme };
