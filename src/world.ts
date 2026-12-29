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

export function startArena(canvas: HTMLCanvasElement, fighterId = 'FK01') {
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
  const fighterPalette: Record<string, Color3> = {
    FK01: new Color3(0.75, 0.06, 0.12),
    FK02: new Color3(0.08, 0.52, 0.78),
    FK03: new Color3(0.18, 0.62, 0.28),
    FK04: new Color3(0.62, 0.28, 0.78),
    FK05: new Color3(0.88, 0.52, 0.08),
    FK06: new Color3(0.08, 0.62, 0.58),
    FK07: new Color3(0.72, 0.72, 0.78),
    FK08: new Color3(0.32, 0.18, 0.12),
    FK09: new Color3(0.82, 0.28, 0.42),
    FK10: new Color3(0.28, 0.38, 0.82),
    FK11: new Color3(0.58, 0.58, 0.12),
    FK12: new Color3(0.18, 0.18, 0.2),
    FK13: new Color3(0.52, 0.12, 0.18),
    FK14: new Color3(0.12, 0.48, 0.42),
    FK15: new Color3(0.68, 0.42, 0.22),
  };
  fighterMaterial.diffuseColor = fighterPalette[fighterId] ?? fighterPalette.FK01;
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
  const blockButton = document.getElementById('block-button') as HTMLButtonElement | null;
  const playerFill = document.getElementById('player-health-fill');
  const playerLabel = document.getElementById('player-health-label');
  const resultOverlay = document.getElementById('result-overlay');
  const resultTitle = document.getElementById('result-title');
  const resultText = document.getElementById('result-text');
  const restartButton = document.getElementById('restart-round') as HTMLButtonElement | null;
  const healthFill = document.getElementById('dummy-health-fill');
  const healthLabel = document.getElementById('dummy-health-label');
  const combatStatus = document.getElementById('combat-status');

  if (!joystick || !knob || !jumpButton || !attackButton || !blockButton) {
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
  let playerHealth = 100;
  let blocking = false;
  let roundOver = false;
  let rivalState: 'approach' | 'telegraph' | 'attack' | 'recover' = 'approach';
  let rivalStateTimer = 0;
  let rivalCooldown = 0.8;
  let playerStun = 0;
  let rivalStun = 0;
  let playerHitFlash = 0;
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

  const updateHealth = () => {
    if (healthFill) healthFill.style.width = `${rivalHealth}%`;
    if (playerFill) playerFill.style.width = `${playerHealth}%`;
    if (healthLabel) healthLabel.textContent = `יריב אימון · ${rivalHealth}/100`;
    if (playerLabel) playerLabel.textContent = `אתה · ${playerHealth}/100`;
  };
  const finishRound = (won: boolean) => {
    if (roundOver) return;
    roundOver = true; blocking = false; blockButton.classList.remove('active');
    attackButton.disabled = true; jumpButton.disabled = true; blockButton.disabled = true;
    if (resultOverlay) resultOverlay.classList.remove('hidden');
    if (resultTitle) resultTitle.textContent = won ? 'ניצחון!' : 'הפסד!';
    if (resultText) resultText.textContent = won ? 'היריב למד לא להתעסק איתך.' : 'הפעם היריב יצא עם היד על העליונה.';
    if (combatStatus) combatStatus.textContent = 'הקרב הוכרע';
  };
  const startBlock = () => { if (!roundOver && attackAnimation <= 0 && playerStun <= 0) { blocking = true; blockButton.classList.add('active'); } };
  const endBlock = () => { blocking = false; blockButton.classList.remove('active'); };
  blockButton.addEventListener('pointerdown', startBlock, { signal });
  blockButton.addEventListener('pointerup', endBlock, { signal });
  blockButton.addEventListener('pointercancel', endBlock, { signal });
  blockButton.addEventListener('lostpointercapture', endBlock, { signal });
  restartButton?.addEventListener('click', () => {
    playerHealth = 100;
    rivalHealth = 100;
    roundOver = false;
    blocking = false;
    attackCooldown = 0;
    attackAnimation = 0;
    attackHasHit = false;
    playerStun = 0;
    rivalStun = 0;
    playerHitFlash = 0;
    hitFlash = 0;
    defeatedTimer = 0;
    grounded = true;
    verticalVelocity = 0;
    rivalState = 'approach';
    rivalStateTimer = 0;
    rivalCooldown = 0.8;
    fighter.position.set(0, GROUND_Y, 0);
    fighter.rotation.y = 0;
    rival.position.set(0, GROUND_Y, 3.2);
    rival.rotation.y = Math.PI;
    fighter.scaling.setAll(1);
    rival.scaling.setAll(1);
    fighterMaterial.emissiveColor = Color3.Black();
    rivalMaterial.emissiveColor = Color3.Black();
    endBlock();
    if (resultOverlay) resultOverlay.classList.add('hidden');
    attackButton.disabled = false; jumpButton.disabled = false; blockButton.disabled = false;
    updateHealth(); if (combatStatus) combatStatus.textContent = 'מוכן לקרב';
  }, { signal });

  window.addEventListener('resize', () => activeEngine.resize(), { signal });

  activeEngine.runRenderLoop(() => {
    if (activeScene.isDisposed) return;
    const dt = Math.min(activeEngine.getDeltaTime() / 1000, 0.05);

    if (roundOver) { activeScene.render(); return; }
    attackCooldown = Math.max(0, attackCooldown - dt);
    rivalCooldown = Math.max(0, rivalCooldown - dt);
    rivalStateTimer = Math.max(0, rivalStateTimer - dt);
    playerStun = Math.max(0, playerStun - dt);
    rivalStun = Math.max(0, rivalStun - dt);
    playerHitFlash = Math.max(0, playerHitFlash - dt);
    attackAnimation = Math.max(0, attackAnimation - dt);
    hitFlash = Math.max(0, hitFlash - dt);
    defeatedTimer = Math.max(0, defeatedTimer - dt);
    attackButton.disabled = attackCooldown > 0;

    const forward = new Vector3(Math.sin(camera.alpha), 0, Math.cos(camera.alpha));
    const right = new Vector3(forward.z, 0, -forward.x);
    const movement = right.scale(input.x).add(forward.scale(-input.z));
    if (movement.lengthSquared() > 0.001 && playerStun <= 0 && attackAnimation <= 0 && !blocking) {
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

    if (blocking) fighter.scaling.set(0.9, 1.08, 0.9);
    if (attackAnimation > 0 && !blocking) {
      const punchScale = 1 + Math.sin((attackAnimation / 0.22) * Math.PI) * 0.16;
      fighter.scaling.set(punchScale, 1 - (punchScale - 1) * 0.55, punchScale);
      if (!attackHasHit) {
        const toRival = rival.position.subtract(fighter.position);
        const distance = toRival.length();
        const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
        const inFront = distance > 0 && Vector3.Dot(facing, toRival.normalize()) > 0.35;
        if (distance <= ATTACK_RANGE && inFront && rivalHealth > 0) {
          rivalHealth = Math.max(0, rivalHealth - ATTACK_DAMAGE);
          rivalStun = 0.3;
          rival.position.addInPlace(facing.scale(0.35));
          hitFlash = 0.16;
          attackHasHit = true;
          if (combatStatus) combatStatus.textContent = `פגיעה! נזק ${ATTACK_DAMAGE}`;
          if (rivalHealth === 0) finishRound(true);
        }
      }
    } else {
      fighter.scaling.setAll(1);
      if (combatStatus && attackCooldown === 0 && defeatedTimer === 0) {
        combatStatus.textContent = 'מוכן לקרב';
      }
    }

    if (playerHitFlash > 0) fighterMaterial.emissiveColor = new Color3(0.9, 0.8, 0.8);
    else fighterMaterial.emissiveColor = Color3.Black();
    if (hitFlash > 0) rivalMaterial.emissiveColor = new Color3(0.9, 0.8, 0.8);
    else rivalMaterial.emissiveColor = Color3.Black();

    const toPlayer = fighter.position.subtract(rival.position);
    const distanceToPlayer = toPlayer.length();
    if (rivalHealth > 0 && rivalStun <= 0) {
      if (rivalState === 'approach') {
        if (distanceToPlayer > 2.25) {
          const direction = toPlayer.normalize();
          rival.position.addInPlace(direction.scale(2.6 * dt));
          rival.rotation.y = Math.atan2(direction.x, direction.z);
        } else { rivalState = 'telegraph'; rivalStateTimer = 0.58; if (combatStatus) combatStatus.textContent = 'היריב מתכונן למכה — חסום!'; }
      } else if (rivalState === 'telegraph' && rivalStateTimer <= 0) {
        rivalState = 'attack'; rivalStateTimer = 0.18;
        if (distanceToPlayer < 2.8) {
          const towardRival = rival.position.subtract(fighter.position);
          const playerFacing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
          const guardFacing = towardRival.lengthSquared() > 0 &&
            Vector3.Dot(playerFacing, towardRival.normalize()) > 0.15;
          if (blocking && guardFacing) {
            if (combatStatus) combatStatus.textContent = 'חסימה מוצלחת!';
            rivalStun = 0.42;
          } else {
            playerHealth = Math.max(0, playerHealth - 10);
            playerStun = 0.2;
            playerHitFlash = 0.2;
            fighter.position.addInPlace(toPlayer.normalize().scale(0.22));
            if (combatStatus) combatStatus.textContent = blocking ? 'החסימה לא הייתה בכיוון הנכון' : 'חטפת 10 נזק';
            if (playerHealth === 0) finishRound(false);
          }
          updateHealth();
        }
      } else if (rivalState === 'attack' && rivalStateTimer <= 0) { rivalState = 'recover'; rivalStateTimer = 0.42; }
      else if (rivalState === 'recover' && rivalStateTimer <= 0) rivalState = 'approach';
    }
    updateHealth();

    const cameraTarget = fighter.position.add(new Vector3(0, 0.5, 0));
    camera.target.copyFrom(Vector3.Lerp(camera.target, cameraTarget, Math.min(1, dt * 8)));
    activeScene.render();
  });

  activeEngine.resize();
}
