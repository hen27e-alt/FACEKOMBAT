
## Style Direction (per user, 2026-12-30)
- EVERYTHING exaggerated and funny — not realistic/serious
- NBA JAM style humor: over-the-top announcer ("He's on fire!"), ridiculous combo callouts, ragdoll/bouncy exaggerated reactions
- Prioritize goofy/dramatic animations over plain ones when choosing from Mixamo library

## Combat Style Inspiration (per user, 2026-12-30)
- Inspired by Mortal Kombat / Street Fighter / Tekken
- Wants X-RAY bone-break effect on critical hits (like MK X-ray moves) — this is a VFX/shader feature to build in game code later, not a Mixamo animation
- Prioritize downloading: finishing moves, uppercuts, knockouts, brutal combos, over-the-top hit reactions

## Power/Energy Style (per user, 2026-12-30)
- Dragon Ball Z inspired: ki energy blasts, screaming power-up auras (Super Saiyan-style), ground cracking/exploding under charging character, beam attacks (Kamehameha-style)
- This is VFX/shader + particle system work for later game-code phase, not Mixamo animations
- DO check Mixamo for "charge up"/"power up"/"meditate"/"scream" animations as a mocap base to layer energy VFX onto

## Animation Weight/Authenticity Direction (per user, 2026-12-30)
- Base combat animations should be authentic/realistic — grounded in real martial arts (karate, boxing, Muay Thai, capoeira, judo, kung fu) with real weight/balance
- Exaggerated/funny/MK-NBA-JAM layer goes ON TOP as VFX, impact effects, combos, announcer — not by making the base mocap itself cartoonish
- Approach: realistic motion foundation + exaggerated visual feedback layer in game code

## Progress Checkpoint (2026-12-30 19:29)
- 60/150 characters downloaded (paused by user, resume later)
- 25 animations downloaded + organized in animations_raw/ (includes gestures_pack of 15 taunts/reactions)
- Downloaded so far: Punching, Combo Punch, Flip Kick, Capoeira, Taunt, Defeated, Shoved Reaction, Standing React Death, Standing Yell (power-up base), Gestures Pack (15 taunts/idle reactions)
- BLOCKED: Chrome started showing a native "Save As" dialog on every new Mixamo download instead of auto-saving — needs user to either click Save manually or disable "Ask where to save each file" in Chrome Settings > Downloads
- Still need: more punch/kick variety, blocks, hit reactions, run/walk/idle locomotion, Sword And Shield Pack (49 anims), Longbow Locomotion Pack (12 anims)

## Arena Throwable/Destructible Props Plan (proposed 2026-12-30, awaiting user approval before implementing #19/#21)

- Moon: moon rocks, oxygen tank, moon buggy wheel, flag, lander debris (slow low-gravity throws)
- Mars: red rocks, torn robot arm, alien debris, rover panel, dust cloud
- North Pole: ice blocks, icicles, sled, snowball (shatters), frozen fish
- Atlantis: coral chunks, trident, gold statue piece, shell, breakable ancient column, seaweed net
- Fast Food: tray, soda cup, ketchup bottle (bursts), chair, menu board, fry basket (hot oil = extra damage)
- Hospital: IV stand, wheelchair, oxygen tank, gurney, medical chart board
- Furniture Store: lamp, chair, couch cushion, bookshelf (falls/breaks), mirror (shatters), vase
- Gas Station: gas canister (EXPLODES), tire, squeegee, car battery, air hose, cash register
- Urban Park: bench, trash can, basketball, skateboard, bike, fountain water jet
- Stadium: soccer ball, cone, goal flag, scoreboard piece, bench, confetti cannon
- Cinema: giant popcorn bucket, soda cup, poster frame, film reel, theater seat, 3D glasses box
- School: chair, backpack, chalkboard eraser, globe, fire extinguisher, locker door

Rule: every prop is throwable as a weapon (damage scales with size/weight); environment-piece props (bookshelf, mirror, scoreboard, ancient column) also break/collapse when hit = destructible environment per user request.

