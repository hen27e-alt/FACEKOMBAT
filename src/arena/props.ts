import type { Mesh, TransformNode } from '@babylonjs/core';
import { Color3, MeshBuilder, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import {
  GRAVITY, GROUND_Y, NPC_CHAIN_RADIUS, NPC_CHAIN_TRANSFER, NPC_KNOCKBACK_DECAY, NPC_RADIUS,
  PROP_HIT_KNOCKBACK, PROP_HIT_RIVAL_DAMAGE, PROP_HIT_RIVAL_STUN, PROP_RADIUS,
  PROP_THROW_SPEED, PROP_THROW_UP_SPEED,
} from './constants';
import { ArenaPropDef, DEFAULT_ARENA_ID, getArenaTheme } from './arenaThemes';

export type PropState = 'idle' | 'held' | 'thrown' | 'broken';

// A shared pool of layout spots, one per arena theme's propDefs/npcDefs
// (see arenaThemes.ts) — the shape, label and NPC scale change per arena,
// but position layout and the chain-reaction physics below stay generic.
const PROP_SPOTS: [number, number][] = [[-5.5, -2], [5.5, -2], [0, -5.5], [0, 5.5]];
const NPC_SPOTS: [number, number][] = [[-5.5, -3.6], [5.5, -3.6], [0, 7]];

export interface ThrowableProp {
  root: TransformNode;
  mesh: Mesh;
  material: StandardMaterial;
  radius: number;
  state: PropState;
  velocity: Vector3;
  /** What this prop represents (e.g. "Ice block") — purely descriptive, for future UI/HUD use. */
  label: string;
}

export interface PatientNpc {
  root: TransformNode;
  mesh: Mesh;
  material: StandardMaterial;
  radius: number;
  knockback: Vector3;
  hitFlash: number;
  label: string;
}

function buildPropMesh(scene: Scene, id: string, def: ArenaPropDef): Mesh {
  switch (def.shape) {
    case 'sphere':
      return MeshBuilder.CreateSphere(id, { diameter: 1.1 }, scene);
    case 'cylinder':
      return MeshBuilder.CreateCylinder(id, { height: 1.0, diameter: 0.7 }, scene);
    case 'box':
    default:
      return MeshBuilder.CreateBox(id, { width: 1.6, height: 0.7, depth: 0.9 }, scene);
  }
}

/**
 * Per-arena interactive set-dressing: throwable props + bystander NPCs
 * standing by them, themed per arena (shapes/labels from arenaThemes.ts'
 * propDefs/npcDefs — e.g. ice blocks + polar bears at the North Pole,
 * gurneys + doctors at the hospital). Falls back to a plain box/capsule for
 * any layout spot beyond that arena's defined roster, and the
 * chain-reaction physics below never need to know which arena is active.
 */
export function createArenaProps(
  scene: Scene, arenaId: string = DEFAULT_ARENA_ID,
): { props: ThrowableProp[]; npcs: PatientNpc[] } {
  const theme = getArenaTheme(arenaId);

  const props: ThrowableProp[] = PROP_SPOTS.map(([x, z], i) => {
    const def = theme.propDefs[i];
    const mesh = def ? buildPropMesh(scene, `arena-prop-${i}`, def)
      : MeshBuilder.CreateBox(`arena-prop-${i}`, { width: 1.6, height: 0.7, depth: 0.9 }, scene);
    mesh.position.set(x, 0.35, z);
    const material = new StandardMaterial(`arena-prop-mat-${i}`, scene);
    material.diffuseColor = i % 2 === 0 ? theme.propPrimary : theme.propAccent;
    material.emissiveColor = Color3.Black();
    mesh.material = material;
    return {
      root: mesh, mesh, material, radius: PROP_RADIUS, state: 'idle' as const, velocity: Vector3.Zero(),
      label: def?.labelHe ?? 'אביזר',
    };
  }).filter((_, i) => i < Math.max(theme.propDefs.length, 1));

  const npcs: PatientNpc[] = NPC_SPOTS.map(([x, z], i) => {
    const def = theme.npcDefs[i];
    const scale = def?.scale ?? 1;
    const mesh = MeshBuilder.CreateCapsule(`arena-npc-${i}`, { height: 1.7 * scale, radius: 0.38 * scale }, scene);
    mesh.position.set(x, GROUND_Y, z);
    const material = new StandardMaterial(`arena-npc-mat-${i}`, scene);
    material.diffuseColor = theme.npc;
    material.emissiveColor = Color3.Black();
    mesh.material = material;
    return {
      root: mesh, mesh, material, radius: NPC_RADIUS * scale, knockback: Vector3.Zero(), hitFlash: 0,
      label: def?.labelHe ?? 'עובר אורח',
    };
  }).filter((_, i) => i < Math.max(theme.npcDefs.length, 1));

  return { props, npcs };
}

/** If an idle prop is within pickup range of `origin`, returns it (closest first). */
export function findNearbyIdleProp(
  props: ThrowableProp[], origin: Vector3, pickupRadius: number,
): ThrowableProp | null {
  let nearest: ThrowableProp | null = null;
  let nearestDist = Infinity;
  for (const prop of props) {
    if (prop.state !== 'idle') continue;
    const dist = Vector3.Distance(prop.root.position, origin);
    if (dist <= pickupRadius && dist < nearestDist) {
      nearest = prop;
      nearestDist = dist;
    }
  }
  return nearest;
}

export function pickUpProp(prop: ThrowableProp) {
  prop.state = 'held';
  prop.velocity.setAll(0);
}

/** Launches a held prop forward from `origin` along `facing`. */
export function throwProp(prop: ThrowableProp, origin: Vector3, facing: Vector3) {
  prop.root.position.copyFrom(origin);
  prop.velocity.copyFrom(facing).scaleInPlace(PROP_THROW_SPEED);
  prop.velocity.y = PROP_THROW_UP_SPEED;
  prop.state = 'thrown';
}

function breakProp(prop: ThrowableProp) {
  prop.state = 'broken';
  prop.velocity.setAll(0);
  prop.mesh.scaling.set(1, 0.35, 1);
  prop.material.diffuseColor = new Color3(0.3, 0.26, 0.24);
}

export interface ImpactTarget {
  position: Vector3;
  radius: number;
  onHit: (impulse: Vector3) => void;
}

/**
 * Advances thrown-prop physics and patient-NPC knockback/chain reactions.
 * `rivalTarget` lets a thrown prop also hit the rival fighter (bonus to the
 * step-4 combat system — doesn't conflict with it, just adds mayhem).
 */
/** Returns the hitstop duration (seconds) requested by any impact this frame, or 0. */
export function updatePropsAndNpcs(
  dt: number,
  props: ThrowableProp[],
  npcs: PatientNpc[],
  rivalTarget: ImpactTarget,
): number {
  let hitstop = 0;
  for (const prop of props) {
    if (prop.state !== 'thrown') continue;
    prop.velocity.y -= GRAVITY * dt;
    prop.root.position.addInPlace(prop.velocity.scale(dt));
    prop.mesh.rotation.x += dt * 6;

    let hit = false;
    for (const npc of npcs) {
      if (Vector3.Distance(prop.root.position, npc.root.position) <= prop.radius + npc.radius) {
        npc.knockback.addInPlace(prop.velocity.scale(0.6));
        npc.hitFlash = 0.25;
        hit = true;
        hitstop = Math.max(hitstop, 0.08);
      }
    }
    if (Vector3.Distance(prop.root.position, rivalTarget.position) <= prop.radius + rivalTarget.radius) {
      rivalTarget.onHit(prop.velocity.normalize().scale(PROP_HIT_KNOCKBACK));
      hit = true;
    }
    if (hit) {
      breakProp(prop);
      continue;
    }
    if (prop.root.position.y <= 0.35) {
      prop.root.position.y = 0.35;
      breakProp(prop); // settled on the floor without hitting anything — still wrecked
    }
  }

  for (const npc of npcs) {
    npc.hitFlash = Math.max(0, npc.hitFlash - dt);
    npc.material.emissiveColor = npc.hitFlash > 0 ? new Color3(0.9, 0.5, 0.3) : Color3.Black();
    if (npc.knockback.lengthSquared() > 0.0025) {
      npc.root.position.addInPlace(npc.knockback.scale(dt));
      npc.knockback.scaleInPlace(Math.max(0, 1 - NPC_KNOCKBACK_DECAY * dt));
      // Domino chain: a moving patient slams into a still one, splashing some velocity onward.
      for (const other of npcs) {
        if (other === npc) continue;
        if (Vector3.Distance(npc.root.position, other.root.position) <= NPC_CHAIN_RADIUS
          && other.knockback.lengthSquared() < npc.knockback.lengthSquared()) {
          other.knockback.addInPlace(npc.knockback.scale(NPC_CHAIN_TRANSFER));
          other.hitFlash = 0.25;
          hitstop = Math.max(hitstop, 0.05);
        }
      }
    } else {
      npc.knockback.setAll(0);
    }
  }

  return hitstop;
}

/** Restores all arena props/NPCs to their starting spots (used on round restart). */
export function resetArenaProps(
  props: ThrowableProp[], npcs: PatientNpc[], arenaId: string = DEFAULT_ARENA_ID,
) {
  const theme = getArenaTheme(arenaId);
  props.forEach((prop, i) => {
    const [x, z] = PROP_SPOTS[i] ?? [0, 0];
    prop.root.position.set(x, 0.35, z);
    prop.mesh.rotation.set(0, 0, 0);
    prop.mesh.scaling.set(1, 1, 1);
    prop.material.diffuseColor = i % 2 === 0 ? theme.propPrimary : theme.propAccent;
    prop.velocity.setAll(0);
    prop.state = 'idle';
  });
  npcs.forEach((npc, i) => {
    const [x, z] = NPC_SPOTS[i] ?? [0, 0];
    npc.root.position.set(x, GROUND_Y, z);
    npc.knockback.setAll(0);
    npc.hitFlash = 0;
    npc.material.emissiveColor = Color3.Black();
  });
}

export { PROP_HIT_RIVAL_DAMAGE, PROP_HIT_RIVAL_STUN };
