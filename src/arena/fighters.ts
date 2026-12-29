import {
  Color3, MeshBuilder, Scene, SceneLoader, StandardMaterial, TransformNode,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { GROUND_Y } from './constants';

/**
 * Placeholder blockout palette: fighters other than FK01 still share the
 * same capsule mesh and differ only by material color. This is a stand-in
 * until real rigged/animated character models exist for the whole roster.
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

/** Anything combat.ts can tint for the hit-flash effect. */
export interface EmissiveTarget {
  emissiveColor: Color3;
}

export interface FighterHandle {
  /** Gameplay transform: combat/movement code reads/writes this, never the visual mesh directly. */
  root: TransformNode;
  material: EmissiveTarget;
  /** No-op for placeholder capsules; drives the walk-cycle for real models. */
  setMoving: (moving: boolean) => void;
}

/** Combines several real materials behind one `.emissiveColor` setter, so the
 * hit-flash effect can tint every submesh of a multi-material glTF import
 * exactly like it tints a single StandardMaterial. Targets can be swapped
 * out later (see createFk01Fighter) once a background asset load resolves. */
class EmissiveGroup implements EmissiveTarget {
  private targets: EmissiveTarget[];

  constructor(targets: EmissiveTarget[]) {
    this.targets = targets;
  }

  setTargets(targets: EmissiveTarget[]) {
    this.targets = targets;
  }

  get emissiveColor(): Color3 {
    return this.targets[0]?.emissiveColor ?? Color3.Black();
  }

  set emissiveColor(color: Color3) {
    this.targets.forEach((target) => { target.emissiveColor = color; });
  }
}

function createCapsuleVisual(scene: Scene, name: string, color: Color3) {
  const mesh = MeshBuilder.CreateCapsule(name, { height: 2.2, radius: 0.48 }, scene);
  const material = new StandardMaterial(`${name}-mat`, scene);
  material.diffuseColor = color;
  mesh.material = material;
  return mesh;
}

function createCapsuleFighter(scene: Scene, name: string, color: Color3): FighterHandle {
  const root = new TransformNode(`${name}-root`, scene);
  const mesh = createCapsuleVisual(scene, name, color);
  mesh.parent = root;
  return { root, material: mesh.material as unknown as EmissiveTarget, setMoving: () => {} };
}

/**
 * Background-loads a real skinned + animated glTF model as a technical
 * proof that the import -> skeleton -> AnimationGroup pipeline works end to
 * end (roadmap step 3). See public/models/fighters/CREDITS.md: this is a
 * licensed placeholder asset, NOT final FACE KOMBAT character art.
 *
 * Not visually verified in a real browser in this session (no headless
 * Chromium available here) — only typecheck/build were run. Check the
 * model's facing direction and scale on a real device and adjust the
 * offsets below if it looks wrong.
 */
async function loadGltfVisual(scene: Scene, fileName: string) {
  const result = await SceneLoader.ImportMeshAsync('', '/models/fighters/', fileName, scene);
  const visualRoot = result.meshes[0];
  // The sample model's origin sits at its feet, while the fighter's `root`
  // is the gameplay position (its center, matching the old capsule's
  // convention of position.y = GROUND_Y). Offset the visual mesh down so
  // the feet still meet the floor once parented under that root.
  visualRoot.position.set(0, -GROUND_Y, 0);
  visualRoot.scaling.setAll(1.2);
  visualRoot.rotation.y = Math.PI;

  const materials: EmissiveTarget[] = [];
  result.meshes.forEach((mesh) => {
    if (mesh.material && 'emissiveColor' in mesh.material) {
      materials.push(mesh.material as unknown as EmissiveTarget);
    }
  });

  const walkCycle = result.animationGroups[0] ?? null;
  let moving = false;
  if (walkCycle) {
    walkCycle.start(true);
    walkCycle.pause(); // hold frame 0 as a pseudo-idle pose until the player moves
  }
  const setMoving = (next: boolean) => {
    if (!walkCycle || next === moving) return;
    moving = next;
    if (moving) walkCycle.play(true); else walkCycle.pause();
  };

  const dispose = () => {
    result.animationGroups.forEach((group) => group.dispose());
    visualRoot.dispose(false, true);
  };

  return { visualRoot, materials, setMoving, dispose };
}

/**
 * FK01 appears instantly as the placeholder capsule (so controls are live
 * from frame one, exactly like every other fighter), then hot-swaps to the
 * real glTF model in the background once it finishes streaming in. If the
 * arena is torn down before that load resolves, the loaded asset is
 * disposed instead of being attached to an already-disposed root.
 */
function createFk01Fighter(scene: Scene): FighterHandle {
  const root = new TransformNode('fk01-root', scene);

  const placeholder = createCapsuleVisual(scene, 'fk01-temp', FIGHTER_PALETTE.FK01);
  placeholder.parent = root;

  const emissiveGroup = new EmissiveGroup([placeholder.material as unknown as EmissiveTarget]);
  let activeSetMoving: (moving: boolean) => void = () => {};

  void loadGltfVisual(scene, 'fk01-placeholder.glb').then((loaded) => {
    if (root.isDisposed()) {
      loaded.dispose();
      return;
    }
    placeholder.dispose();
    loaded.visualRoot.parent = root;
    emissiveGroup.setTargets(loaded.materials);
    activeSetMoving = loaded.setMoving;
  }).catch((error) => {
    console.error('FK01 glTF model failed to load; keeping the placeholder capsule.', error);
  });

  return {
    root,
    material: emissiveGroup,
    setMoving: (moving) => activeSetMoving(moving),
  };
}

export function createFighter(scene: Scene, fighterId: string): FighterHandle {
  if (fighterId === 'FK01') {
    const handle = createFk01Fighter(scene);
    handle.root.position.y = GROUND_Y;
    return handle;
  }
  const handle = createCapsuleFighter(scene, 'pilot-fighter', FIGHTER_PALETTE[fighterId] ?? FIGHTER_PALETTE.FK01);
  handle.root.position.y = GROUND_Y;
  return handle;
}

export function createRival(scene: Scene): FighterHandle {
  const handle = createCapsuleFighter(scene, 'training-rival', new Color3(0.08, 0.28, 0.8));
  handle.root.position.set(0, GROUND_Y, 3.2);
  return handle;
}
