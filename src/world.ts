import {
  ArcRotateCamera, Color3, Engine, HemisphericLight, MeshBuilder,
  Scene, StandardMaterial, Vector3,
} from '@babylonjs/core';

const ARENA_LIMIT = 10;
const PLAYER_SPEED = 5.5;
const JUMP_SPEED = 7.2;
const GRAVITY = 18;
const ATTACK_RANGE = 2.25;
const ATTACK_DAMAGE = 18;
const ATTACK_COOLDOWN = 0.55;
const GROUND_Y = 1.1;

let engine: Engine | null = null;
let scene: Scene | null = null;
let arenaEvents: AbortController | null = null;

export function stopArena() {
  arenaEvents?.abort();
  arenaEvents = null;
  if (engine) engine.stopRenderLoop();
  scene?.dispose();
  engine?.dispose();
  scene = null;
  engine = null;
}

export function startArena(canvas: HTMLCanvasElement) {
  stopArena();

  const events = new AbortController();
  arenaEvents = events;
  const { signal } = events;
  const activeEngine = new Engine(canvas, true, {
    preserveDrawingBuffer: false,
    stencil: true,
    antialias: false,
  });
  const activeScene = new Scene(activeEngine);
  engine = activeEngine;
  scene = activeScene;
  activeScene.clearColor = new Color3(0.025, 0.025, 0.04).toColor4(1);

  const camera = new ArcRotateCamera(
    'local-player-camera', -Math.PI / 2, 1.08, 13,
    new Vector3(0, 1, 0), activeScene,
  );
  camera.lowerRadiusLimit = 7;
  camera.upperRadiusLimit = 19;
  camera.lowerBetaLimit = 0.55;
  camera.upperBetaLimit = 1.4;
  camera.panningSensibility = 0;

  new HemisphericLight('arena-light', new Vector3(0, 1, 0), activeScene).intensity = 0.95;

  const floor = MeshBuilder.CreateGround('arena-floor', { width: 24, height: 24 }, activeScene);
  const floorMaterial = new StandardMaterial('floor-mat', activeScene);
  floorMaterial.diffuseColor = new Color3(0.12, 0.12, 0.16);
  floor.material = floorMaterial;

  const ring = MeshBuilder.CreateTorus('arena-ring', {
    diameter: 17, thickness: 0.12, tessellation: 96,
  }, activeScene);
  ring.position.y = 0.08;
  const ringMaterial = new StandardMaterial('ring-mat', activeScene);
  ringMaterial.emissiveColor = new Color3(0.9, 0.04, 0.1);
  ring.material = ringMaterial;

  const fighter = MeshBuilder.CreateCapsule('pilot-fighter', {
    height: 2.2, radius: 0.48,
  }, activeScene);
  fighter.position.y = GROUND_Y;
  const fighterMaterial = new StandardMaterial('fighter-mat', activeScene);
  fighterMaterial.diffuseColor = new Color3(0.75, 0.06, 0.12);
  fighter.material = fighterMaterial;

  const rival = MeshBuilder.CreateCapsule('training-rival', {
    height: 2.2, radius: 0.48,
  }, activeScene);
  rival.position.set(0, GROUND_Y, 3.2);
  const rivalMaterial = new StandardMaterial('rival-mat', activeScene);
  rivalMaterial.diffuseColor = new Color3(0.08, 0.28, 0.8);
  rival.material = rivalMaterial;

  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * 2 * i / 8;
    const prop = MeshBuilder.CreateBox(`blockout-prop-${i}`, { size: 1.1 }, activeScene);
    prop.position.set(Math.cos(angle) * 8, 0.55, Math.sin(angle) * 8);
    const material = new StandardMaterial(`prop-mat-${i}`, activeScene);
    material.diffuseColor = new Color3(0.2, 0.18, 0.2);
    prop.material = material;
  }

  const joystick = document.getElementById('joystick');
  const knob = document.getElementById('stick-knob');
  const jumpButton = document.getElementById('jump-button') as HTMLButtonElement | null;
  const attackButton = document.getElementById('attack-button') as HTMLButtonElement | null;
  const healthFill = document.getElementById('dummy-health-fill');
  const healthLabel = document.getElementById('dummy-health-label');
  const combatStatus = document.getElementById('combat-status');

  if (!joystick || !knob || !jumpButton || !attackButton) {
    stopArena();
    throw new Error('Arena controls are missing from index.html');
  }

  const input = { x: 0, z: 0 };
  let joystickPointer: number | null = null;
  let lookPointer: number | null = null;
  let lastLookX = 0;
  let verticalVelocity = 0;
  let grounded = true;
  let attackCooldown = 0;
  let attackAnimation = 0;
  let attackHasHit = false;
  let rivalHealth = 100;
  let hitFlash = 0;
  let defeatedTimer = 0;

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

  const resetJoystick = () => {
    joystickPointer = null;
    input.x = 0;
    input.z = 0;
    knob.style.transform = 'translate(0, 0)';
  };

  joystick.addEventListener('pointerdown', (event) => {
    if (joystickPointer !== null) return;
    joystickPointer = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    setJoystick(event.clientX, event.clientY);
  }, { signal });
  joystick.addEventListener('pointermove', (event) => {
    if (joystickPointer === event.pointerId) setJoystick(event.clientX, event.clientY);
  }, { signal });
  joystick.addEventListener('pointerup', (event) => {
    if (joystickPointer === event.pointerId) resetJoystick();
  }, { signal });
  joystick.addEventListener('pointercancel', (event) => {
    if (joystickPointer === event.pointerId) resetJoystick();
  }, { signal });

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

  jumpButton.addEventListener('click', () => {
    if (!grounded) return;
    grounded = false;
    verticalVelocity = JUMP_SPEED;
  }, { signal });

  attackButton.addEventListener('click', () => {
    if (attackCooldown > 0 || defeatedTimer > 0) return;
    attackCooldown = ATTACK_COOLDOWN;
    attackAnimation = 0.22;
    attackHasHit = false;
    if (combatStatus) combatStatus.textContent = 'מתקיף!';
  }, { signal });

  window.addEventListener('resize', () => activeEngine.resize(), { signal });

  activeEngine.runRenderLoop(() => {
    if (activeScene.isDisposed()) return;
    const dt = Math.min(activeEngine.getDeltaTime() / 1000, 0.05);

    attackCooldown = Math.max(0, attackCooldown - dt);
    attackAnimation = Math.max(0, attackAnimation - dt);
    hitFlash = Math.max(0, hitFlash - dt);
    defeatedTimer = Math.max(0, defeatedTimer - dt);
    attackButton.disabled = attackCooldown > 0;

    const forward = new Vector3(Math.sin(camera.alpha), 0, Math.cos(camera.alpha));
    const right = new Vector3(forward.z, 0, -forward.x);
    const movement = right.scale(input.x).add(forward.scale(-input.z));
    if (movement.lengthSquared() > 0.001) {
      movement.normalize().scaleInPlace(PLAYER_SPEED * dt);
      fighter.position.addInPlace(movement);
      fighter.position.x = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, fighter.position.x));
      fighter.position.z = Math.max(-ARENA_LIMIT, Math.min(ARENA_LIMIT, fighter.position.z));
      fighter.rotation.y = Math.atan2(movement.x, movement.z);
    }

    if (!grounded) {
      verticalVelocity -= GRAVITY * dt;
      fighter.position.y += verticalVelocity * dt;
      if (fighter.position.y <= GROUND_Y) {
        fighter.position.y = GROUND_Y;
        verticalVelocity = 0;
        grounded = true;
      }
    }

    if (attackAnimation > 0) {
      const punchScale = 1 + Math.sin((attackAnimation / 0.22) * Math.PI) * 0.16;
      fighter.scaling.set(punchScale, 1 - (punchScale - 1) * 0.55, punchScale);
      if (!attackHasHit) {
        const toRival = rival.position.subtract(fighter.position);
        const distance = toRival.length();
        const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
        const inFront = distance > 0 && Vector3.Dot(facing, toRival.normalize()) > 0.35;
        if (distance <= ATTACK_RANGE && inFront && rivalHealth > 0) {
          rivalHealth = Math.max(0, rivalHealth - ATTACK_DAMAGE);
          hitFlash = 0.16;
          attackHasHit = true;
          if (combatStatus) combatStatus.textContent = `פגיעה! נזק ${ATTACK_DAMAGE}`;
          if (rivalHealth === 0) defeatedTimer = 1.8;
        }
      }
    } else {
      fighter.scaling.setAll(1);
      if (combatStatus && attackCooldown === 0 && defeatedTimer === 0) {
        combatStatus.textContent = 'מוכן לקרב';
      }
    }

    if (hitFlash > 0) rivalMaterial.emissiveColor = new Color3(0.9, 0.8, 0.8);
    else rivalMaterial.emissiveColor = Color3.Black();

    if (defeatedTimer === 0 && rivalHealth === 0) {
      rivalHealth = 100;
      rival.position.set(0, GROUND_Y, 3.2);
      if (combatStatus) combatStatus.textContent = 'היריב חזר לאימון';
    }
    if (healthFill) healthFill.style.width = `${rivalHealth}%`;
    if (healthLabel) healthLabel.textContent = `יריב אימון · ${rivalHealth}/100`;

    const cameraTarget = fighter.position.add(new Vector3(0, 0.5, 0));
    camera.target.copyFrom(Vector3.Lerp(camera.target, cameraTarget, Math.min(1, dt * 8)));
    activeScene.render();
  });

  activeEngine.resize();
}
