# FACE KOMBAT — Game Design

Mobile-first installable PWA. Portrait menus; landscape gameplay, with rotate-device fallback. 3D third-person Free Roam with full X/Z movement and player-owned orbit camera. Separate 2D side-view Classic 1v1 mode (changed 2026-12-31 from an earlier 2v2 tag-team format — see docs/DESIGN_NOTES.md Phase 16).

Typical match size: 2–3 players. Architecture target: up to 8 in supported modes. Each client renders its own local camera; camera transforms are never broadcast.

Master catalog: 45 fighters, 150 powers, 30 arenas. Pilot enables 15/25/15; remaining content is fully catalogued and locked. Each arena has unique props, interactive NPC archetypes, unique events and signature destruction.

NPCs are environmental noncombatants: notice fight, react, flee/hide/call for help, recover/return. Destruction: gameplay-critical replicated props; server-confirmed major set pieces; client-local cosmetic debris.

Powers support manual or random selection. Every power needs telegraph, cooldown, range, duration, counterplay, target cap and server validation. Visual scaling must not create unfair hitbox changes.

All fighter concepts are original. Wrestling inspiration may use generic genre conventions only; no unlicensed WWE likenesses, names, logos, music or signature routines. Use fictional brands unless licensed.
