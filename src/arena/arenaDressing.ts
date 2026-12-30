import type { Scene } from '@babylonjs/core';
import { Color3, DynamicTexture, MeshBuilder, PointLight, StandardMaterial, Vector3 } from '@babylonjs/core';
import type { ArenaTheme } from './arenaThemes';

/**
 * Purely decorative, non-interactive set dressing + a procedural floor
 * texture + an accent light, all per arena. None of this touches gameplay
 * (hitboxes, props, NPCs) — it only makes the backdrop read as a specific
 * place rather than a tinted box. Still primitive-built (no 3D-asset
 * pipeline exists), but composed into recognizable silhouettes: a lander +
 * flag on the Moon, a rover on Mars, an igloo at the North Pole, a broken
 * pillar in Atlantis, a reception desk in the hospital, and so on for all
 * 12 built arenas.
 */

function mat(scene: Scene, name: string, diffuse: Color3, emissive?: Color3): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = diffuse;
  m.emissiveColor = emissive ?? Color3.Black();
  return m;
}

function parkTree(scene: Scene, id: string, x: number, z: number, scale = 1) {
  const trunk = MeshBuilder.CreateCylinder(`${id}-trunk`, {
    height: 2.2 * scale, diameterTop: 0.22 * scale, diameterBottom: 0.3 * scale, tessellation: 8,
  }, scene);
  trunk.position.set(x, 1.1 * scale, z);
  trunk.material = mat(scene, `${id}-trunk-mat`, new Color3(0.38, 0.26, 0.16));

  const canopy = MeshBuilder.CreateSphere(`${id}-canopy`, { diameter: 2.4 * scale, segments: 8 }, scene);
  canopy.position.set(x, 2.6 * scale, z);
  canopy.scaling.y = 0.85;
  canopy.material = mat(scene, `${id}-canopy-mat`, new Color3(0.2, 0.45, 0.2));
}

function parkBench(scene: Scene, id: string, x: number, z: number, rotY = 0) {
  const seat = MeshBuilder.CreateBox(`${id}-seat`, { width: 1.6, height: 0.1, depth: 0.5 }, scene);
  seat.position.set(x, 0.5, z);
  seat.rotation.y = rotY;
  seat.material = mat(scene, `${id}-seat-mat`, new Color3(0.4, 0.28, 0.16));

  const back = MeshBuilder.CreateBox(`${id}-back`, { width: 1.6, height: 0.5, depth: 0.08 }, scene);
  back.position.set(x - Math.sin(rotY) * 0.2, 0.8, z - Math.cos(rotY) * 0.2);
  back.rotation.y = rotY;
  back.material = seat.material as StandardMaterial;
}

function hospitalReceptionDesk(scene: Scene, x: number, z: number) {
  const body = MeshBuilder.CreateBox('reception-desk', { width: 2.6, height: 1.1, depth: 0.8 }, scene);
  body.position.set(x, 0.55, z);
  body.material = mat(scene, 'reception-desk-mat', new Color3(0.92, 0.93, 0.95));

  const accent = MeshBuilder.CreateBox('reception-desk-accent', { width: 2.62, height: 0.18, depth: 0.05 }, scene);
  accent.position.set(x, 0.75, z + 0.4);
  accent.material = mat(scene, 'reception-accent-mat', new Color3(0.3, 0.6, 0.85), new Color3(0.15, 0.3, 0.45));
}

function ivStand(scene: Scene, id: string, x: number, z: number) {
  const pole = MeshBuilder.CreateCylinder(`${id}-pole`, { height: 1.9, diameter: 0.05, tessellation: 8 }, scene);
  pole.position.set(x, 0.95, z);
  pole.material = mat(scene, `${id}-pole-mat`, new Color3(0.75, 0.78, 0.8));

  const bag = MeshBuilder.CreateSphere(`${id}-bag`, { diameter: 0.28, segments: 8 }, scene);
  bag.scaling.y = 1.4;
  bag.position.set(x, 1.85, z);
  bag.material = mat(scene, `${id}-bag-mat`, new Color3(0.6, 0.85, 0.95), new Color3(0.2, 0.4, 0.5));
}

