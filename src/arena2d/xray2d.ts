// A basic, lightweight "X-Ray" impact effect for heavy/critical hits, per
// the design brief ("basic X-Ray system on heavy hits (bones crack / parts
// fly off, comic style)"). No new assets or a real X-Ray particle system —
// just a handful of small bone-colored shard meshes that burst outward from
// the hit point and fall with gravity, self-disposing after a beat. Cheap,
// dependency-free (no texture/ParticleSystem needed), and reads clearly as
// "something just broke" at arcade speed.
import { Color3, MeshBuilder, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';

const SHARD_COUNT = 7;
const SHARD_LIFETIME = 0.55; // seconds
const GRAVITY = 14;

interface Shard {
  mesh: import('@babylonjs/core').Mesh;
  velocity: Vector3;
  age: number;
}

export function triggerXRayBurst(scene: Scene, origin: Vector3): void {
  const shardMaterial = new StandardMaterial('xray-shard-mat', scene);
  shardMaterial.diffuseColor = new Color3(0.92, 0.9, 0.82); // bone-white
  shardMaterial.emissiveColor = new Color3(0.5, 0.48, 0.4);

  const shards: Shard[] = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const size = 0.08 + Math.random() * 0.1;
    const mesh = MeshBuilder.CreateBox(`xray-shard-${Date.now()}-${i}`, { size }, scene);
    mesh.position.copyFrom(origin);
    mesh.material = shardMaterial;
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    const angle = Math.random() * Math.PI * 2;
    const speed = 2.5 + Math.random() * 3.5;
    shards.push({
      mesh,
      velocity: new Vector3(Math.cos(angle) * speed, 2 + Math.random() * 3, Math.sin(angle) * speed * 0.3),
      age: 0,
    });
  }

  const observer = scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(scene.getEngine().getDeltaTime() / 1000, 0.05);
    let allDone = true;
    for (const shard of shards) {
      shard.age += dt;
      if (shard.age >= SHARD_LIFETIME) {
        if (!shard.mesh.isDisposed()) shard.mesh.dispose();
        continue;
      }
      allDone = false;
      shard.velocity.y -= GRAVITY * dt;
      shard.mesh.position.addInPlace(shard.velocity.scale(dt));
      shard.mesh.rotation.x += dt * 6;
      shard.mesh.rotation.z += dt * 4;
      const fade = 1 - shard.age / SHARD_LIFETIME;
      shard.mesh.scaling.setAll(Math.max(0.05, fade));
    }
    if (allDone) {
      scene.onBeforeRenderObservable.remove(observer);
      shardMaterial.dispose();
    }
  });
}

// DOM-level companion flash (high-contrast "X-Ray" pulse on #game-screen),
// independent of the 3D burst above so it still reads even if a shard burst
// is off-screen. Mirrors combat-vfx-live.ts's own DOM-shake pattern.
let xrayFlashTimer: number | null = null;
export function triggerXRayFlash(): void {
  const gameScreen = document.getElementById('game-screen');
  if (!gameScreen) return;
  gameScreen.classList.remove('xray-flash');
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  void (gameScreen as HTMLElement).offsetWidth;
  gameScreen.classList.add('xray-flash');
  if (xrayFlashTimer !== null) window.clearTimeout(xrayFlashTimer);
  xrayFlashTimer = window.setTimeout(() => gameScreen.classList.remove('xray-flash'), 180);
}
