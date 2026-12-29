import { Color3, MeshBuilder, Scene, StandardMaterial } from '@babylonjs/core';
import { GROUND_Y } from './constants';

/**
 * Placeholder blockout palette: all 15 Pilot fighters currently share the
 * same capsule mesh and differ only by material color. This is a stand-in
 * until real rigged/animated character models exist (roadmap step 3).
 */
export const FIGHTER_PALETTE: Record<string, Color3> = {
  FK01: new Color3(0.75, 0.06, 0.12),
  FK02: new Color3(0.08, 0.52, 0.78),
  FK03: new Color3(0.18, 0.62, 0.28),
  FK04: new Color3(0.62, 0.28, 0.78),
  FK05: new Color3(0.88, 0.52, 0.08),
  FK06: new Color3(0.08, 0.62, 0.58),
  FK07: new Color3(0.72, 0.72, 0.78),
  FK08: new Color3(0.32, 0.18, 0.12),
  FK09: new Color3(0.82, 0.28, 0.42),
  FK10: new Color3(0.28, 0.38, 0.82),
  FK11: new Color3(0.58, 0.58, 0.12),
  FK12: new Color3(0.18, 0.18, 0.2),
  FK13: new Color3(0.52, 0.12, 0.18),
  FK14: new Color3(0.12, 0.48, 0.42),
  FK15: new Color3(0.68, 0.42, 0.22),
};

export function createFighter(scene: Scene, fighterId: string) {
  const mesh = MeshBuilder.CreateCapsule('pilot-fighter', { height: 2.2, radius: 0.48 }, scene);
  mesh.position.y = GROUND_Y;
  const material = new StandardMaterial('fighter-mat', scene);
  material.diffuseColor = FIGHTER_PALETTE[fighterId] ?? FIGHTER_PALETTE.FK01;
  mesh.material = material;
  return { mesh, material };
}

export function createRival(scene: Scene) {
  const mesh = MeshBuilder.CreateCapsule('training-rival', { height: 2.2, radius: 0.48 }, scene);
  mesh.position.set(0, GROUND_Y, 3.2);
  const material = new StandardMaterial('rival-mat', scene);
  material.diffuseColor = new Color3(0.08, 0.28, 0.8);
  mesh.material = material;
  return { mesh, material };
}
