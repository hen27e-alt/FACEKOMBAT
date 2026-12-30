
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
