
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

## PHASE 11 QA PASS 2 2026-12-30: real character models + remaining gaps closed

**Real Mixamo character models wired in for all 15 pilot fighters (FK01-FK15):**
replaced the capsule-placeholder rendering entirely. Built a Blender 4.0
headless batch-conversion pipeline (installed via apt, not present before):
imports each character's Mixamo `.fbx`, downsizes its 2K-4K textures to
512px/JPEG (was producing 58MB single-character files at full Mixamo
texture res - now ~0.6-2.7MB each, 21MB total for all 15), retargets three
extra Mixamo animation-only downloads (Punching -> `Attack`, "Shoved
Reaction With Spin" -> `Hit`, Taunt -> `Victory`) onto each character's own
skeleton by bone-name-suffix matching (Mixamo's auto-rigger gives every
file's skeleton a `mixamorigN:` prefix that differs per file even though
the bone names after that prefix match), and exports one `.glb` per fighter
with 4 named AnimationGroups (`Idle`/`Attack`/`Hit`/`Victory`). Verified
every one of the 15 output files actually loads in Babylon.js itself (a
headless NullEngine load of each .glb, not just a glTF-schema check) with
the correct mesh/skeleton/animation-group names before wiring anything into
game code. `src/arena/fighters.ts`'s `createFk01Fighter` (previously the
only fighter with any real-model code, see the prior pass's CesiumMan
placeholder) generalized to `createRealModelFighter`, used for all 15 IDs;
same safe capsule-first/hot-swap/dispose-on-teardown pattern as before, just
parameterized by fighter id. Retired and deleted the old CesiumMan sample
placeholder + its CREDITS.md entry, replaced with the real Mixamo sourcing/
license note. `Attack`/`Hit`/`Victory` groups are retargeted and verified
loadable but **not yet triggered from gameplay** (combat.ts/combat2d.ts
still use the existing scale-squish/flash-tint feedback, untouched, to avoid
risking the 2D soft-lock fix from the prior pass) - wiring those in is a
clearly-scoped follow-up, not attempted here.

Honest limitation carried over from the character-asset audit: Mixamo's
free library has no animal/creature meshes, so the three animal-archetype
fighters (Gorilla King, Sharkbait, Kangaroo Jack) got human-form stand-ins
like the rest of the cast - same as the capsule placeholders before them,
just a real model instead of a tinted capsule now. 2D Classic mode's
fighters (`src/arena2d/scene2d.ts`) are still generic capsules, not mapped
to a specific FK01-FK15 model - out of scope for this pass (the 2D mode's
whole fighter rig/animation system is separate and untouched).

**Arena floor textures:** added the 4 missing per-arena floor patterns
(Atlantis: cracked flagstone seams; Fast Food: checkerboard diner tile;
Stadium: mowed-pitch stripes; Cinema: diamond-speckle carpet) - all 12
arenas now have a distinct floor pattern, not just a flat base color.

**PWA icon gap:** added `public/icons/apple-touch-icon.png` (180x180,
generated from the existing SVG via sharp) and linked it in `index.html` -
iOS Safari's "Add to Home Screen" now gets a real icon instead of falling
back to a page screenshot.

**Bundle size:** `@babylonjs/loaders` was a static top-level import in
`fighters.ts`, pulling the whole glTF loader into the single eager main
chunk even before any match starts. Changed to a lazy `import()` cached
behind a promise, awaited once before the first real model load. Vite now
splits it into its own ~258KB chunk fetched only when a 3D match actually
begins, shrinking the critical main-bundle path by about that much. The
main chunk is still large (Babylon.js core itself, ~5.2MB) - a full
code-split of the engine itself is a bigger refactor, intentionally not
attempted here per "don't rewrite working systems unnecessarily".

## PHASE 11 QA PASS (cont'd): 3D combat replaced with a real frame-data hit/hurtbox system

The 3D arena's `src/arena/combat.ts` previously resolved every hit with a
single hardcoded sphere-vs-sphere overlap test (`HITBOX_RADIUS`/
`HURTBOX_RADIUS` in `constants.ts`) and one fixed attack (damage/cooldown/
stun all hardcoded constants, no per-attack data, no weight, no launch/
juggle). This was replaced, in place, with:

