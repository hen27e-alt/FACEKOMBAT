/**
 * Shape math: mirroring by facing, AABB/circle overlap tests, and pushbox
 * separation. Pure functions, no game-state mutation - `hitSystem.ts` is the
 * only place that mutates `CharacterState`.
 */
import type { CharacterState, Shape, Vec2 } from './types';

/** Resolves a shape's world-space center, mirroring its x offset when the
 * owner faces left - the standard fighting-game convention of authoring
 * every box "as if facing right" once and flipping it automatically. */
export function worldCenter(owner: CharacterState, shape: Shape): Vec2 {
  return {
    x: owner.position.x + shape.offset.x * owner.facing,
    y: owner.position.y + shape.offset.y,
  };
}

interface Aabb { minX: number; maxX: number; minY: number; maxY: number; }

function toAabb(owner: CharacterState, shape: Shape): Aabb {
  const center = worldCenter(owner, shape);
  if (shape.kind === 'aabb') {
    return {
      minX: center.x - shape.halfWidth, maxX: center.x + shape.halfWidth,
      minY: center.y - shape.halfHeight, maxY: center.y + shape.halfHeight,
    };
  }
  return {
    minX: center.x - shape.radius, maxX: center.x + shape.radius,
    minY: center.y - shape.radius, maxY: center.y + shape.radius,
  };
}

function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx; const dy = ay - by;
  return dx * dx + dy * dy;
}

/** True if shape `a` (owned by `aOwner`) overlaps shape `b` (owned by
 * `bOwner`), handling all three AABB/circle combinations. */
export function shapesOverlap(
  aOwner: CharacterState, a: Shape, bOwner: CharacterState, b: Shape,
): boolean {
  if (a.kind === 'aabb' && b.kind === 'aabb') {
    const boxA = toAabb(aOwner, a); const boxB = toAabb(bOwner, b);
    return boxA.minX <= boxB.maxX && boxA.maxX >= boxB.minX
        && boxA.minY <= boxB.maxY && boxA.maxY >= boxB.minY;
  }
  if (a.kind === 'circle' && b.kind === 'circle') {
    const ca = worldCenter(aOwner, a); const cb = worldCenter(bOwner, b);
    const r = a.radius + b.radius;
    return distSq(ca.x, ca.y, cb.x, cb.y) <= r * r;
  }
  // AABB vs circle (either order): closest-point-on-box-to-circle-center test.
  const [boxShape, boxOwner, circleShape, circleOwner] =
    a.kind === 'aabb' ? [a, aOwner, b as Extract<Shape, { kind: 'circle' }>, bOwner]
      : [b, bOwner, a as Extract<Shape, { kind: 'circle' }>, aOwner];
  const box = toAabb(boxOwner, boxShape);
  const circleCenter = worldCenter(circleOwner, circleShape);
  const closestX = Math.max(box.minX, Math.min(circleCenter.x, box.maxX));
  const closestY = Math.max(box.minY, Math.min(circleCenter.y, box.maxY));
  return distSq(closestX, closestY, circleCenter.x, circleCenter.y) <= circleShape.radius * circleShape.radius;
}

/** Minimum-translation-vector separation of two characters' pushboxes along
 * whichever axis has less overlap, splitting the correction evenly so
 * neither side "wins" the shove. Run every frame regardless of hit/block/
 * hitstun state - characters simply cannot occupy the same space. */
export function resolvePushboxes(a: CharacterState, b: CharacterState): void {
  const boxA = toAabb(a, a.basePushbox.shape);
  const boxB = toAabb(b, b.basePushbox.shape);
  const overlapX = Math.min(boxA.maxX, boxB.maxX) - Math.max(boxA.minX, boxB.minX);
  const overlapY = Math.min(boxA.maxY, boxB.maxY) - Math.max(boxA.minY, boxB.minY);
  if (overlapX <= 0 || overlapY <= 0) return; // not overlapping

  if (overlapX < overlapY) {
    const push = overlapX / 2;
    const dir = a.position.x < b.position.x ? -1 : 1;
    a.position.x += push * dir;
    b.position.x -= push * dir;
  } else {
    // Vertical pushbox overlap is rare in a 2D fighter (characters mostly
    // share the same ground plane) but handled for completeness - e.g. an
    // airborne character landing exactly on top of a grounded one.
    const push = overlapY / 2;
    const dir = a.position.y < b.position.y ? -1 : 1;
    a.position.y += push * dir;
    b.position.y -= push * dir;
  }
}