function ceilingLightPanel(scene: Scene, id: string, x: number, z: number) {
  const panel = MeshBuilder.CreateBox(id, { width: 1.6, height: 0.08, depth: 0.6 }, scene);
  panel.position.set(x, 3.4, z);
  panel.material = mat(scene, `${id}-mat`, new Color3(0.9, 0.92, 0.95), new Color3(0.55, 0.58, 0.62));
}

function neonSign(scene: Scene, id: string, x: number, z: number, rotY: number, stripeColor: Color3) {
  const pylon = MeshBuilder.CreateBox(`${id}-base`, { width: 0.12, height: 3, depth: 1.2 }, scene);
  pylon.position.set(x, 1.5, z);
  pylon.rotation.y = rotY;
  pylon.material = mat(scene, `${id}-base-mat`, new Color3(0.12, 0.05, 0.08));

  const stripe = MeshBuilder.CreateBox(`${id}-stripe`, { width: 0.03, height: 2.6, depth: 0.3 }, scene);
  stripe.position.set(x + Math.sin(rotY) * 0.08, 1.5, z + Math.cos(rotY) * 0.08);
  stripe.rotation.y = rotY;
  stripe.material = mat(scene, `${id}-stripe-mat`, stripeColor, stripeColor.scale(0.9));
}

function moonLander(scene: Scene, x: number, z: number) {
  const body = MeshBuilder.CreateBox('lander-body', { width: 1.4, height: 1.2, depth: 1.4 }, scene);
  body.position.set(x, 1.0, z);
  body.material = mat(scene, 'lander-body-mat', new Color3(0.8, 0.78, 0.6));

  for (let i = 0; i < 4; i++) {
    const angle = (Math.PI * 2 * i) / 4 + Math.PI / 4;
    const leg = MeshBuilder.CreateCylinder(`lander-leg-${i}`, { height: 0.9, diameter: 0.08, tessellation: 6 }, scene);
    leg.position.set(x + Math.cos(angle) * 0.75, 0.45, z + Math.sin(angle) * 0.75);
    leg.rotation.z = Math.cos(angle) * 0.35;
    leg.rotation.x = Math.sin(angle) * 0.35;
    leg.material = mat(scene, `lander-leg-mat-${i}`, new Color3(0.6, 0.58, 0.5));
  }

  const pole = MeshBuilder.CreateCylinder('flag-pole', { height: 1.6, diameter: 0.04, tessellation: 6 }, scene);
  pole.position.set(x + 1.6, 0.8, z);
  pole.material = mat(scene, 'flag-pole-mat', new Color3(0.7, 0.7, 0.7));

  const flag = MeshBuilder.CreateBox('flag-cloth', { width: 0.6, height: 0.4, depth: 0.02 }, scene);
  flag.position.set(x + 1.9, 1.4, z);
  flag.material = mat(scene, 'flag-cloth-mat', new Color3(0.85, 0.1, 0.1));
}

function marsRover(scene: Scene, x: number, z: number) {
  const body = MeshBuilder.CreateBox('rover-body', { width: 1.6, height: 0.6, depth: 1.1 }, scene);
  body.position.set(x, 0.65, z);
  body.material = mat(scene, 'rover-body-mat', new Color3(0.8, 0.78, 0.7));

  const wheelPositions: [number, number][] = [[-0.7, -0.5], [0.7, -0.5], [-0.7, 0.5], [0.7, 0.5]];
  wheelPositions.forEach(([wx, wz], i) => {
    const wheel = MeshBuilder.CreateCylinder(`rover-wheel-${i}`, { height: 0.25, diameter: 0.5, tessellation: 12 }, scene);
    wheel.position.set(x + wx, 0.3, z + wz);
    wheel.rotation.z = Math.PI / 2;
    wheel.material = mat(scene, `rover-wheel-mat-${i}`, new Color3(0.15, 0.13, 0.12));
  });

  const dishArm = MeshBuilder.CreateCylinder('rover-dish-arm', { height: 0.6, diameter: 0.06, tessellation: 6 }, scene);
  dishArm.position.set(x, 1.2, z);
  dishArm.material = mat(scene, 'rover-dish-arm-mat', new Color3(0.6, 0.58, 0.5));

  const dish = MeshBuilder.CreateCylinder('rover-dish', { height: 0.08, diameterTop: 0.5, diameterBottom: 0.1, tessellation: 16 }, scene);
  dish.position.set(x, 1.55, z);
  dish.rotation.x = Math.PI / 2.2;
  dish.material = mat(scene, 'rover-dish-mat', new Color3(0.85, 0.85, 0.88));
}