- `src/arena/attack-data.ts` - `AttackData` type (startup/active/recovery
  in seconds, damage, knockback x/y, hitstun/blockstun, an AABB `Box`
  hitbox, `canJuggle`, `priority`) plus three authored attacks (Light
  Punch, Heavy Kick, Launcher) and `DEFAULT_HURTBOX`.
- `src/arena/combat-physics.ts` - `boxesOverlap` (a Y-axis-rotation-aware
  AABB overlap test matching the 3D arena's facing convention, unlike a
  2D ±1 facing flag), `computeKnockback` (scales by target weight and adds
  a juggle bonus for airborne `canJuggle` hits), `isAttackActive` /
  `attackDuration`, and `FighterPhysics` (weight/moveSpeed/jumpSpeed/
  hurtbox) with a `DEFAULT_PHYSICS` baseline.
- `src/arena/combat-sounds.ts` / `src/arena/combat-vfx.ts` - optional hit/
  block/parry/KO sound hooks and hit-spark/screen-shake/damage-number/
  parry-burst/block-flash VFX hooks, both entirely optional on
  `CombatRefs` and safe no-ops when absent. **Honest gap:** no real sound
  files exist yet (`combat-sounds.ts`'s `Sound()` calls point at
  `sounds/*.mp3` paths that aren't in `public/`, so they simply never
  become ready - `playSafe` already guards for this by design) and
  `combat-vfx.ts`'s actual particle/shake implementation wasn't supplied,
  so `world.ts` wires in a no-op stub (`createNoopCombatVFX`) rather than
  leaving `vfx` unimplemented-but-required. `world.ts`'s own pre-existing
  hitstop-driven camera shake (via `combat.takeHitstop()`) still works
  unchanged and isn't doubled up by the new (currently inert) `vfx` hook.
- `src/arena/fighters-extended.json` - example archetype physics (Brawler/
  Speedster/Tank) showing how `FighterPhysics` varies per fighter; not yet
  wired to the actual 15-pilot roster (every fighter still uses
  `DEFAULT_PHYSICS` in `world.ts` - per-fighter weight/speed tuning is a
  follow-up, not done in this pass).
