import type { ArcRotateCamera } from '@babylonjs/core';
import type { HudElements } from './hud';

export interface MoveInput {
  x: number;
  z: number;
}

/**
 * Binds the on-screen joystick to a live MoveInput object (dx/dz in
 * [-1, 1]) and wires the knob's visual offset: 42px drag radius, pointer
 * capture, analog magnitude that ramps 0→1 as the knob moves from the
 * center to the radius edge and stays clamped at 1 beyond it.
 *
 * Fixed (31.12, real-device test): the previous formula computed magnitude
 * as `min(1, 42 / length)`, which is backwards for drags past the 42px
 * radius — the FARTHER you pushed, the SMALLER that fraction got (e.g. a
 * 100px drag gave magnitude 42/100 = 0.42, not 1.0), so pushing the stick
 * hard made the fighter move slower or stall instead of faster — reported
 * as the joystick only "half" working.
 */
export function createJoystick(hud: HudElements, signal: AbortSignal): MoveInput {
  const input: MoveInput = { x: 0, z: 0 };
  const { joystick, knob } = hud;
  const RADIUS = 42;
  let pointerId: number | null = null;

  const setJoystick = (clientX: number, clientY: number) => {
    const rect = joystick.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    const nx = length > 0 ? dx / length : 0; // unit direction
    const ny = length > 0 ? dy / length : 0;
    const clampedLength = Math.min(length, RADIUS);
    const magnitude = clampedLength / RADIUS; // 0 at center → 1 at/past the radius
    input.x = nx * magnitude;
    input.z = ny * magnitude;
    knob.style.transform = `translate(${nx * clampedLength}px, ${ny * clampedLength}px)`;
  };

  const reset = () => {
    pointerId = null;
    input.x = 0;
    input.z = 0;
    knob.style.transform = 'translate(0, 0)';
  };

  joystick.addEventListener('pointerdown', (event) => {
    if (pointerId !== null) return;
    pointerId = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    setJoystick(event.clientX, event.clientY);
  }, { signal });
  joystick.addEventListener('pointermove', (event) => {
    if (pointerId === event.pointerId) setJoystick(event.clientX, event.clientY);
  }, { signal });
  joystick.addEventListener('pointerup', (event) => {
    if (pointerId === event.pointerId) reset();
  }, { signal });
  joystick.addEventListener('pointercancel', (event) => {
    if (pointerId === event.pointerId) reset();
  }, { signal });

  return input;
}

/**
 * Binds the right-side drag-to-rotate camera look. Only pointers that start
 * past 38% of the viewport width count as "look" input, so the joystick
 * (left side) never fights with camera rotation.
 */
export function bindCameraLook(canvas: HTMLCanvasElement, camera: ArcRotateCamera, signal: AbortSignal) {
  let lookPointer: number | null = null;
  let lastLookX = 0;

  canvas.addEventListener('pointerdown', (event) => {
    if (event.clientX <= window.innerWidth * 0.38 || lookPointer !== null) return;
    lookPointer = event.pointerId;
    lastLookX = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  }, { signal });
  canvas.addEventListener('pointermove', (event) => {
    if (lookPointer !== event.pointerId) return;
    camera.alpha -= (event.clientX - lastLookX) * 0.006;
    lastLookX = event.clientX;
  }, { signal });
  const endLook = (event: PointerEvent) => {
    if (lookPointer === event.pointerId) lookPointer = null;
  };
  canvas.addEventListener('pointerup', endLook, { signal });
  canvas.addEventListener('pointercancel', endLook, { signal });
}