function igloo(scene: Scene, x: number, z: number) {
  const dome = MeshBuilder.CreateSphere('igloo-dome', { diameter: 2.6, segments: 12, slice: 0.5 }, scene);
  dome.position.set(x, 1.3, z);
  dome.material = mat(scene, 'igloo-dome-mat', new Color3(0.92, 0.95, 0.98));

  const doorway = MeshBuilder.CreateCylinder('igloo-doorway', { height: 0.9, diameter: 0.8, tessellation: 10 }, scene);
  doorway.position.set(x, 0.45, z + 1.3);
  doorway.rotation.x = Math.PI / 2;
  doorway.material = mat(scene, 'igloo-doorway-mat', new Color3(0.75, 0.82, 0.9));
}

function icicleCluster(scene: Scene, id: string, x: number, z: number) {
  for (let i = 0; i < 4; i++) {
    const icicle = MeshBuilder.CreateCylinder(`${id}-icicle-${i}`, {
      height: 0.6 + Math.random() * 0.5, diameterTop: 0.14, diameterBottom: 0, tessellation: 8,
    }, scene);
    icicle.position.set(x + i * 0.3 - 0.45, 3.0 - icicle.getBoundingInfo().boundingBox.extendSize.y, z);
    icicle.material = mat(scene, `${id}-icicle-mat-${i}`, new Color3(0.8, 0.9, 0.98), new Color3(0.4, 0.5, 0.55));
  }
}

function brokenPillar(scene: Scene, id: string, x: number, z: number, tilt: number) {
  const pillar = MeshBuilder.CreateCylinder(`${id}-pillar`, { height: 2.6, diameter: 0.6, tessellation: 12 }, scene);
  pillar.position.set(x, 1.3, z);
  pillar.rotation.z = tilt;
  pillar.material = mat(scene, `${id}-pillar-mat`, new Color3(0.2, 0.42, 0.42));
}

function coralCluster(scene: Scene, id: string, x: number, z: number) {
  for (let i = 0; i < 3; i++) {
    const coral = MeshBuilder.CreateCylinder(`${id}-coral-${i}`, {
      height: 0.9, diameterTop: 0.05, diameterBottom: 0.3, tessellation: 6,
    }, scene);
    coral.position.set(x + (i - 1) * 0.35, 0.45, z + (i % 2) * 0.2);
    coral.material = mat(scene, `${id}-coral-mat-${i}`, new Color3(0.85, 0.4, 0.3), new Color3(0.3, 0.1, 0.08));
  }
}

function serviceCounter(scene: Scene, id: string, x: number, z: number) {
  const body = MeshBuilder.CreateBox(`${id}-body`, { width: 2.4, height: 1.0, depth: 0.7 }, scene);
  body.position.set(x, 0.5, z);
  body.material = mat(scene, `${id}-body-mat`, new Color3(0.85, 0.2, 0.15));

  const top = MeshBuilder.CreateBox(`${id}-top`, { width: 2.45, height: 0.08, depth: 0.75 }, scene);
  top.position.set(x, 1.04, z);
  top.material = mat(scene, `${id}-top-mat`, new Color3(0.9, 0.9, 0.9));
}

