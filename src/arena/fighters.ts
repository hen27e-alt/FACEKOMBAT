import {
  Color3, MeshBuilder, Scene, SceneLoader, StandardMaterial, Texture, TransformNode,
} from '@babylonjs/core';
import { GROUND_Y } from './constants';

// Loaded lazily (not as a static top-level import) so @babylonjs/loaders -
// only needed once an actual fighter model streams in, never at initial
// page/menu load - becomes its own Vite chunk instead of bloating the main
// bundle every player downloads up front. See docs/DESIGN_NOTES.md.
let gltfLoaderReady: Promise<unknown> | null = null;
function ensureGltfLoader() {
  if (!gltfLoaderReady) gltfLoaderReady = import('@babylonjs/loaders/glTF');
  return gltfLoaderReady;
}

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
  // FK46-FK51 (31.12): new named "reskin" characters - no new 3D models
  // were sourced for these (see RESKIN_BASE_MODEL below for why), so the
  // placeholder capsule color here is each character's own theme tint,
  // independent of whichever pilot's glb it borrows.
  FK46: new Color3(0.85, 0.42, 0.06), // Tiger Warrior - orange/black
  FK47: new Color3(0.82, 0.66, 0.1), // Golden Lion - gold
  FK48: new Color3(0.62, 0.08, 0.1), // Dragon Knight - dragon red
  FK49: new Color3(0.42, 0.22, 0.52), // Drunken Monster - woozy purple
  FK50: new Color3(0.14, 0.52, 0.18), // Green Troll - troll green
  FK51: new Color3(0.08, 0.08, 0.12), // Black Panther Assassin - near-black
};

/**
 * New named characters (31.12 "fix prompt" step - 6 brand-new concepts:
 * Tiger Warrior / Golden Lion / Dragon Knight / Drunken Monster / Green
 * Troll / Black Panther Assassin) reuse an existing pilot's real rigged
 * Mixamo model instead of a new download: a live check of Mixamo's actual
 * character library (31.12) found no anthropomorphic tiger/lion/dragon/
 * panther characters at all - only human/monster-styled ones - and Mixamo
 * only offers rigging/animation, not modeling, so there is no model to
 * source for these concepts without an external 3D asset (per the user's
 * own decision: reuse close human/beast models + a custom tint instead).
 * Each entry names which existing PILOT_MODEL_IDS glb file to load.
 */
export const RESKIN_BASE_MODEL: Record<string, string> = {
  FK46: 'FK13', // Tiger Warrior <- Lucha Loco (acrobatic masked fighter)
  FK47: 'FK06', // Golden Lion <- Gorilla King (beast archetype)
  FK48: 'FK14', // Dragon Knight <- Robo-Brawler (armored chassis)
  FK49: 'FK12', // Drunken Monster <- Big Rig Bruno (lumbering bulk)
  FK50: 'FK15', // Green Troll <- Muck Monster (creature archetype)
  FK51: 'FK04', // Black Panther Assassin <- Neon Ninja (stealthy human)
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
  /**
   * Plays the matching one-shot animation clip once, then resumes Idle in
   * whatever moving/idle state it was already in. No-ops for placeholder
   * capsules and for real models before their background load resolves -
   * always safe to call unconditionally from combat code, exactly like
   * setMoving above. Purely visual: never gates or delays game logic.
   */
  playAttack: () => void;
  playHit: () => void;
  playVictory: () => void;
}

/** Combines several real materials behind one `.emissiveColor` setter, so the
 * hit-flash effect can tint every submesh of a multi-material glTF import
 * exactly like it tints a single StandardMaterial. Targets can be swapped
 * out later (see createFk01Fighter) once a background asset load resolves. */