- **Bug caught and fixed while integrating:** the supplied code's restart
  handler reset both fighters to literal `y=0`; this project's ground
  plane is `GROUND_Y=1.1` (`constants.ts`), not 0, so unpatched this would
  have sunk both fighters into the floor on every "Rematch". Fixed to use
  `GROUND_Y` (same fix applied to the `isAirborne` check's threshold).
- Verified with a real, runnable check (`npx tsx
  src/arena/combat-verify-demo.ts`, 16/16 passing) covering frame-window
  timing, rotation-aware box overlap (including the "attack now faces
  away, so it misses" case), weight-scaled knockback, the juggle bonus,
  and the extended-fighters archetype data - then `npm test` (content
  validation + typecheck + production build), all green.
- 2D Classic mode's `arena2d/combat2d.ts` is untouched - this only
  replaces the 3D mode's hit resolution.

## PHASE 12: Combo/stamina/parry/juggle overhaul + Moon meteor chaos + NBA-Jam presentation

Driven by a detailed spec requesting a full arcade combo foundation plus
menu/end-of-match "NBA Jam" presentation. Implemented in new, clearly
separated modules so core frame data, combo rules, stamina, and the
Moon-only meteor system don't tangle with each other or with combat.ts's
frame-by-frame hit resolution:

- `arena/combo.ts` - damage scaling by hit index (1-3:100%, 4-7:85%,
  8-12:70%, 13+:55%), escalating combo tiers (5+/10+/15+ "ON FIRE"),
  per-attack hitstop by weight class (light 0.045s/medium 0.07s/heavy or
  launcher 0.11s - Perfect Parry gets its own 0.13s in combat.ts), and the
  juggle-gravity-multiplier table (1.25x/1.5x/1.8x at 3/5/7 juggle hits).
- `arena/stamina.ts` - 100 max, costs for blocking (10/s), heavy attack (22),
  launcher (25), a Perfect Parry refund (15), a failed-parry cost (12);
  regen is +14/s but only starts 1s after the last spend; hitting 0 locks
  heavy/launcher for 2s and auto-breaks an active block. HONEST GAP: the
  spec also costs a "dash" (18) and a "special attack" (32) - neither
  exists as a move in this project yet (no dash control, no special move
  beyond light_punch/heavy_kick/launcher), so those two costs are defined
  in STAMINA_COST for forward-compatibility but have no caller.
- Combo system (in combat.ts): a 0.9s rolling "no hit lands -> combo
  breaks" window (naturally covers blocked attacks and the opponent
  leaving hitstun too, without separately detecting each case), a cancel
  chain (light_punch -> heavy_kick -> launcher, gated on the cancel
  actually landing and on stamina), a big on-screen combo counter
  (#combo-counter), and dramatic combo-break feedback (announcer line +
  sting) once a string of 3+ hits ends.
- Juggle system (in combat.ts, rules in combo.ts): only canJuggle attacks
  (heavy_kick, launcher - the roster has no separate juggleStart/
  juggleContinue split yet) extend an existing juggle; capped at 8 hits;
  ends when the rival's Y returns near GROUND_Y or 0.7s passes without a
  follow-up hit, at which point a short forced landing-recovery stun is
  applied. Vertical knockback decay is sped up by the juggle-gravity
  multiplier as the juggle goes on, so long juggles come back to earth
  faster instead of floating.
- Perfect Parry refinements: 0.65s rival stun, 0.13s hitstop, a 15-stamina
  refund, and a 0.8s "counter window" granting the next landed hit 1.4x
  damage. A whiffed parry attempt (block held, window closes with nothing
  to punish) costs 12 stamina.
- `arena/meteors.ts` - Moon-arena-only (`arenaId === 'MOON'`, never
  constructed otherwise): listens for `devicemotion`, and on a strong
  shake (or combined rotation-rate spike) spawns ~8-9 meteors over 8s
  (12 damage + knockback each, hits both fighter and rival), then a 22s
  cooldown. Requests iOS's `DeviceMotionEvent.requestPermission()` right
  in the "start the fight" gesture. `combat.ts` gained a mirror
  `applyExternalHitOnPlayer` (alongside the existing prop-throw
  `applyExternalHitOnRival`) so meteors can damage either side.
- `arena/chaos.ts` - Chaos/Party Mode modifiers (low gravity, big heads,
  explosive hits, slippery floor, speed demon), toggled from Settings;
  read as plain multipliers by movement.ts/combat.ts/world.ts so they
  default to a no-op (1x) everywhere outside Chaos Mode.
- `announcer.ts` + `audio/sfx.ts` - no recorded VO/SFX assets exist, so
  the announcer speaks via the browser's SpeechSynthesis (plus an
  on-screen caption banner for when TTS is unsupported/muted) and every
  sound (hover/click/confirm, hit/parry/combo/KO stings, a tiny looping
  menu-music bed) is synthesized from Web Audio oscillators/noise -
  real, audible, no files required. Volumes (music/SFX/announcer) and
  screen-shake/reduce-flashing/Chaos-Mode are in the new Settings screen
  and persist in the profile.
- Style Points (`progression/style.ts`) + local leaderboard/win-streak/
  fighter mastery/daily missions (`progression/store.ts`,
  `progression/missions.ts`) are computed from the live MatchStyleStats
  the combat controller now tracks, and surfaced on the main menu and the
  end-of-match result text.
- `arena/combat-vfx-live.ts` replaces the earlier no-op `CombatVFX` stub
  with a real implementation: procedural impact sounds, floating damage
  numbers, and a DOM-level screen shake kept deliberately separate from
  the existing Babylon camera-target shake (driven by `takeHitstop()`) so
  the two don't double up.
- Verified via `combat-verify-demo.ts` (16/16, unchanged) plus a full
  `npm test` (content validation + typecheck + production build), all
  green, after every change in this phase.
- 2D Classic mode and the earlier `combat2/` reference module are
  untouched.

## PHASE 13: Mobile arcade menu system (Home/Fighter Select/Arena Select/Missions Board/Profile)

A full re-skin + restructure of the menu UI to the spec's "NBA-Jam energy,
loud, chunky, arcade" mobile look and a proper modular screen system:

