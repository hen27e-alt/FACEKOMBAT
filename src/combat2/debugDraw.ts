/**
 * Debug visualization: converts the live box state into plain, renderer-
 * agnostic rectangles/circles the caller draws however it likes (Canvas 2D,
 * a DOM overlay, Babylon.js gizmos, etc.) - this module never touches a
 * canvas itself, so it works the same whether the game renders with
 * Canvas2D, WebGL, or anything else.
 */
import { worldCenter } from './collision';
import { activeHitboxes, currentHurtboxes } from './hitSystem';
import type { CharacterState } from './types';

export type DebugBoxKind = 'hitbox' | 'hurtbox' | 'hurtbox-invincible' | 'hurtbox-armor' | 'pushbox';

export interface DebugBox {
  kind: DebugBoxKind;
  shape: 'aabb' | 'circle';
  x: number; // world-space center
  y: number;
  halfWidth: number; // for circles, halfWidth === halfHeight === radius
  halfHeight: number;
  color: string;
}

/** Standard fighting-game debug palette: red = hitbox, blue = hurtbox,
 * cyan = invincible, gold = armored, green = pushbox. */
export const DEBUG_COLORS: Record<DebugBoxKind, string> = {
  hitbox: '#ff3b3b',
  hurtbox: '#3b82ff',
  'hurtbox-invincible': '#2dd4ff',
  'hurtbox-armor': '#ffcc2d',
  pushbox: '#2dff6a',
};

function toDebugBox(owner: CharacterState, kind: DebugBoxKind, shapeHolder: { shape: CharacterState['basePushbox']['shape'] | import('./types').Shape }): DebugBox {
  const shape = shapeHolder.shape;
  const center = worldCenter(owner, shape);
  if (shape.kind === 'aabb') {
    return {
      kind, shape: 'aabb', x: center.x, y: center.y,
      halfWidth: shape.halfWidth, halfHeight: shape.halfHeight, color: DEBUG_COLORS[kind],
    };
  }
  return {
    kind, shape: 'circle', x: center.x, y: center.y,
    halfWidth: shape.radius, halfHeight: shape.radius, color: DEBUG_COLORS[kind],
  };
}

/** All boxes currently live for one character, ready to hand to a renderer.
 * Call once per character per frame while debug mode is on. */
export function collectDebugBoxes(state: CharacterState): DebugBox[] {
  const boxes: DebugBox[] = [];
  for (const hitbox of activeHitboxes(state)) {
    boxes.push(toDebugBox(state, 'hitbox', hitbox));
  }
  for (const hurtbox of currentHurtboxes(state)) {
    const kind: DebugBoxKind = hurtbox.invincible
      ? 'hurtbox-invincible'
      : (hurtbox.armor && hurtbox.armor.hitsAbsorbed > 0 ? 'hurtbox-armor' : 'hurtbox');
    boxes.push(toDebugBox(state, kind, hurtbox));
  }
  boxes.push(toDebugBox(state, 'pushbox', state.basePushbox));
  return boxes;
}

/** Optional convenience renderer for a plain `CanvasRenderingContext2D`,
 * drawing in "y-up" game-world coordinates flipped to canvas's y-down
 * pixel space. Entirely optional - most projects will instead feed
 * `collectDebugBoxes` into their own renderer (Babylon gizmos, a DOM
 * overlay, etc.), which is why this isn't wired into `hitSystem.ts`. */
export function drawDebugBoxesCanvas2D(
  ctx: CanvasRenderingContext2D,
  boxes: DebugBox[],
  options: { pixelsPerUnit?: number; originX?: number; originY?: number } = {},
): void {
  const scale = options.pixelsPerUnit ?? 80;
  const originX = options.originX ?? ctx.canvas.width / 2;
  const originY = options.originY ?? ctx.canvas.height - 40;
  ctx.save();
  ctx.lineWidth = 2;
  for (const box of boxes) {
    const px = originX + box.x * scale;
    const py = originY - box.y * scale;
    ctx.strokeStyle = box.color;
    ctx.globalAlpha = box.kind === 'pushbox' ? 0.6 : 0.85;
    if (box.shape === 'aabb') {
      ctx.strokeRect(px - box.halfWidth * scale, py - box.halfHeight * scale, box.halfWidth * 2 * scale, box.halfHeight * 2 * scale);
    } else {
      ctx.beginPath();
      ctx.arc(px, py, box.halfWidth * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}
