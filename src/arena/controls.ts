import type { ArcRotateCamera } from '@babylonjs/core';
import type { HudElements } from './hud';

export interface MoveInput {
  x: number;
  z: number;
}

/**
 * Binds the on-screen joystick to a live MoveInput object (dx/dz in
 * [-1, 1]) and wires the knob's visual offset. Identical behavior to the
 * original inline implementation: 42px drag radius, pointer capture.
 */
export function createJoystick(hud: HudElements, signal: AbortSignal): MoveInput {
  const input: MoveInput = { x: 0, z: 0 };
  const { joystick, knob } = hud;
  let pointerId: number | null = null;

  const setJoystick = (clientX: number, clientY: number) => {
    const rect = joystick.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const length = Math.max(1, Math.hypot(dx, dy));
    const scale = Math.min(1, 42 / length);
    input.x = (dx / length) * scale;
    input.z = (dy / length) * scale;
    knob.style.transform = `translate(${input.x * 42}px, ${input.z * 42}px)`;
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
