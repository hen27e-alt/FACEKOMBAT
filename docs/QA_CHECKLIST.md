# FACE KOMBAT — QA Checklist

This checklist separates automated checks from manual acceptance. Do not mark a manual item passed based only on a successful TypeScript build.

## Automated
- [ ] `npm install` completes on the supported Node.js version.
- [ ] `npm run validate:content` passes all catalog count and uniqueness checks.
- [ ] `npm run typecheck` passes.
- [ ] `npm run build` completes.
- [ ] GitHub Actions CI is green for the branch and pull request.

## 3D training slice — desktop browser
- [ ] Enter training from the main menu and exit back to mode selection.
- [ ] Re-enter training repeatedly; no duplicate input or resize behavior.
- [ ] Move forward, backward, left and right relative to the camera.
- [ ] Rotate the camera without moving the fighter.
- [ ] Jump; verify a smooth arc, one landing and no repeated/stacked jumps while airborne.
- [ ] Attack inside range while facing the dummy; verify one damage event per attack.
- [ ] Attack outside range and while facing away; verify no damage.
- [ ] Verify cooldown prevents repeated attacks and the health bar reaches zero.
- [ ] Verify the dummy resets after defeat.

## Mobile browser
- [ ] Android Chromium: portrait rotate prompt, landscape gameplay and touch controls.
- [ ] iOS Safari: portrait rotate prompt, landscape gameplay and touch controls.
- [ ] Pointer cancellation / touch interruption resets the joystick.
- [ ] No accidental camera drag while using the joystick or action buttons.
- [ ] Resize/orientation changes do not break the canvas.
- [ ] Observe sustained FPS, memory use and thermal behavior on target devices.

## Not in scope of this increment
2D 2v2, multiplayer, production animation/assets, NPC AI, interactive destruction and full match flow remain unimplemented.
