# combat2 — frame-data hitbox/hurtbox system

A standalone, data-driven collision engine built to spec: AABB + circle
shapes, startup/active/recovery frame data, hit priority/trades, full and
partial (armor) invincibility, pushboxes, throwboxes, and a full hit-reaction
pipeline (hitstun, knockback, blockstun + pushback, launch/juggle, gravity).

## Why this lives next to `arena/combat.ts` and `arena2d/combat2d.ts` instead of replacing them

FACE KOMBAT's live 3D and 2D modes use a simpler sphere-overlap-based combat
system that is stable, CI-verified (see `docs/DESIGN_NOTES.md`), and shipping.
This module is a more sophisticated replacement **built and verified in
isolation** rather than swapped in directly, in keeping with the project's
standing rule not to rewrite a working system without a clear plan. It has no
dependency on Babylon.js, the DOM, or the existing controllers — it's pure
TypeScript logic you can unit-test and reason about on its own.

## Files

- `types.ts` — all data shapes (`HitboxDef`, `HurtboxDef`, `PushboxDef`,
  `ThrowboxDef`, `FrameData`, `CharacterState`, …).
- `collision.ts` — shape math: facing-mirrored world coordinates, AABB/AABB,
  AABB/circle, and circle/circle overlap tests, and pushbox separation.
- `hitSystem.ts` — the engine: `stepFrame(a, b)` advances both characters one
  frame (collision detection → trades → hit reactions → stun countdown →
  gravity/drift → pushbox separation), `startAttack(state, def)` begins a move.
- `attacks.ts` — three example attacks with full frame data: Light Punch,
  Heavy Kick (two hitboxes across different active frames), and a special
  move "Face Breaker" (partial self-armor during startup, launches + starts a
  juggle, breaks the opponent's armor).
- `debugDraw.ts` — `collectDebugBoxes(state)` returns plain rectangles/circles
  with the standard debug palette (red hitbox / blue hurtbox / cyan
  invincible / gold armored / green pushbox) for any renderer to draw; a
  `drawDebugBoxesCanvas2D` helper is included for a plain `<canvas>`.
- `demo.ts` — a runnable, dependency-free verification (`npx tsx
  src/combat2/demo.ts`) exercising every mechanic: a clean hit, a blocked hit
  (pushback + chip, no hitstun), a launcher + juggle, armor absorbing a hit,
  a same-frame priority trade, and pushbox separation. All 16 checks pass.

## Integrating it for real

To actually drive gameplay with this engine (as opposed to using it as a
reference/prototype), the natural next step is to adapt `arena2d/combat2d.ts`
(2D mode is the better fit — it already has discrete left/right facing and no
true 3D depth) to:

1. Build a `CharacterState` per fighter from its existing stats.
2. Call `startAttack` when an attack button/input fires, choosing the
   `AttackDefinition` for that fighter's move.
3. Call `stepFrame(player, rival)` once per game tick instead of the current
   sphere-overlap check.
4. Feed `collectDebugBoxes` into a debug overlay toggle for QA.

This is a deliberately separate, larger follow-up — not done as part of this
pass — since it would change hit timing/feel for the live, already-tuned 2D
combat and deserves its own playtesting round rather than being silently
swapped in.
