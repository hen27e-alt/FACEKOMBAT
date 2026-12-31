// Interactive throwable objects for 2D Classic, per the design brief
// ("add interactive objects you can throw and hit with"). A simpler,
// 2D-native cousin of 3D's arena/props.ts — that module lays props out
// across a full XZ room (PROP_SPOTS at various x/z) built for 3D free-roam
// movement and rotation-based facing, which doesn't map cleanly onto this
// stage's fixed side-view plane. This keeps the same feel (pick up near an
// idle prop, throw it, it knocks back + damages whoever it hits) with
// straight-line x-axis physics matching the rest of 2D's movement.
import { Color3, MeshBuilder, StandardMaterial, Vector3, type Scene, type Mesh } from '@babylonjs/core';
import { GROUND_Y_2D } from './constants2d';
import type { Fighter2D } from './scene2d';

export type Prop2DState = 'idle' | 'held' | 'thrown';

export interface Prop2D {
  mesh: Mesh;
  material: StandardMaterial;
  state: Prop2DState;
  velocity: Vector3;
  homeX: number;
  heldBy: Fighter2D | null;
}

export const PROP_PICKUP_RADIUS_2D = 1.3;
export const PROP_THROW_SPEED_2D = 10;
export const PROP_THROW_UP_SPEED_2D = 2.2;
export const PROP_HIT_RADIUS_2D = 0.7;
export const PROP_HIT_DAMAGE_2D = 14;
export const PROP_HIT_STUN_2D = 0.5;
export const PROP_HIT_KNOCKBACK_2D = 9;
const PROP_GRAVITY_2D = 16;
const PROP_RESPAWN_DELAY = 1.4;

/** One throwable prop, placed between the two fighters' starting spots so
 * either side has to commit to crossing the stage for it — same tension as
 * 3D's centrally-placed props. */
export function createProp2D(scene: Scene): Prop2D {
  const mesh = MeshBuilder.CreateBox('prop2d-crate', { width: 0.9, height: 0.8, depth: 0.7 }, scene);
  mesh.position.set(0, GROUND_Y_2D - 0.15, 0.6); // slightly off the z=0 fight line so it doesn't visually fight the dressed backdrop
  const material = new StandardMaterial('prop2d-crate-mat', scene);
  material.diffuseColor = new Color3(0.62, 0.42, 0.2);
  material.emissiveColor = Color3.Black();
  mesh.material = material;
  return { mesh, material, state: 'idle', velocity: Vector3.Zero(), homeX: 0, heldBy: null };
}

let respawnTimer = 0;

function resetProp(prop: Prop2D) {
  prop.state = 'idle';
  prop.heldBy = null;
  prop.velocity.setAll(0);
  prop.mesh.position.set(prop.homeX, GROUND_Y_2D - 0.15, 0.6);
  prop.mesh.rotation.set(0, 0, 0);
  prop.mesh.scaling.setAll(1);
}

/** Picks the prop up if idle and within reach of `fighter`; returns true if it changed state. */
export function tryPickUpOrThrow2D(prop: Prop2D, fighter: Fighter2D): 'picked_up' | 'thrown' | null {
  if (prop.state === 'idle' && Math.abs(fighter.mesh.position.x - prop.mesh.position.x) <= PROP_PICKUP_RADIUS_2D) {
    prop.state = 'held';
    prop.heldBy = fighter;
    return 'picked_up';
  }
  if (prop.state === 'held' && prop.heldBy === fighter) {
    prop.state = 'thrown';
    prop.velocity.set(fighter.facing * PROP_THROW_SPEED_2D, PROP_THROW_UP_SPEED_2D, 0);
    prop.heldBy = null;
    return 'thrown';
  }
  return null;
}

/** Advances the prop's physics/lifecycle one frame. Calls `onHit(target, impulseX)`
 * the moment a thrown prop connects with a fighter other than its thrower. */
export function updateProp2D(
  prop: Prop2D, dt: number, player: Fighter2D, rival: Fighter2D,
  onHit: (target: Fighter2D, impulseX: number) => void,
): void {
  if (prop.state === 'held' && prop.heldBy) {
    const carryX = prop.heldBy.mesh.position.x + prop.heldBy.facing * 0.9;
    prop.mesh.position.set(carryX, GROUND_Y_2D + 0.35, 0.4);
    return;
  }
  if (prop.state === 'thrown') {
    prop.velocity.y -= PROP_GRAVITY_2D * dt;
    prop.mesh.position.addInPlace(prop.velocity.scale(dt));
    prop.mesh.rotation.z += dt * prop.velocity.x * 0.6;
    if (prop.mesh.position.y <= GROUND_Y_2D - 0.15) {
      prop.mesh.position.y = GROUND_Y_2D - 0.15;
    }
    for (const target of [player, rival]) {
      if (target.health <= 0) continue;
      if (Math.abs(prop.mesh.position.x - target.mesh.position.x) <= PROP_HIT_RADIUS_2D) {
        onHit(target, Math.sign(prop.velocity.x) || 1);
        respawnTimer = PROP_RESPAWN_DELAY;
        prop.state = 'idle';
        prop.mesh.position.set(1000, -1000, 0); // park off-stage until respawn
        return;
      }
    }
    if (Math.abs(prop.mesh.position.x) > 9) {
      respawnTimer = PROP_RESPAWN_DELAY;
      prop.state = 'idle';
      prop.mesh.position.set(1000, -1000, 0);
    }
    return;
  }
  if (respawnTimer > 0) {
    respawnTimer = Math.max(0, respawnTimer - dt);
    if (respawnTimer === 0) resetProp(prop);
  }
}

export function resetProp2D(prop: Prop2D): void {
  respawnTimer = 0;
  resetProp(prop);
}