function shelfUnit(scene: Scene, id: string, x: number, z: number, rotY = 0) {
  const frame = MeshBuilder.CreateBox(`${id}-frame`, { width: 1.8, height: 2.2, depth: 0.5 }, scene);
  frame.position.set(x, 1.1, z);
  frame.rotation.y = rotY;
  frame.material = mat(scene, `${id}-frame-mat`, new Color3(0.6, 0.45, 0.28));

  for (let i = 0; i < 2; i++) {
    const cushion = MeshBuilder.CreateSphere(`${id}-cushion-${i}`, { diameter: 0.6, segments: 8 }, scene);
    cushion.scaling.y = 0.6;
    cushion.position.set(x + (i - 0.5) * 0.7, 1.9, z + 0.3 * Math.cos(rotY));
    cushion.material = mat(scene, `${id}-cushion-mat-${i}`, new Color3(0.9, 0.5, 0.3));
  }
}

function fuelPump(scene: Scene, id: string, x: number, z: number) {
  const body = MeshBuilder.CreateBox(`${id}-body`, { width: 0.7, height: 1.6, depth: 0.5 }, scene);
  body.position.set(x, 0.8, z);
  body.material = mat(scene, `${id}-body-mat`, new Color3(0.9, 0.2, 0.1));

  const screen = MeshBuilder.CreateBox(`${id}-screen`, { width: 0.5, height: 0.4, depth: 0.05 }, scene);
  screen.position.set(x, 1.3, z + 0.28);
  screen.material = mat(scene, `${id}-screen-mat`, new Color3(0.1, 0.9, 0.3), new Color3(0.05, 0.4, 0.15));

  const hose = MeshBuilder.CreateCylinder(`${id}-hose`, { height: 1.1, diameter: 0.06, tessellation: 6 }, scene);
  hose.position.set(x + 0.45, 0.5, z);
  hose.rotation.z = Math.PI / 3;
  hose.material = mat(scene, `${id}-hose-mat`, new Color3(0.1, 0.1, 0.1));
}

function goalFrame(scene: Scene, x: number, z: number, rotY: number) {
  const postPositions: [number, number][] = [[-1.8, 0], [1.8, 0]];
  postPositions.forEach(([px], i) => {
    const post = MeshBuilder.CreateCylinder(`goal-post-${i}`, { height: 1.9, diameter: 0.1, tessellation: 10 }, scene);
    post.position.set(x + px * Math.cos(rotY), 0.95, z + px * Math.sin(rotY));
    post.material = mat(scene, `goal-post-mat-${i}`, new Color3(0.95, 0.95, 0.95));
  });
  const crossbar = MeshBuilder.CreateCylinder('goal-crossbar', { height: 3.6, diameter: 0.1, tessellation: 10 }, scene);
  crossbar.position.set(x, 1.9, z);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.rotation.y = rotY;
  crossbar.material = mat(scene, 'goal-crossbar-mat', new Color3(0.95, 0.95, 0.95));
}

function movieScreen(scene: Scene, x: number, z: number) {
  const screen = MeshBuilder.CreateBox('movie-screen', { width: 5, height: 2.6, depth: 0.1 }, scene);
  screen.position.set(x, 1.7, z);
  screen.material = mat(scene, 'movie-screen-mat', new Color3(0.9, 0.9, 0.88), new Color3(0.15, 0.15, 0.15));
}

function blackboard(scene: Scene, x: number, z: number) {
  const board = MeshBuilder.CreateBox('blackboard', { width: 3, height: 1.4, depth: 0.08 }, scene);
  board.position.set(x, 1.6, z);
  board.material = mat(scene, 'blackboard-mat', new Color3(0.08, 0.2, 0.12));

  const frame = MeshBuilder.CreateBox('blackboard-frame', { width: 3.1, height: 1.5, depth: 0.04 }, scene);
  frame.position.set(x, 1.6, z - 0.03);
  frame.material = mat(scene, 'blackboard-frame-mat', new Color3(0.45, 0.32, 0.2));
}

