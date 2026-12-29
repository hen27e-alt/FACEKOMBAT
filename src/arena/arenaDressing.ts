import type { Scene } from '@babylonjs/core';
import { Color3, DynamicTexture, MeshBuilder, PointLight, StandardMaterial, Vector3 } from '@babylonjs/core';
import type { ArenaTheme } from './arenaThemes';

/**
 * Purely decorative, non-interactive set dressing + a procedural floor
 * texture + an accent light, all per arena. None of this touches gameplay
 * (hitboxes, props, NPCs) — it only makes the backdrop read as a specific
 * place rather than a tinted box. Still primitive-built (no 3D-asset
 * pipeline exists), but composed into recognizable silhouettes: a reception
 * desk and IV stands for the hospital, slot machines and a chandelier for
 * the casino, palm trees and tiki torches for the island.
 */

function mat(scene: Scene, name: string, diffuse: Color3, emissive?: Color3): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = diffuse;
  m.emissiveColor = emissive ?? Color3.Black();
  return m;
}

function palmTree(scene: Scene, id: string, x: number, z: number, scale = 1) {
  const trunk = MeshBuilder.CreateCylinder(`${id}-trunk`, {
    height: 3.2 * scale, diameterTop: 0.22 * scale, diameterBottom: 0.34 * scale, tessellation: 8,
  }, scene);
  trunk.position.set(x, (1.6 * scale), z);
  trunk.rotation.z = (Math.sin(x * 13.37) * 0.12);
  trunk.material = mat(scene, `${id}-trunk-mat`, new Color3(0.4, 0.28, 0.16));

  for (let i = 0; i < 5; i++) {
    const frond = MeshBuilder.CreateCylinder(`${id}-frond-${i}`, {
      height: 1.8 * scale, diameterTop: 0.05, diameterBottom: 0.45 * scale, tessellation: 6,
    }, scene);
    const angle = (Math.PI * 2 * i) / 5;
    frond.position.set(x + Math.cos(angle) * 0.1, 3.1 * scale, z + Math.sin(angle) * 0.1);
    frond.rotation.x = Math.cos(angle) * 0.9;
    frond.rotation.z = Math.sin(angle) * 0.9;
    frond.material = mat(scene, `${id}-frond-mat-${i}`, new Color3(0.18, 0.5, 0.22));
  }
}

function tikiTorch(scene: Scene, id: string, x: number, z: number) {
  const pole = MeshBuilder.CreateCylinder(`${id}-pole`, { height: 2.2, diameter: 0.1, tessellation: 8 }, scene);
  pole.position.set(x, 1.1, z);
  pole.material = mat(scene, `${id}-pole-mat`, new Color3(0.3, 0.2, 0.12));

  const flame = MeshBuilder.CreateCylinder(`${id}-flame`, {
    height: 0.5, diameterTop: 0, diameterBottom: 0.3, tessellation: 8,
  }, scene);
  flame.position.set(x, 2.45, z);
  flame.material = mat(scene, `${id}-flame-mat`, new Color3(0.95, 0.5, 0.1), new Color3(0.95, 0.45, 0.05));
}

function beachUmbrella(scene: Scene, id: string, x: number, z: number) {
  const pole = MeshBuilder.CreateCylinder(`${id}-pole`, { height: 2.4, diameter: 0.07, tessellation: 8 }, scene);
  pole.position.set(x, 1.2, z);
  pole.material = mat(scene, `${id}-pole-mat`, new Color3(0.8, 0.8, 0.8));

  const canopy = MeshBuilder.CreateCylinder(`${id}-canopy`, {
    height: 0.6, diameterTop: 0.05, diameterBottom: 1.8, tessellation: 10,
  }, scene);
  canopy.position.set(x, 2.5, z);
  canopy.material = mat(scene, `${id}-canopy-mat`, new Color3(0.9, 0.25, 0.2));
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

function slotMachine(scene: Scene, id: string, x: number, z: number, rotY: number) {
  const cabinet = MeshBuilder.CreateBox(`${id}-cabinet`, { width: 0.8, height: 1.6, depth: 0.7 }, scene);
  cabinet.position.set(x, 0.8, z);
  cabinet.rotation.y = rotY;
  cabinet.material = mat(scene, `${id}-cabinet-mat`, new Color3(0.25, 0.08, 0.1));

  const screen = MeshBuilder.CreateBox(`${id}-screen`, { width: 0.6, height: 0.6, depth: 0.05 }, scene);
  screen.position.set(x + Math.sin(rotY) * 0.36, 1.1, z + Math.cos(rotY) * 0.36);
  screen.rotation.y = rotY;
  screen.material = mat(scene, `${id}-screen-mat`, new Color3(0.9, 0.75, 0.2), new Color3(0.85, 0.65, 0.1));
}

function rouletteTable(scene: Scene, x: number, z: number) {
  const base = MeshBuilder.CreateCylinder('roulette-base', { height: 0.9, diameter: 1.4, tessellation: 24 }, scene);
  base.position.set(x, 0.45, z);
  base.material = mat(scene, 'roulette-base-mat', new Color3(0.15, 0.3, 0.18));

  const rim = MeshBuilder.CreateTorus('roulette-rim', { diameter: 1.5, thickness: 0.06, tessellation: 32 }, scene);
  rim.position.set(x, 0.9, z);
  rim.material = mat(scene, 'roulette-rim-mat', new Color3(0.8, 0.65, 0.2), new Color3(0.4, 0.3, 0.05));
}

function chandelier(scene: Scene, x: number, z: number) {
  const ring = MeshBuilder.CreateTorus('chandelier-ring', { diameter: 1.6, thickness: 0.08, tessellation: 24 }, scene);
  ring.position.set(x, 3.6, z);
  ring.material = mat(scene, 'chandelier-ring-mat', new Color3(0.75, 0.6, 0.2), new Color3(0.3, 0.22, 0.05));

  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8;
    const bulb = MeshBuilder.CreateSphere(`chandelier-bulb-${i}`, { diameter: 0.14, segments: 6 }, scene);
    bulb.position.set(x + Math.cos(angle) * 0.8, 3.55, z + Math.sin(angle) * 0.8);
    bulb.material = mat(scene, `chandelier-bulb-mat-${i}`, new Color3(1, 0.9, 0.6), new Color3(0.9, 0.75, 0.35));
  }
}

