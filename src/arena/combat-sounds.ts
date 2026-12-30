import { Scene } from '@babylonjs/core';
import { Sound } from '@babylonjs/core';

export interface CombatSounds {
  hit: Sound;
  heavyHit: Sound;
  block: Sound;
  parry: Sound;
  ko: Sound;
}

/** Create placeholder combat sounds (replace with real .mp3/.wav later) */
export function createCombatSounds(scene: Scene): CombatSounds {
  // These are silent placeholders. Replace the URLs with real sound files.
  const hit = new Sound('hit', 'sounds/hit.mp3', scene, null, { volume: 0.7, autoplay: false });
  const heavyHit = new Sound('heavyHit', 'sounds/heavy_hit.mp3', scene, null, { volume: 0.85, autoplay: false });
  const block = new Sound('block', 'sounds/block.mp3', scene, null, { volume: 0.6, autoplay: false });
  const parry = new Sound('parry', 'sounds/parry.mp3', scene, null, { volume: 0.8, autoplay: false });
  const ko = new Sound('ko', 'sounds/ko.mp3', scene, null, { volume: 0.9, autoplay: false });

  return { hit, heavyHit, block, parry, ko };
}

/** Play a sound safely (ignores if not loaded yet) */
export function playSafe(sound: Sound | undefined) {
  if (sound && sound.isReady()) {
    sound.play();
  }
}