function deskRow(scene: Scene, id: string, x: number, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    const desk = MeshBuilder.CreateBox(`${id}-desk-${i}`, { width: 0.7, height: 0.55, depth: 0.5 }, scene);
    desk.position.set(x + (i - (count - 1) / 2) * 0.9, 0.28, z);
    desk.material = mat(scene, `${id}-desk-mat-${i}`, new Color3(0.72, 0.68, 0.5));
  }
}

/** Adds arena-specific decorative geometry. Returns nothing — meshes are parented to the scene and dispose with it. */
export function dressArena(scene: Scene, theme: ArenaTheme): void {
  switch (theme.id) {
    case 'MOON':
      moonLander(scene, 0, 7.5);
      break;
    case 'MARS':
      marsRover(scene, -2, 7);
      break;
    case 'NORTH_POLE':
      igloo(scene, 2.5, 7.5);
      icicleCluster(scene, 'icicle-a', -4, 9);
      icicleCluster(scene, 'icicle-b', 4, 9);
      break;
    case 'ATLANTIS':
      brokenPillar(scene, 'pillar-a', -6, 7, 0.18);
      brokenPillar(scene, 'pillar-b', 6, 7.5, -0.12);
      coralCluster(scene, 'coral-a', 0, 8.5);
      break;
    case 'FAST_FOOD':
      serviceCounter(scene, 'counter', 0, 8.2);
      neonSign(scene, 'fastfood-sign', 0, 9.3, 0, new Color3(0.95, 0.75, 0.1));
      break;
    case 'HOSPITAL':
      hospitalReceptionDesk(scene, 0, 8.8);
      ivStand(scene, 'iv-stand-a', -2.6, 7.7);
      ivStand(scene, 'iv-stand-b', 2.6, 7.7);
      ceilingLightPanel(scene, 'ceiling-light-a', -3, 1);
      ceilingLightPanel(scene, 'ceiling-light-b', 3, 1);
      ceilingLightPanel(scene, 'ceiling-light-c', 0, 5);
      break;
    case 'FURNITURE':
      shelfUnit(scene, 'shelf-a', -7, 6, 0.2);
      shelfUnit(scene, 'shelf-b', 7, 6.5, -0.2);
      break;
    case 'GAS_STATION':
      fuelPump(scene, 'pump-a', -1, 8);
      fuelPump(scene, 'pump-b', 1.5, 8);
      break;
    case 'URBAN_PARK':
      parkTree(scene, 'tree-a', -8, 6.5, 1.1);
      parkTree(scene, 'tree-b', 8, 7, 0.9);
      parkBench(scene, 'bench-a', 0, 8.5, 0);
      break;
    case 'STADIUM':
      goalFrame(scene, 0, 9, 0);
      break;
    case 'CINEMA':
      movieScreen(scene, 0, 9);
      neonSign(scene, 'cinema-sign', -7, 8, Math.PI / 2, new Color3(0.9, 0.7, 0.1));
      break;
    case 'SCHOOL':
      blackboard(scene, 0, 9);
      deskRow(scene, 'row-a', 0, 5, 4);
      break;
    default:
      break;
  }
}

/** A tinted accent light layered on top of the base hemispheric light, per arena. */
export function addAccentLight(scene: Scene, theme: ArenaTheme): void {
  const light = new PointLight(`${theme.id}-accent-light`, new Vector3(0, 4, 0), scene);
  light.diffuse = theme.ring;
  light.intensity = 0.35;
}

