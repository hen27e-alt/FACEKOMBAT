// Procedurally-synthesized sound effects via the Web Audio API.
//
// There are no recorded SFX/music assets in this project yet (see
// arena/combat-sounds.ts, which wires up real audio-file hooks that stay
// silently unready until real .mp3s exist). Rather than ship the menu and
// result screen completely silent, this module generates every "juice"
// sound — hover, click, confirm, whoosh, impacts, a KO sting, a tiny
// looping menu-music bed — directly from oscillators/noise, no files
// required. Swap this out (or layer real recordings on top) once real
// audio assets exist; nothing else in the UI needs to change, since
// everything goes through the functions below.
let ctx: AudioContext | null = null;
let musicVolume = 0.5;
let sfxVolume = 0.7;

function getCtx(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Must be called from a real user gesture (click/tap) to unlock audio on mobile Safari/Chrome. */
export function unlockAudio() {
  const c = getCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setSfxVolume(v: number) { sfxVolume = Math.max(0, Math.min(1, v)); }
export function setMusicVolume(v: number) {
  musicVolume = Math.max(0, Math.min(1, v));
  if (musicGain) musicGain.gain.value = musicVolume * 0.18;
}
export function getSfxVolume() { return sfxVolume; }
export function getMusicVolume() { return musicVolume; }

function tone(freq: number, duration: number, opts: {
  type?: OscillatorType; gain?: number; glideTo?: number; delay?: number;
} = {}) {
  const c = getCtx();
  if (!c || sfxVolume <= 0) return;
  const { type = 'square', gain = 0.22, glideTo, delay = 0 } = opts;
  const start = c.currentTime + delay;
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, glideTo), start + duration);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain * sfxVolume), start + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(env).connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noiseBurst(duration: number, gain = 0.3, delay = 0) {
  const c = getCtx();
  if (!c || sfxVolume <= 0) return;
  const start = c.currentTime + delay;
  const bufferSize = Math.max(1, Math.floor(c.sampleRate * duration));
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  const src = c.createBufferSource();
  src.buffer = buffer;
  const env = c.createGain();
  env.gain.setValueAtTime(Math.max(0.0005, gain * sfxVolume), start);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(env).connect(c.destination);
  src.start(start);
}

// --- UI juice -------------------------------------------------------------
export function playHover() { tone(740, 0.05, { type: 'sine', gain: 0.08 }); }
export function playClick() { tone(220, 0.09, { type: 'square', gain: 0.22, glideTo: 90 }); }
export function playConfirm() {
  tone(440, 0.09, { type: 'triangle', gain: 0.2 });
  tone(660, 0.14, { type: 'triangle', gain: 0.22, delay: 0.06 });
}
export function playBack() { tone(300, 0.08, { type: 'sine', gain: 0.15, glideTo: 180 }); }

// --- Gameplay juice ---------------------------------------------------------
export function playWhoosh() { noiseBurst(0.18, 0.18); }
export function playImpactLight() {
  tone(140, 0.08, { type: 'square', gain: 0.3, glideTo: 60 });
  noiseBurst(0.08, 0.2);
}
export function playImpactHeavy() {
  tone(90, 0.22, { type: 'sawtooth', gain: 0.4, glideTo: 35 });
  noiseBurst(0.22, 0.35);
}
export function playPowerUp() {
  [392, 523, 659, 784].forEach((f, i) => tone(f, 0.12, { type: 'triangle', gain: 0.22, delay: i * 0.07 }));
}
export function playKoSting() {
  [523, 440, 349, 262].forEach((f, i) => tone(f, 0.25, { type: 'sawtooth', gain: 0.3, delay: i * 0.1 }));
  noiseBurst(0.3, 0.3, 0.3);
}