- Palette: near-black background, bright yellow-orange (#FFB703) primary /
  stronger orange (#FB8500) secondary, thick black ("ink") outlines on every
  important title/button via stacked text-shadow or a solid border + offset
  box-shadow (no SVG/filter trickery needed, works everywhere). Applied as
  CSS custom properties (`--arcade-yellow`/`--arcade-orange`/`--arcade-ink`)
  so it's one place to retheme. Every button that matters is >=48-56px tall,
  12-16px rounded corners.
- Home screen rebuilt as a vertical stack of large buttons (PLAY, FIGHTERS,
  ARENAS, MISSIONS, PROFILE, SETTINGS) with a staggered pop-in entrance;
  the existing "My upgrades"/"Crazy Fighter" buttons stay as a secondary row
  underneath rather than being dropped.
- `ui/transitions.ts` (new): a small, generic `transitionToScreen(from, to,
  style)` used by every `show()` call in main.ts — three "flavors" (slam /
  punch-zoom / explode), CSS transforms + opacity only, 300-420ms, plus a
  short impact sound. Fighter/Arena select get punch-zoom, entering a match
  gets explode, everything else gets a slam-in-from-the-side. A
  `.stagger-children` container (used on the Home button list) staggers its
  children's entrance 60ms apart.
- A real navigation stack (`navStack`/`navigateTo`/`goBack()` in main.ts)
  replaces the old hardcoded "Back always goes to X" buttons, so Fighter
  Select opened straight from Home's new FIGHTERS shortcut returns to Home,
  while the same screen opened via Play -> Mode Select -> Fighters returns
  to Mode Select. Exit-match is a special case (always lands on Fighter
  Select for a rematch) and truncates the stack rather than just popping one.
- Missions Board gained Weekly/Monthly tabs alongside the existing Daily
  board (`progression/missions.ts`'s `ensureWeeklyMissions`/
  `ensureMonthlyMissions`, re-rolling on an ISO week / calendar month key,
  same mission pool with bigger targets/rewards) and an explicit progress
  bar + "Claim" button per mission — reward coins are now granted only when
  claimed (`claimMission()`), not silently the instant a target is hit, so
  there's something to actually tap.
- New Profile/Login screen: no backend exists for this app, so "login" is a
  local display name (`profile.playerName` + new `profile.loggedIn`) saved
  to this browser, same pattern as everything else in progression/store.ts.
  Shows an avatar emoji, a silly rank title (reusing `styleRank()` off the
  player's best Style score), current win streak, and lifetime match count.
- Verified with a full `npm test` (content validation + typecheck +
  production build) and a headless Playwright pass through every new
  screen (Home -> Fighters -> Arenas -> Missions (all 3 tabs) -> Profile
  create -> Profile logged-in), zero console errors, screenshotted to
  confirm button-press/transition/selected-state styling actually renders
  as intended rather than trusting the CSS by eye alone.
- In-match HUD (health bars, joystick, action buttons) intentionally keeps
  its existing red accent — restyling "the game" itself wasn't in scope and
  risks the "don't break the existing game" constraint; only the menu/
  overlay screens got the yellow-orange treatment.

PHASE 14: Mobile polish pass, per-fighter physics, Medium/Dash/Special.
- Mobile usability review of the Phase 13 menus (Home/Fighter/Arena/
  Missions/Profile), measured via a headless Playwright pass at an
  844x390 mobile-landscape viewport rather than by eye: Home's primary
  buttons are 360x61, fighter/arena cards ~261-272x112-116, in-match
  action buttons 68x68 (Jump/Block/Attack) and 56x56 (Dash/Special,
  smaller by design to keep the row from crowding the thumb), joystick
  112x112 — all comfortably above the ~48px touch-target floor. Home's
  secondary row (My Upgrades / Crazy Fighter) sits right at 48px tall;
  noted as worth enlarging in a future pass but left alone here since
  resizing it risked the layout fix from Phase 13 (`.menu-bottom`
  overlap) and wasn't asked for. Transitions (punch-zoom/explode/slam)
  completed and left the UI interactive every time in the Playwright
  run; no stuck states found. One cosmetic note: the top-of-screen
  announcer caption (`#announcer-caption`, pre-existing, not part of
  this phase) can briefly sit under the HUD title for its ~2.6s
  lifetime right as a match starts — harmless (pointer-events: none)
  but a little visually busy on a small screen.
- Connected the brawler/speedster/tank archetype physics in
  `fighters-extended.json` (previously only used as a `combat-verify-
  demo.ts` validation fixture, never at runtime) to the real 15-pilot
  roster. New `arena/fighter-physics.ts` maps each FK01-FK15 id to an
  archetype by name/concept (content/fighters.json's own `archetype`
  field is a flavor category - Human/Animal/Comedy/etc - not a physics
  archetype, so this mapping is a judgment call, not derived data) and
  resolves it to a `FighterPhysics`. `world.ts` now passes the selected
  fighter's resolved physics into both `createCombatController` (which
  already accepted `playerPhysics`/`rivalPhysics` params - only the
  hardcoded `DEFAULT_PHYSICS` call sites needed to change) and the new
  `physics` param on `createMovementController` (which previously read
  fixed `PLAYER_SPEED`/`JUMP_SPEED` constants - now scales move speed
  and jump height per fighter, same multiplier pattern Chaos Mode
  already used). The training rival has no fighter identity (always a
  generic capsule dummy — see `createRival`), so it keeps
  `DEFAULT_PHYSICS` rather than resolving an archetype.
- Added the missing Medium attack (`medium_punch`, attack-data.ts) into
  the cancel chain: light_punch -> medium_punch -> heavy_kick ->
  launcher (was light -> heavy -> launcher). Added Dash (new
  `dash-button`, reuses the existing knockback-impulse-plus-decay
  system in movement.ts via `applyPlayerKnockback` rather than a
  second movement mechanic, so Chaos Mode's "Slippery Floor" friction
  modifier affects a dash's slide for free) and Special Attack (new
  `special-button`, a slow/telegraphed/high-damage standalone finisher
  — deliberately not a launcher, so it doesn't overlap the existing
  launcher's "starts a juggle" role). Both spend the stamina costs that
  were already defined in `stamina.ts` (dash:18, specialAttack:32) but
  previously had no caller; medium_punch's cost (14) is a new judgment
  call, placed between light (free) and heavy (22) since the spec
  didn't give an exact number. Verified live (not just by reading the
  code): a Playwright run through an actual training match confirmed
  Dash and Special each drain the correct stamina amount immediately
  on click, and a landed Special Attack dealt exactly its 24 damage to
  the training rival's health bar.

## PHASE 15: Real announcer audio + combat juice pass

Feedback from real-device testing (phone, not just Playwright): the
menu/CSS looked unstyled on the first mobile-test build (root-absolute
asset paths from Vite's default `base: '/'` 404'd under the hosting
sub-path — fixed with a `--base=./` build for that hosting path only;
the repo's real `dist/` build is untouched since root-absolute paths
are correct for a real domain-root deploy), the joystick's up/down
drag felt unreliable, the announcer sounded robotic/AI, and combat
felt "anemic" on mobile. This phase addresses the last three:

- **Touch hardening**: `html,body,#app` gained `overscroll-behavior:
  none`, `touch-action:none`, `-webkit-user-select:none`, `user-
  select:none`, `-webkit-touch-callout:none`; the viewport meta tag
  gained `maximum-scale=1,user-scalable=no`. Static review of
  controls.ts/movement.ts found no x/z axis bug in the joystick logic
  itself, so this targets the likely real cause: iOS gesture
  interference (pinch-zoom, text-select callout, elastic overscroll)
  competing with the drag. Unconfirmed without a real-device retest.
- **Real announcer audio**: no network access to a TTS API or a sound
  library site from this sandbox (only package managers + GitHub are
  reachable), so every static (non-interpolated) announcer line in
  the game — 44 of them, across announcer.ts/combat.ts/combo.ts/
  meteors.ts/progression/style.ts — was pre-rendered offline with
  espeak-ng piped through an ffmpeg chain (pitch-down, compression,
  slap-delay echo, bit-crush, loudness normalize) to read as a baked
  arena-PA hype voice instead of a live device TTS voice. Clips live
  in `public/audio/announcer/*.mp3`, mapped by exact line text in
  `src/audio/announcer-clips.json`. `announcer.ts`'s `announce()` now
  plays the matching clip when one exists; genuinely dynamic lines
  (chaos-modifier text, the interpolated mission-complete line) still
  fall back to SpeechSynthesis, now with a short synthesized "stinger"
  (`playAnnouncerStinger` in sfx.ts) layered under them so even that
  fallback reads as part of a hype beat rather than a bare robot voice.
  This is a synthesized placeholder voice, not a human VO — real
  licensed voice packs exist (e.g. VoiceBosch's CC-BY-SA "DRAGON"
  announcer pack) that would be a straightforward drop-in upgrade:
  swap the referenced files in announcer-clips.json/public/audio/
  announcer/ for the licensed clips (crediting the voice actor per
  its license) and nothing else needs to change.
- **Combat juice**: hitstop and screen shake already existed from the
  frame-data/combo system (`hitstopRequest`/`combat-vfx-live.ts`'s DOM
  shake, gated by the existing Settings "screen shake" toggle, on by
  default) — this phase didn't touch that math. What was genuinely
  missing: the in-match HUD buttons (jump/block/attack/dash/special/
  interact/tag/assist) had zero press feedback — no scale animation,
  no `:active` state at all — unlike the menu screens, which already
  had a press-and-bounce animation on every button. Added a bigger,
  punchier `.hud-press-anim` keyframe (scale to .78 with a brightness
  flash, vs. the menu's .92 dip) triggered on `pointerdown` for every
  HUD button, plus a plain `:active` brightness dim on the primary
  action buttons for instant feedback before the JS class swap lands.

## PHASE 16: Real-device QA pass + 2D redesigned from 2v2 tag-team to classic 1v1 (2026-12-31)

Real-device testing (user's own phone) surfaced four bugs, all found and
fixed via a real headless-Chromium Playwright run (not the WebGL-less
artifact emulator — see the technique note below):

- Joystick magnitude formula was off ("works half-half").
- The player's own glTF model silently fell back to a capsule on
  subpath-hosted builds (wrong model path). The training rival is
  *always* a plain capsule by design (no fighter identity) — that part
  was correctly working as intended, not a bug.
- 9 KO announcer lines were never wired to actually play.
- `.mode-screen` had no scroll/height handling (unlike `.menu-screen`),
  so on short viewports (e.g. inside the Claude app's own in-app
  browser) the "Continue" button could be pushed below the fold with
  no way to scroll to it.

**Design change, not a bug fix — 2D Classic dropped its 2v2 tag-team
format for a plain classic 1v1.** The bench partner mirrored the active
fighter's movement 1:1 (by design, so it was ready to tag in), with
only an 18% size difference as the sole visual cue — too subtle on a
phone, and the user reported it as "I control 2, not 1, I don't
understand what's happening here." Asked directly (simplify to 1v1 /
keep 2D but improve the bench cue / use 3D instead), the user chose
1v1: "I want a normal game, one fights the other, like old arcade."

Removed entirely rather than hidden: `Team2D`, `swapTag`, the Tag/
Assist buttons and their cooldowns, the bench-health HUD, and the AI
"comeback tag" logic (the soft-lock this same logic needed a fix for,
back in Phase 11 QA Pass — moot now that tag doesn't exist). 2D fighter
select is now a single pick, same as 3D. `docs/CLAUDE_HANDOFF.md`
gate G and `docs/GAME_DESIGN.md`'s mode description have been updated
to say 1v1, not 2v2 — if the tag/assist mechanic is ever wanted back,
this note and the Phase 11 entries above describe how it worked.

Also found and fixed, same pass: `dash-button`/`special-button` were
visible but dead (no click handler) during 2D matches — hidden for 2D
now, mirroring how 3D already hides tag/assist/bench-row.

**Real-Chromium visual-verification technique (useful for future
sessions in this same sandbox):** this project's own
`scripts/capture-gameplay.mjs` (Playwright) can't download its pinned
Chromium from `cdn.playwright.dev` (network-sandboxed). A pre-cached,
differently-versioned Chromium exists at
`/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` and launches
fine directly via `executablePath` with `--use-gl=swiftshader
--no-sandbox` — real software-rendered WebGL, actual screenshots, not
a simulation. Used throughout this pass to take real gameplay
screenshots and confirm every fix before reporting it.
