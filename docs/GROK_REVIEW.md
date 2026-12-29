# Grok recommendations review

## Adopted
- Kept the existing TypeScript + Vite + Babylon.js + PWA stack.
- Added a lightweight rival state flow: approach, telegraph, attack and recovery.
- Added a hold-to-block control with pointer cancellation handling.
- Added player and rival health display.
- Added win/lose round overlay and a restart action.
- Added a Pilot fighter selection screen driven by the existing fighters catalog.
- Added small combat readability cues: attack squash/stretch, rival telegraph pose, hit flash and knockback.

## Deliberately not copied
The supplied HTML/TypeScript replacement was not pasted into the project. It replaced the current frame-rate-independent movement and lifecycle cleanup with frame-count movement, untracked timeout callbacks, incorrect disposal checks, and event listeners without disposal. Those patterns would regress the current implementation and create lifecycle bugs.

## Important limitations
- The 15 Pilot fighter choices currently share the same capsule blockout mesh; the selection changes its palette only. Character models, rigs and authored animations do not exist yet.
- The rival AI is a small local state machine, not a production combat AI.
- Blocking is a simple held input and does not yet have a timed perfect-block/parry window.
- No real device performance benchmark has been run. The FPS target must be measured on representative Android and iOS devices.
- No 2D mode, multiplayer, destructible arena or reactive NPC system is included in this change.

## Validation
The changes require a fresh CI run and browser review. Do not treat a successful TypeScript/build check as proof of gameplay quality or mobile performance.
