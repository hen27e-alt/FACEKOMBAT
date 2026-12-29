# FACE KOMBAT

Mobile-first installable PWA for an original, exaggerated arena-fighting game.

## Current implementation status

The active prototype is Babylon.js + TypeScript + Vite. The current playable target is a **local 3D training-room slice**, not a complete match or multiplayer game.

### Implemented in the current work branch
- Frame-rate-independent 3D movement using elapsed frame time.
- Camera-relative movement and player-controlled orbit camera.
- Touch joystick with pointer-cancel handling.
- Jump arc with gravity and grounded-state handling.
- Training-dummy melee hit check, damage, cooldown, hit feedback and health HUD.
- Arena event cleanup when leaving/restarting the scene.
- CI workflow that runs the repository test/build command on pushes and pull requests.

### Still not implemented
- 2D Classic 2v2.
- Real fighter models, rigs, animations, hit reactions and audio.
- Full combat system (blocking, combos, grabs, knockback, rounds, match flow).
- Opponent AI, environmental NPC behavior, interactive props and destruction.
- Online multiplayer, authoritative server, matchmaking and reconnect.
- Device QA on physical iOS and Android phones.

## Content catalog

The design catalog contains 45 fighters, 150 powers and 30 arenas. Pilot availability is 15 fighters, 25 powers and 15 arenas. These are catalog entries, not finished game assets or implemented abilities.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Quality gate:

```bash
npm test
```

The test command validates catalog counts, runs TypeScript type checking and creates a production Vite build. Browser behavior and physical-device performance still require separate QA.

## Work branch

Current engineering increment: `work/phase-1-core-loop`. Changes are kept off `main` until reviewed and validated.