## Arena NPCs as interactive/throwable objects (added 2026-12-30, user request)
User wants every arena populated with themed NPC characters that are fully rigged (skeleton animations working during combat) so players can punch/throw them too, not just static props:
- North Pole: ALSO add throwable bears + penguins (animal-shaped throwables, not just ice/props)
- Fast Food: fast-food workers behind counter
- Hospital: patients + doctors/nurses
- School: teachers + students
- (apply same idea to every other arena: gas station attendant, furniture store clerk, cinema usher, stadium staff/fans, park-goers, Atlantis/Moon/Mars inhabitants if thematically appropriate)
Rule: these NPCs are rigged (Mixamo skeleton) so they react/ragdoll realistically when hit, reinforcing the "use everything in the arena" destructible-environment philosophy - people count as part of what you can throw/hit, same as props.

## IMPLEMENTED 2026-12-30: All 12 built arenas wired with themed props + NPCs
Per the user's "update what you built, regardless of what was in the code" instruction:
- arenaThemes.ts now defines all 12 built arenas (Moon, Mars, North Pole, Atlantis, Fast Food,
  Hospital, Furniture Store, Gas Station, Urban Park, Stadium, Cinema, School) as real,
  playable ArenaTheme entries with distinct colors + fog — previously only 3 placeholder
  arenas (unrelated IDs AR15/AR12/AR06) were actually wired into the menu/game code.
- Each arena theme now carries `propDefs` (3-4 themed throwable props, shape + Hebrew/English
  label) and `npcDefs` (2-3 themed bystander NPCs, with a `scale` so e.g. polar bears read
  bigger than penguins) matching the per-arena list drafted earlier and the user's North
  Pole (bears/penguins) + "workers everywhere" (cashiers, doctors, teachers, mechanics, etc.)
  request.
- props.ts generalized: prop meshes are now built per-arena as box/sphere/cylinder based on
  propDefs[i].shape instead of always a box; NPC capsules scale per npcDefs[i].scale; both
  carry a `label` field (Hebrew) for future HUD/UI use.
- TypeScript + production build verified clean (`tsc -b && vite build`).
- NOT yet done (future steps, same scope as before): decorative background set-dressing
  (arenaDressing.ts) and procedural floor textures still only exist for the old 3 arena IDs —
  the new 12 arenas get color/fog theming but no hand-built background props yet. Full
  destructible-environment tiers and throwable-weapon variety beyond the current generic
  physics (pickup/throw/break/chain-knockback, unchanged) are still task #21.

## IMPLEMENTED 2026-12-30: Game localized to English
Per user request, the entire playable game (UI, menus, fighter names, arena names, combat
status lines, HUD) is now in English instead of Hebrew/bilingual:
- index.html rewritten in English, lang="en", RTL removed (text-align flipped left in
  .mode-card/.fighter-card CSS).
- arenaThemes.ts: `nameHe` -> `name` (English arena names), ArenaPropDef/ArenaNpcDef
  `labelHe` fields removed (English `label` is now the only label).
- main.ts: fighter cards/upgrade rows now show fighter.name (already English in
  fighters.json) + archetype, instead of the Hebrew nameHe.