export class EmissiveGroup implements EmissiveTarget {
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

const noop = () => {};

function createCapsuleFighter(scene: Scene, name: string, color: Color3): FighterHandle {
  const root = new TransformNode(`${name}-root`, scene);
  const mesh = createCapsuleVisual(scene, name, color);
  mesh.parent = root;
  return {
    root, material: mesh.material as unknown as EmissiveTarget, setMoving: noop,
    playAttack: noop, playHit: noop, playVictory: noop,
  };
}

/**
 * Every FK01-FK15 pilot fighter has a real skinned Mixamo character model
 * (converted FBX -> glb via Blender, see docs/DESIGN_NOTES.md "Phase 11 QA
 * pass: real character models") at /models/fighters/<id-lowercase>.glb, each
 * carrying 4 named AnimationGroups: Idle, Attack, Hit, Victory. Only Idle is
 * driven today (as a pseudo-walk-cycle, see setMoving below); Attack/Hit/
 * Victory are retargeted and verified loadable but not yet triggered from
 * combat.ts/combat2d.ts - wiring those up is a follow-up, not attempted here
 * to avoid touching the just-fixed combat logic.
 *
 * Verified with a headless Babylon.js NullEngine load (no browser available
 * in this session) for all 15 files: mesh+skeleton+animation groups all
 * parse and attach correctly. Not visually eyeballed in a real browser -
 * check scale/facing on a real device and adjust the offsets below if
 * something looks off for a particular character.
 *
 * Attack/Hit/Victory now ARE triggered (see playAttack/playHit/playVictory
 * below) from combat.ts, additively alongside the existing scale-squish/
 * flash-tint feedback there - neither replaces nor times-gate the other, so
 * this can't change hit timing, damage, or any other combat number.
 */
/**
 * Applies a one-time, persistent color tint to a loaded character's base
 * materials, for the FK46-FK51 "reskin" characters (see RESKIN_BASE_MODEL
 * above). Deliberately separate from combat.ts/combat2d.ts's emissiveColor
 * hit-flash channel (which every frame resets resting emissiveColor to
 * Color3.Black() - see takeHitstop/update in both files) so this can't
 * fight that per-frame reset or alter hit-flash timing/behavior at all.
 * glTF imports are typically PBRMaterial (albedoColor), while the older
 * StandardMaterial placeholder/sample uses diffuseColor - handles both.
 * A gentle lerp-toward-tint (not a flat overwrite) keeps the source
 * texture's shading/detail visible instead of flattening it to one color.
 */
function applyPersistentTint(mesh: { material: unknown }, tint: Color3) {
  const mat = mesh.material as { albedoColor?: Color3; diffuseColor?: Color3 } | null;
  if (!mat) return;
  if (mat.albedoColor) mat.albedoColor = Color3.Lerp(mat.albedoColor, tint, 0.55);
  else if (mat.diffuseColor) mat.diffuseColor = Color3.Lerp(mat.diffuseColor, tint, 0.55);
}

async function loadGltfVisual(scene: Scene, fileName: string, tint?: Color3) {
  await ensureGltfLoader();
  // Fixed (31.12, real-device test): this used to hardcode the absolute
  // path '/models/fighters/', which only resolves correctly when the app is
  // served from its host's domain root. Any build served from a subpath
  // (e.g. the Claude-artifact mobile-test build, built with --base=./) has
  // its real model files at a different path, so every glb fetch 404'd and
  // silently fell back to the placeholder capsule (createRealModelFighter's
  // .catch() below) — every fighter showed as a plain colored capsule.
  // import.meta.env.BASE_URL always matches the base this build was made
  // with, so this now works from the domain root AND from any subpath.
  const modelsBase = `${import.meta.env.BASE_URL}models/fighters/`;
  const result = await SceneLoader.ImportMeshAsync('', modelsBase, fileName, scene);
  const visualRoot = result.meshes[0];
  // Every converted model's origin sits at its feet (like the old FK01
  // sample model), while the fighter's `root` is the gameplay position
  // (createFighter() sets `root.position.y = GROUND_Y`, matching the old
  // capsule's center-origin convention). Offset the visual mesh down so the
  // feet still meet the floor once parented under that root.
  visualRoot.position.set(0, -GROUND_Y, 0);
  visualRoot.rotation.y = Math.PI;

  const materials: EmissiveTarget[] = [];
  result.meshes.forEach((mesh) => {
    if (tint) applyPersistentTint(mesh, tint);
    if (mesh.material && 'emissiveColor' in mesh.material) {
      materials.push(mesh.material as unknown as EmissiveTarget);
    }
  });

  const byName = (name: string) => result.animationGroups.find((group) => group.name === name) ?? null;
  const walkCycle = byName('Idle');
  const attackClip = byName('Attack');
  const hitClip = byName('Hit');
  const victoryClip = byName('Victory');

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

  /** Plays a one-shot clip to completion, then falls back to the current
   * idle/moving state - never leaves the character stuck mid-animation. */
  const playOnce = (clip: ReturnType<typeof byName>) => {
    if (!clip) return;
    clip.stop();
    clip.start(false);
    clip.onAnimationGroupEndObservable.addOnce(() => {
      if (walkCycle) { walkCycle.start(true); if (!moving) walkCycle.pause(); }
    });
  };
  const playAttack = () => playOnce(attackClip);
  const playHit = () => playOnce(hitClip);
  const playVictory = () => playOnce(victoryClip);

  const dispose = () => {
    result.animationGroups.forEach((group) => group.dispose());
    visualRoot.dispose(false, true);
  };

  return { visualRoot, materials, setMoving, playAttack, playHit, playVictory, dispose };
}

/**
 * Every pilot fighter appears instantly as its placeholder capsule (so
 * controls are live from frame one), then hot-swaps to its real glb model
 * in the background once it finishes streaming in. If the arena is torn
 * down before that load resolves, the loaded asset is disposed instead of
 * being attached to an already-disposed root.
 */
function createRealModelFighter(scene: Scene, fighterId: string, fileName: string, tint?: Color3): FighterHandle {
  const root = new TransformNode(`${fighterId}-root`, scene);

  const placeholder = createCapsuleVisual(scene, `${fighterId}-temp`, FIGHTER_PALETTE[fighterId] ?? FIGHTER_PALETTE.FK01);
  placeholder.parent = root;

  const emissiveGroup = new EmissiveGroup([placeholder.material as unknown as EmissiveTarget]);
  let activeSetMoving: (moving: boolean) => void = noop;
  let activePlayAttack: () => void = noop;
  let activePlayHit: () => void = noop;
  let activePlayVictory: () => void = noop;

  void loadGltfVisual(scene, fileName, tint).then((loaded) => {
    if (root.isDisposed()) {
      loaded.dispose();
      return;
    }
    placeholder.dispose();
    loaded.visualRoot.parent = root;
    emissiveGroup.setTargets(loaded.materials);
    activeSetMoving = loaded.setMoving;
    activePlayAttack = loaded.playAttack;
    activePlayHit = loaded.playHit;
    activePlayVictory = loaded.playVictory;
  }).catch((error) => {
    console.error(`${fighterId} glb model failed to load; keeping the placeholder capsule.`, error);
  });

  return {
    root,
    material: emissiveGroup,
    setMoving: (moving) => activeSetMoving(moving),
    playAttack: () => activePlayAttack(),
    playHit: () => activePlayHit(),
    playVictory: () => activePlayVictory(),
  };
}

/** Pilot fighters FK01-FK15 each have a converted real model at this path. */
const PILOT_MODEL_IDS = new Set([
  'FK01', 'FK02', 'FK03', 'FK04', 'FK05', 'FK06', 'FK07', 'FK08',
  'FK09', 'FK10', 'FK11', 'FK12', 'FK13', 'FK14', 'FK15',
]);

export function createFighter(scene: Scene, fighterId: string, customPhotoDataUrl?: string): FighterHandle {
  const reskinBase = RESKIN_BASE_MODEL[fighterId];
  if (reskinBase) {
    const handle = createRealModelFighter(scene, fighterId, `${reskinBase.toLowerCase()}.glb`, FIGHTER_PALETTE[fighterId]);
    handle.root.position.y = GROUND_Y;
    return handle;
  }
  if (PILOT_MODEL_IDS.has(fighterId)) {
    const handle = createRealModelFighter(scene, fighterId, `${fighterId.toLowerCase()}.glb`);
    handle.root.position.y = GROUND_Y;
    return handle;
  }
  if (fighterId === 'CUSTOM' && customPhotoDataUrl) {
    const handle = createCustomFighter(scene, customPhotoDataUrl);
    handle.root.position.y = GROUND_Y;
    return handle;
  }
  const handle = createCapsuleFighter(scene, 'pilot-fighter', FIGHTER_PALETTE[fighterId] ?? FIGHTER_PALETTE.FK01);
  handle.root.position.y = GROUND_Y;
  return handle;
}

/**
 * "Crazy fighter": the player's own captured face (see src/main.ts's camera
 * capture flow) on an oversized floating head, over a deliberately tiny,
 * mismatched goofy body. Pure placeholder-tier primitives, same spirit as
 * the rest of the roster's capsule blockouts — the joke is the proportions,
 * not production art. Not visually verified in a real browser in this
 * session (no camera/headless Chromium available here) — only
 * typecheck/build were run; CI exercises it with a synthetic fake camera
 * feed (see scripts/capture-gameplay.mjs), but a real face photo should be
 * checked once on an actual device.
 */
function createCustomFighter(scene: Scene, photoDataUrl: string): FighterHandle {
  const root = new TransformNode('custom-fighter-root', scene);

  const torso = MeshBuilder.CreateCapsule('custom-torso', { height: 1.0, radius: 0.28 }, scene);
  torso.position.y = -0.45;
  torso.parent = root;
  const torsoMat = new StandardMaterial('custom-torso-mat', scene);
  torsoMat.diffuseColor = new Color3(1, 0.62, 0.04);
  torso.material = torsoMat;

  const head = MeshBuilder.CreateSphere('custom-head', { diameter: 1.5, segments: 20 }, scene);
  head.position.y = 0.95;
  head.parent = root;
  const headMat = new StandardMaterial('custom-head-mat', scene);
  headMat.diffuseTexture = new Texture(photoDataUrl, scene);
  headMat.specularColor = Color3.Black();
  head.material = headMat;

  const glove = MeshBuilder.CreateSphere('custom-glove', { diameter: 0.55 }, scene);
  glove.position.set(0.5, 0.05, 0.25);
  glove.parent = root;
  const gloveMat = new StandardMaterial('custom-glove-mat', scene);
  gloveMat.diffuseColor = new Color3(0.85, 0.07, 0.1);
  glove.material = gloveMat;

  const legMat = new StandardMaterial('custom-leg-mat', scene);
  legMat.diffuseColor = new Color3(0.1, 0.85, 0.3);
  [-0.2, 0.2].forEach((x, index) => {
    const leg = MeshBuilder.CreateCylinder(
      `custom-leg-${index}`, { height: 1.2, diameterTop: 0.12, diameterBottom: 0.2 }, scene,
    );
    leg.position.set(x, -1.1, 0);
    leg.parent = root;
    leg.material = legMat;
  });

  const emissiveGroup = new EmissiveGroup([torsoMat, headMat, gloveMat, legMat]);
  return {
    root, material: emissiveGroup, setMoving: noop, playAttack: noop, playHit: noop, playVictory: noop,
  };
}

export function createRival(scene: Scene): FighterHandle {
  const handle = createCapsuleFighter(scene, 'training-rival', new Color3(0.08, 0.28, 0.8));
  handle.root.position.set(0, GROUND_Y, 3.2);
  return handle;
}
