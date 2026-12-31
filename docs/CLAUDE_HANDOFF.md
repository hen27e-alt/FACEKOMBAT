# CLAUDE HANDOFF — local execution only

Claude is a local implementation/test assistant, not the product owner. Do not invent or change locked design decisions. Its scope is tasks requiring the user's local environment, device execution, profiling, integration or debugging.

## First
1. Install Node.js 20.19+ or 22.12+.
2. Run npm install.
3. Run npm run validate:content, npm run typecheck and npm run build.
4. Fix real failures; report exact command output.
5. Run npm run dev; inspect portrait menus and 3D arena blockout.
6. Test Android/iOS browser and PWA on real devices where available; report orientation limitations honestly.

## Implementation gates
A. Runtime integrity: schemas, counts 45/150/30 and Pilot flags 15/25/15, locked gating, WebGL context recovery.
B. 3D movement: delta-time controller, acceleration, gravity, jump, dodge, bounds, smooth orbit camera, zoom, obstacle avoidance, touch abstraction.
C. Combat: light/heavy attacks, hit/hurt boxes, hitstun, knockback, health, cooldown, reset, training dummy and tests.
D. Destruction: Intact→Damaged→Critical→Destroyed→Debris→Reset; grab/carry/throw/push/break; separate server gameplay state from local cosmetic fragments.
E. NPC: Idle→NoticeFight→React→Flee/Hide/CallForHelp→Recover/Return; restaurant and hospital examples; pooling/LOD; do not block combat lanes.
F. Powers: data-driven lifecycle; all 25 Pilot powers selectable; telegraph, counterplay, cooldown, range and server validation tests.
G. 2D Classic 1v1 (changed 2026-12-31 from 2v2 tag-team, per user request — see docs/DESIGN_NOTES.md Phase 16): separate combat plane and camera, single fighter per side.
H. Online: select provider after comparison; 2 clients first, then 3, later stress-test 8; authoritative server and reconnect.

For every gate, deliver a commit, exact test commands/results, real screenshots/recording and known limitations. Never state a feature is complete unless implemented and tested. Do not add unlicensed IP, monetize gameplay power, or alter catalog counts/availability.