function neonSign(scene: Scene, x: number, z: number, rotY: number) {
  const pylon = MeshBuilder.CreateBox('neon-sign', { width: 0.12, height: 3, depth: 1.2 }, scene);
  pylon.position.set(x, 1.5, z);
  pylon.rotation.y = rotY;
  pylon.material = mat(scene, 'neon-sign-base-mat', new Color3(0.12, 0.05, 0.08));

  const stripe = MeshBuilder.CreateBox('neon-sign-stripe', { width: 0.03, height: 2.6, depth: 0.3 }, scene);
  stripe.position.set(x + Math.sin(rotY) * 0.08, 1.5, z + Math.cos(rotY) * 0.08);
  stripe.rotation.y = rotY;
  stripe.material = mat(scene, 'neon-sign-stripe-mat', new Color3(0.9, 0.1, 0.5), new Color3(0.85, 0.08, 0.45));
}

function driftwoodLog(scene: Scene, x: number, z: number, rotY: number) {
  const log = MeshBuilder.CreateCylinder('driftwood-log', { height: 2.2, diameter: 0.3, tessellation: 8 }, scene);
  log.position.set(x, 0.15, z);
  log.rotation.z = Math.PI / 2;
  log.rotation.y = rotY;
  log.material = mat(scene, 'driftwood-log-mat', new Color3(0.55, 0.45, 0.32));
}

/** Adds arena-specific decorative geometry. Returns nothing — meshes are parented to the scene and dispose with it. */
export function dressArena(scene: Scene, theme: ArenaTheme): void {
  switch (theme.id) {
    case 'AR15':
      hospitalReceptionDesk(scene, 0, 10.3);
      ivStand(scene, 'iv-stand-a', -2.4, 9.2);
      ivStand(scene, 'iv-stand-b', 2.4, 9.2);
      ceilingLightPanel(scene, 'ceiling-light-a', -3, 0);
      ceilingLightPanel(scene, 'ceiling-light-b', 3, 0);
      ceilingLightPanel(scene, 'ceiling-light-c', 0, -4);
      break;
    case 'AR12':
      slotMachine(scene, 'slot-a', -9.4, -2, Math.PI / 2);
      slotMachine(scene, 'slot-b', -9.4, 0, Math.PI / 2);
      slotMachine(scene, 'slot-c', -9.4, 2, Math.PI / 2);
      rouletteTable(scene, 9, -9);
      chandelier(scene, 0, 0);
      neonSign(scene, 0, 10.5, 0);
      break;
    case 'AR06':
      palmTree(scene, 'palm-a', -9.5, 6, 1.1);
      palmTree(scene, 'palm-b', 9, 7.5, 0.9);
      palmTree(scene, 'palm-c', -8, -8.5, 1);
      tikiTorch(scene, 'tiki-a', -5.5, 9.8);
      tikiTorch(scene, 'tiki-b', 5.5, 9.8);
      beachUmbrella(scene, 'umbrella-a', 8.5, -4);
      driftwoodLog(scene, -6, -9.5, 0.4);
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

  if (theme.id === 'AR15') {
    // Hospital tile grid: faint cross-hatch lines over the base tile color.
    ctx.strokeStyle = toCss(theme.floor.scale(0.85));
    ctx.lineWidth = 2;
    const step = size / 8;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(size, i * step); ctx.stroke();
    }
  } else if (theme.id === 'AR12') {
    // Casino carpet: diamond pattern in the theme's ring/accent color.
    ctx.fillStyle = toCss(theme.ring.scale(0.55));
    const step = size / 6;
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 6; col++) {
        if ((row + col) % 2 === 0) continue;
        const cx = col * step + step / 2;
        const cy = row * step + step / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - step / 2.4);
        ctx.lineTo(cx + step / 2.4, cy);
        ctx.lineTo(cx, cy + step / 2.4);
        ctx.lineTo(cx - step / 2.4, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (theme.id === 'AR06') {
    // Sand: scattered darker speckles for grain, no straight lines.
    ctx.fillStyle = toCss(theme.floor.scale(0.8));
    for (let i = 0; i < 260; i++) {
      const sx = Math.random() * size;
      const sy = Math.random() * size;
      const r = 1 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  texture.update();
  texture.wrapU = DynamicTexture.WRAP_ADDRESSMODE;
  texture.wrapV = DynamicTexture.WRAP_ADDRESSMODE;
  texture.uScale = 6;
  texture.vScale = 6;
  return texture;
}
