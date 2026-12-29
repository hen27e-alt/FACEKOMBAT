import {
  ArcRotateCamera, Color3, Engine, HemisphericLight, MeshBuilder,
  Scene, StandardMaterial, Vector3,
} from '@babylonjs/core';

/**
 * Builds the static training-arena environment: scene background, camera,
 * light, floor, ring and the ring of blockout props around the edge.
 * Contains no fighter/combat/input logic.
 */
export function createArenaScene(engine: Engine) {
  const scene = new Scene(engine);
  scene.clearColor = new Color3(0.025, 0.025, 0.04).toColor4(1);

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
  floorMaterial.diffuseColor = new Color3(0.12, 0.12, 0.16);
  floor.material = floorMaterial;

  const ring = MeshBuilder.CreateTorus('arena-ring', {
    diameter: 17, thickness: 0.12, tessellation: 96,
  }, scene);
  ring.position.y = 0.08;
  const ringMaterial = new StandardMaterial('ring-mat', scene);
  ringMaterial.emissiveColor = new Color3(0.9, 0.04, 0.1);
  ring.material = ringMaterial;

  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8;
    const prop = MeshBuilder.CreateBox(`blockout-prop-${i}`, { size: 1.1 }, scene);
    prop.position.set(Math.cos(angle) * 8, 0.55, Math.sin(angle) * 8);
    const material = new StandardMaterial(`prop-mat-${i}`, scene);
    material.diffuseColor = new Color3(0.2, 0.18, 0.2);
    prop.material = material;
  }

  return { scene, camera };
}
