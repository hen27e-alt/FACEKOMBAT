# FACE KOMBAT — Technical Architecture

## Pilot stack
TypeScript + Babylon.js + Vite. PWA manifest and service worker. WebGL2 baseline; WebGPU only as progressive enhancement after tests. Physics backend behind IPhysicsWorld until benchmarking. Backend/provider selection remains open; do not silently add paid services.

## Modules
AppShell; GameClient; FighterRuntime; CombatResolver; AbilityRuntime; ArenaRuntime; DestructionRuntime; NPCDirector; MatchFlow; NetworkClient; ContentRegistry; QA/Telemetry.

## PWA constraints
Orientation lock varies; implement rotate prompt. Handle WebGL context loss, mobile memory pressure, resource disposal and asset streaming. Cache app shell; load arena assets on demand. Offline mode may cover menu/training only; online multiplayer requires connectivity. Test iOS Safari and Android Chromium on real phones.

## Camera/input
One local camera per client. 3D third-person orbit/follow; right-side drag rotates view, left virtual joystick moves. Camera is presentation only. 2D is a separate combat plane and side camera, not simply a flattened 3D view.

## Multiplayer
Typical 2–3, target 8. Server owns position validation, hits, damage, knockback, cooldowns, gameplay props and match result. Clients send input intent, never damage claims. Do not sync camera transforms or cosmetic debris. Use sequence numbers, interpolation, reconciliation, rate limits and reconnect snapshots.

## Destruction
A: gameplay-critical replicated props. B: server-confirmed major destruction state, local animation/fragments. C: local cosmetic debris only. Pool effects, cap rigid bodies/NPC simulation; set performance budgets after profiling.

## Quality gates
Validate exact catalog and Pilot counts. Test PWA install/cache/update, orientation fallback, touch controls, context recovery, combat, prop reset, NPC pathing, 2/3-player network sessions and later 8-player stress, thermal/memory/FPS on target phones.