/** Procedurally draws a simple repeating per-arena floor pattern (no external image assets). */
export function createFloorTexture(scene: Scene, theme: ArenaTheme) {
  const size = 512;
  const texture = new DynamicTexture(`${theme.id}-floor-tex`, { width: size, height: size }, scene, true);
  const ctx = texture.getContext();
  const toCss = (c: Color3) => `rgb(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)})`;

  const base = toCss(theme.floor);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  if (theme.id === 'HOSPITAL') {
    // Hospital tile grid: faint cross-hatch lines over the base tile color.
    ctx.strokeStyle = toCss(theme.floor.scale(0.85));
    ctx.lineWidth = 2;
    const step = size / 8;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(size, i * step); ctx.stroke();
    }
  } else if (theme.id === 'MOON' || theme.id === 'MARS') {
    // Cratered dust: scattered darker circular craters, no straight lines.
    ctx.fillStyle = toCss(theme.floor.scale(0.75));
    for (let i = 0; i < 40; i++) {
      const sx = Math.random() * size;
      const sy = Math.random() * size;
      const r = 6 + Math.random() * 18;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.id === 'NORTH_POLE') {
    // Ice sheet: faint jagged crack lines.
    ctx.strokeStyle = toCss(theme.floor.scale(0.7));
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      let px = Math.random() * size;
      let py = Math.random() * size;
      ctx.moveTo(px, py);
      for (let s = 0; s < 4; s++) {
        px += (Math.random() - 0.5) * 80;
        py += (Math.random() - 0.5) * 80;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (theme.id === 'GAS_STATION') {
    // Painted lane stripes.
    ctx.fillStyle = toCss(theme.ring);
    ctx.fillRect(size * 0.47, 0, size * 0.06, size);
  } else if (theme.id === 'SCHOOL' || theme.id === 'FURNITURE') {
    // Wood/linoleum plank grid.
    ctx.strokeStyle = toCss(theme.floor.scale(0.82));
    ctx.lineWidth = 2;
    const step = size / 6;
    for (let i = 0; i <= 6; i++) {
      ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(size, i * step); ctx.stroke();
    }
  } else if (theme.id === 'URBAN_PARK') {
    // Grass: scattered darker speckles for grain, no straight lines.
    ctx.fillStyle = toCss(theme.floor.scale(0.82));
    for (let i = 0; i < 260; i++) {
      const sx = Math.random() * size;
      const sy = Math.random() * size;
      const r = 1 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.id === 'ATLANTIS') {
    // Sunken flagstones: large irregular polygon seams, like cracked ruin tile.
    ctx.strokeStyle = toCss(theme.floor.scale(0.72));
    ctx.lineWidth = 3;
    const cols = 4;
    for (let i = 0; i <= cols; i++) {
      const x = (i / cols) * size + (Math.random() - 0.5) * 24;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      for (let s = 1; s <= 6; s++) ctx.lineTo(x + (Math.random() - 0.5) * 30, (s / 6) * size);
      ctx.stroke();
    }
  } else if (theme.id === 'FAST_FOOD') {
    // Checkerboard diner tile.
    const cells = 8;
    const step = size / cells;
    ctx.fillStyle = toCss(theme.floor.scale(0.8));
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        if ((row + col) % 2 === 0) ctx.fillRect(col * step, row * step, step, step);
      }
    }
  } else if (theme.id === 'STADIUM') {
    // Pitch mowing stripes: alternating light/dark bands.
    const bands = 10;
    const bandHeight = size / bands;
    ctx.fillStyle = toCss(theme.floor.scale(0.88));
    for (let i = 0; i < bands; i += 2) {
      ctx.fillRect(0, i * bandHeight, size, bandHeight);
    }
  } else if (theme.id === 'CINEMA') {
    // Patterned carpet: small diamond speckle grid.
    ctx.fillStyle = toCss(theme.ring.scale(0.6));
    const step = size / 10;
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        const cx = col * step + step / 2 + (row % 2 === 0 ? 0 : step / 2);
        const cy = row * step + step / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5); ctx.lineTo(cx + 5, cy); ctx.lineTo(cx, cy + 5); ctx.lineTo(cx - 5, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  texture.update();
  texture.wrapU = DynamicTexture.WRAP_ADDRESSMODE;
  texture.wrapV = DynamicTexture.WRAP_ADDRESSMODE;
  texture.uScale = 6;
  texture.vScale = 6;
  return texture;
}