// --- Named combat-audio aliases (see combo.ts / stamina.ts / meteors.ts) --
// A thin "audio manager" layer over the tone()/noiseBurst() primitives
// above, so every sound the combo/parry/juggle/meteor systems call for has
// a dedicated, named function — easy to swap for a real recording later
// without touching the gameplay code that calls it.
export const playLightHit = playImpactLight;
export const playMediumHit = () => { tone(115, 0.14, { type: 'square', gain: 0.34, glideTo: 50 }); noiseBurst(0.12, 0.25); };
export const playHeavyHit = playImpactHeavy;
export const playLauncherHit = () => { tone(80, 0.26, { type: 'sawtooth', gain: 0.42, glideTo: 30 }); noiseBurst(0.26, 0.4); };
export function playComboHit(comboIndex: number) {
  // Pitch rises with combo length — a classic arcade "the hits keep coming" cue.
  const pitch = 180 + Math.min(14, comboIndex) * 22;
  tone(pitch, 0.07, { type: 'square', gain: 0.18 });
}
export function playComboBreak() { tone(220, 0.18, { type: 'sawtooth', gain: 0.3, glideTo: 70 }); }
export function playOnFireStart() { [392, 494, 587, 740].forEach((f, i) => tone(f, 0.16, { type: 'sawtooth', gain: 0.3, delay: i * 0.05 })); }
export function playPerfectParrySting() { tone(880, 0.1, { type: 'square', gain: 0.3 }); tone(1320, 0.14, { type: 'square', gain: 0.24, delay: 0.05 }); }
export function playGuardBreak() { tone(130, 0.2, { type: 'sawtooth', gain: 0.32, glideTo: 50 }); noiseBurst(0.2, 0.25); }
export function playDash() { noiseBurst(0.1, 0.12); }
export function playWhiff() { tone(600, 0.05, { type: 'sine', gain: 0.07, glideTo: 300 }); }
export function playLand() { tone(90, 0.06, { type: 'square', gain: 0.18 }); }

// --- Mobile menu juice: screen transitions + button presses -----------------
/** A single punchy "impact" for big screen transitions (slam-in / punch-zoom). */
export function playTransitionImpact() {
  tone(140, 0.12, { type: 'square', gain: 0.3, glideTo: 55 });
  noiseBurst(0.1, 0.3);
}
/** Short, chunky press sound for every big touch button (distinct from the softer playClick used elsewhere). */
export function playButtonPress() { tone(180, 0.07, { type: 'square', gain: 0.26, glideTo: 240 }); }

// --- Announcer stinger (see announcer.ts) -----------------------------------
// There's no real announcer voice recording in the project — announce()
// uses the browser's built-in SpeechSynthesis, which sounds flat/robotic on
// most devices no matter how pitch/rate are tuned. A short synthesized
// "hype" stinger (quick rising horn-ish blast + a noise crack, like an
// arcade game-show sting) plays under every announcer line to sell the
// energy the TTS voice alone can't — the same trick real announcer games
// use to layer SFX under a voice line rather than relying on the voice
// alone.
export function playAnnouncerStinger() {
  tone(220, 0.09, { type: 'sawtooth', gain: 0.22, glideTo: 440 });
  tone(440, 0.1, { type: 'square', gain: 0.16, delay: 0.06 });
  noiseBurst(0.08, 0.18, 0.05);
}

// --- Looping menu music bed -------------------------------------------------
// A tiny four-note arpeggio loop, not a composed track — a genuine audio
// cue that fills the silence while the menu is on screen, nothing more.
let musicTimer: number | null = null;
let musicGain: GainNode | null = null;
const MENU_NOTES = [220, 262, 330, 262, 220, 196, 220, 262];

export function startMenuMusic() {
  const c = getCtx();
  if (!c || musicTimer !== null) return;
  musicGain = c.createGain();
  musicGain.gain.value = musicVolume * 0.18;
  musicGain.connect(c.destination);
  let step = 0;
  const playStep = () => {
    if (!musicGain) return;
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = MENU_NOTES[step % MENU_NOTES.length];
    const env = c.createGain();
    const start = c.currentTime;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(0.5, start + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
    osc.connect(env).connect(musicGain);
    osc.start(start);
    osc.stop(start + 0.35);
    step++;
  };
  playStep();
  musicTimer = window.setInterval(playStep, 340);
}

export function stopMenuMusic() {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
  musicGain?.disconnect();
  musicGain = null;
}
