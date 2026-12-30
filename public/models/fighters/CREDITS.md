# Third-party character assets

## fk01.glb - fk15.glb (Mixamo)
- Source: https://www.mixamo.com (Adobe) - character meshes/rigs from
  `assets/characters/mixamo_roster/`, retargeted animations from
  `assets/characters/animations/`.
- License: free to use, including in commercial projects, under Adobe's
  Mixamo/Fuse license terms (https://helpx.adobe.com/legal/mixamo.html) - no
  per-asset attribution is required by that license; this file exists for
  our own project record-keeping.
- Converted from the original Mixamo `.fbx` downloads to `.glb` via a
  Blender headless batch pipeline (see `docs/DESIGN_NOTES.md`, "Phase 11 QA
  pass: real character models"): textures downscaled to 512px and
  re-encoded as JPEG to keep each file small for mobile, and the `Attack`/
  `Hit`/`Victory` animation clips were retargeted from separate Mixamo
  animation-only downloads onto each character's skeleton (bone-name-suffix
  matching, since Mixamo's auto-rigger gives every file's skeleton a
  `mixamorigN:` prefix that varies per file even though the bone names
  after that prefix are identical).
- Each of FK01-FK15 (the 15 "pilot" fighters) maps to one specific Mixamo
  character, chosen by loose archetype fit where a free Mixamo model matched
  (e.g. "Sporty Granny" -> Granny Smash, "Exo Gray" -> Robo-Brawler); Mixamo's
  free library has no animal/creature meshes, so the three animal-archetype
  fighters (Gorilla King, Sharkbait, Kangaroo Jack) use human-form stand-ins
  like the rest of the cast, same as before this pass (capsule placeholders
  were likewise generic, not animal-shaped). This is a real, final-pipeline
  model per fighter - not a "this proves the pipeline works" placeholder -
  but it is still stock/licensed third-party art, not bespoke FACE KOMBAT
  character design. Swap in custom-modeled/animated characters here before
  any public or commercial release if original art is wanted.

## Retired: fk01-placeholder.glb (CesiumMan)
Removed in the same pass above. It was a single licensed sample model
(Khronos glTF-Sample-Assets, CC BY 4.0) used only to prove the import ->
skeleton -> AnimationGroup pipeline end to end before any real roster
existed; FK01 now uses a real Mixamo model like FK02-FK15, so this file is
no longer referenced by any code and was deleted.