- combat.ts / combat2d.ts / hud.ts / world.ts / world2d.ts / progression/*.ts: all
  Hebrew HUD/status strings translated to English equivalents (same meaning/humor
  preserved, e.g. the hospital win/lose one-liners).
- content/fighters.json: nameHe field removed (45 fighters).
- content/arenas.json (the 70-arena design catalog) NOT touched — it isn't loaded by
  the live game, kept as Hebrew reference/design material for now.
- Verified: tsc --noEmit clean, `npm run build` succeeds, no Hebrew characters remain
  anywhere under src/, index.html, or content/fighters.json.

## IMPLEMENTED 2026-12-30: Background set-dressing + floor textures for all 12 arenas
Every built arena now has at least one recognizable decorative landmark (non-interactive,
purely visual) plus a themed procedural floor texture, instead of just a flat color:
- Moon: lunar lander + planted flag, cratered dust floor.
- Mars: rover with dish antenna, cratered dust floor (shared pattern with Moon).
- North Pole: igloo + icicle clusters, cracked-ice floor.
- Atlantis: two broken pillars + coral cluster.
- Fast Food: service counter + neon menu sign.
- Hospital: unchanged (reception desk, IV stands, ceiling panels, tile floor) — just
  re-keyed from the old 'AR15' id to 'HOSPITAL'.
- Furniture Store: two shelf units with cushions.
- Gas Station: two fuel pumps, painted lane-stripe floor.
- Urban Park: two park trees + a bench, grass-speckle floor.
- Stadium: a goal frame.
- Cinema: a movie screen + a marquee sign.
- School: a blackboard + a row of desks, plank-grid floor.
- Removed the now-dead casino/tropical-island-only helpers (slot machine, roulette
  table, chandelier, palm tree/tiki torch/umbrella/driftwood) since those two arena
  IDs no longer exist in arenaThemes.ts.
Verified: tsc --noEmit clean, npm run build succeeds, no Hebrew introduced.

## PHASE 11 QA PASS 2026-12-30: CI fix + real bug found & fixed

**CI (scripts/capture-gameplay.mjs):** fixed in a prior commit (b8df7fa) — was
referencing deleted arena ids (AR12/AR06) and old Hebrew button text. Verified
GREEN on actual GitHub Actions (run 52824127793, not just locally): validate-content,
typecheck, production build, and the full Playwright gameplay-capture (upgrades +
crazy-fighter + 3D + 2D flows) all passed with zero runtime/console errors. Could not
run Playwright locally in this sandbox (cdn.playwright.dev not on this session's
network allowlist) — relied on the real CI run instead, which is the authoritative
check anyway.

**Real gameplay bug found + fixed (combat2d.ts):** `swapTag()`'s guard blocked the
swap whenever `team.active.health <= 0` — but every call site invokes swapTag()
*specifically because* the active fighter's health just hit 0 (comeback-tag the bench
fighter in). This made the KO'd-fighter-with-a-living-bench-partner case a permanent
soft-lock: in 2D 2v2, defeating either team's active fighter while their bench
partner was still alive would freeze that fighter's health at 0 forever (never
swapped out), the rival AI would silently stop acting (all its logic is gated on
`rival.health > 0`, and `rival` was captured once per frame from the never-swapped
`.active`), and the round would never reach `finish()` either (only reachable via the
bench-already-dead branch). Fixed by dropping the `team.active.health <= 0` clause
from the guard — the other two conditions (tag cooldown, bench already dead) are
sufficient on their own. This is a correctness fix, not a balance change: no damage/
health/cooldown numbers were touched.

**Honest asset-pipeline finding (not fixed, reported as-is):** the 53 Mixamo `.fbx`
character files + 28 animation `.fbx` files backed up to `assets/characters/` earlier
today are **not loaded by the game at all**. `src/arena/fighters.ts` renders every
pilot fighter as a plain colored capsule; only FK01 background-loads ONE sample
`.glb` model (`public/models/fighters/fk01-placeholder.glb`, explicitly documented in
its own CREDITS.md as a licensed CesiumMan placeholder, not FACE KOMBAT art). The
engine's loader setup (`@babylonjs/loaders`) only registers glTF/OBJ/SPLAT/STL
support — there is no FBX loader imported anywhere, so the committed .fbx files
cannot be loaded as-is without an offline FBX->glTF conversion step first. Wiring the
real roster in is a separate, substantial task (not attempted in this QA pass per the
brief's "do not start building unrelated new features").

**Mobile/PWA:** manifest.webmanifest + service worker (sw.js, registered in prod
only) are present and correctly wired; orientation-change rotate-prompt overlay
works via matchMedia. Gap found: no `<link rel="apple-touch-icon">` in index.html —
only an SVG favicon is declared, which iOS Safari does not reliably use for
"Add to Home Screen" (wants a PNG apple-touch-icon). Not fixed in this pass
(needs an actual PNG asset); documented as a known limitation.

**Performance:** production build is a single ~5.4MB JS chunk (Babylon.js core +
loaders, all eagerly bundled) - Vite's own build output flags this. Not addressed in
this pass (code-splitting is a nontrivial refactor, out of "stabilize don't rebuild"
scope) - documented as a known limitation for a future pass.
