// Moon-arena-only "Meteor Chaos": shake the phone hard enough and meteors
// rain down on the arena for a few seconds. Entirely separate from the
// core combat/combo systems — world.ts only constructs this when the
// selected arena is 'MOON', and never calls into it otherwise, so every
// other arena is completely unaffected.
import type { Scene, TransformNode } from '@babylonjs/core';
import { Color3, MeshBuilder, StandardMaterial, Vector3 } from '@babylonjs/core';
import { ARENA_LIMIT } from './constants';
import { announce } from '../announcer';
import { playImpactHeavy } from '../audio/sfx';

const SHAKE_TRIGGER_THRESHOLD = 22; // combined |acceleration| or rotation-rate magnitude to count as "a strong shake"
const SHOWER_DURATION = 8; // seconds — spec: max 8s
const SHOWER_COOLDOWN = 22; // seconds
const METEOR_INTERVAL = 0.9; // spawns ~8-9 meteors over SHOWER_DURATION — within the 7-10 spec
const METEOR_FALL_SPEED = 9;
const METEOR_DAMAGE = 12;
const METEOR_HIT_RADIUS = 1.4;

interface Meteor {
  root: TransformNode;
  hasHit: boolean;
}

export interface MeteorHitTarget {
  position: Vector3;
  radius: number;
  onHit: (impulse: Vector3, damage: number) => void;
}

export interface MeteorSystem {
  /** Call once, ideally from a user gesture (e.g. "Start the fight" tap), to ask iOS for motion-sensor permission. Safe no-op elsewhere. */
  requestMotionPermissionIfNeeded: () => Promise<void>;
  update: (dt: number, targets: MeteorHitTarget[]) => void;
  isShowerActive: () => boolean;
  dispose: () => void;
}

/** Only meaningful for the Moon arena — world.ts must gate construction on `arenaId === 'MOON'`. */
export function createMeteorSystem(scene: Scene): MeteorSystem {
  let cooldownRemaining = 0;
  let showerTimeRemaining = 0;
  let spawnTimer = 0;
  const meteors: Meteor[] = [];
  let disposed = false;

  const meteorMaterial = new StandardMaterial('meteor-mat', scene);
  meteorMaterial.emissiveColor = new Color3(1, 0.45, 0.15);
  meteorMaterial.diffuseColor = new Color3(0.4, 0.15, 0.05);

  function triggerShower() {
    if (showerTimeRemaining > 0 || cooldownRemaining > 0) return;
    showerTimeRemaining = SHOWER_DURATION;
    cooldownRemaining = SHOWER_COOLDOWN;
    spawnTimer = 0;
    announce(Math.random() < 0.5 ? 'Meteors incoming!' : 'The moon is angry!');
  }

  function onDeviceMotion(event: DeviceMotionEvent) {
    const accel = event.accelerationIncludingGravity;
    const rotation = event.rotationRate;
    const accelMag = accel ? Math.abs(accel.x ?? 0) + Math.abs(accel.y ?? 0) + Math.abs(accel.z ?? 0) : 0;
    const rotMag = rotation ? Math.abs(rotation.alpha ?? 0) + Math.abs(rotation.beta ?? 0) + Math.abs(rotation.gamma ?? 0) : 0;
    if (accelMag > SHAKE_TRIGGER_THRESHOLD || rotMag > SHAKE_TRIGGER_THRESHOLD * 4) {
      triggerShower();
    }
  }

  window.addEventListener('devicemotion', onDeviceMotion);

  function spawnMeteor() {
    const mesh = MeshBuilder.CreateSphere('meteor', { diameter: 0.9 }, scene);
    mesh.material = meteorMaterial;
    const x = (Math.random() * 2 - 1) * ARENA_LIMIT * 0.85;
    const z = (Math.random() * 2 - 1) * ARENA_LIMIT * 0.85;
    mesh.position.set(x, 14, z);
    meteors.push({ root: mesh, hasHit: false });
  }

  function update(dt: number, targets: MeteorHitTarget[]) {
    if (disposed) return;
    cooldownRemaining = Math.max(0, cooldownRemaining - dt);

    if (showerTimeRemaining > 0) {
      showerTimeRemaining = Math.max(0, showerTimeRemaining - dt);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = METEOR_INTERVAL;
        spawnMeteor();
      }
    }

    for (let i = meteors.length - 1; i >= 0; i--) {
      const meteor = meteors[i];
      meteor.root.position.y -= METEOR_FALL_SPEED * dt;

      if (!meteor.hasHit && meteor.root.position.y <= 1.6) {
        for (const target of targets) {
          const dx = meteor.root.position.x - target.position.x;
          const dz = meteor.root.position.z - target.position.z;
          if (Math.sqrt(dx * dx + dz * dz) <= METEOR_HIT_RADIUS + target.radius) {
            meteor.hasHit = true;
            playImpactHeavy();
            const impulse = new Vector3(dx, 2.5, dz).normalize().scale(6);
            target.onHit(impulse, METEOR_DAMAGE);
            break;
          }
        }
      }

      if (meteor.root.position.y <= -1) {
        meteor.root.dispose();
        meteors.splice(i, 1);
      }
    }
  }

  async function requestMotionPermissionIfNeeded() {
    const DeviceMotionEventTyped = (window as unknown as {
      DeviceMotionEvent?: { requestPermission?: () => Promise<'granted' | 'denied'> };
    }).DeviceMotionEvent;
    if (DeviceMotionEventTyped?.requestPermission) {
      try {
        await DeviceMotionEventTyped.requestPermission();
      } catch {
        // iOS refused or the prompt was dismissed — the shake-to-trigger meteor shower just won't fire; nothing else breaks.
      }
    }
  }

  function dispose() {
    disposed = true;
    window.removeEventListener('devicemotion', onDeviceMotion);
    meteors.forEach(m => m.root.dispose());
    meteors.length = 0;
    meteorMaterial.dispose();
  }

  return {
    requestMotionPermissionIfNeeded,
    update,
    isShowerActive: () => showerTimeRemaining > 0,
    dispose,
  };
}
