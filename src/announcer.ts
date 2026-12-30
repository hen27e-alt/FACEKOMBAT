// The NBA-Jam-style announcer. There's no recorded human voice-over in the
// project, so "voice line" is delivered three ways, in priority order:
//   1. A pre-rendered real audio clip (public/audio/announcer/*.mp3 - see
//      announcer-clips.json), covering every fixed/closed-set line in the
//      game (menu lines, onboarding, win/lose, combo callouts, etc). These
//      are a synthesized voice (espeak-ng) processed with pitch-down,
//      compression, light distortion and an echo tail to read as a baked
//      "arena PA announcer" instead of a live device TTS voice — not a
//      human voice actor, but real audio files, consistent across every
//      phone, rather than whatever SpeechSynthesis voice that phone has.
//   2. Live SpeechSynthesis (built into every modern mobile/desktop
//      browser), as a fallback ONLY for dynamic/interpolated lines that
//      can't be pre-rendered (e.g. mission-complete text, Chaos Mode
//      modifier descriptions) — these will still sound like a generic
//      device voice.
//   3. An on-screen caption banner (#announcer-caption in index.html) so
//      the line is always readable even with sound off, on unsupported
//      browsers, or if "Reduce flashing"/TTS is disabled. Always shown,
//      regardless of which of the above (if either) also plays.
// Volume is controlled by the Settings menu's "Announcer" slider.
import announcerClips from './audio/announcer-clips.json';
import { playAnnouncerStinger } from './audio/sfx';

let announcerVolume = 0.8;
let enabled = true;
let selectedVoice: SpeechSynthesisVoice | null = null;
let currentClip: HTMLAudioElement | null = null;

export function setAnnouncerVolume(v: number) {
  announcerVolume = Math.max(0, Math.min(1, v));
  enabled = announcerVolume > 0.02;
  if (currentClip) currentClip.volume = announcerVolume;
}
export function getAnnouncerVolume() { return announcerVolume; }

function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return;
  // Prefer an English voice that sounds a bit more "announcer" (male, en-US) if one exists; fall back to the first available.
  selectedVoice = voices.find(v => /en-US/i.test(v.lang) && /male/i.test(v.name))
    ?? voices.find(v => /en/i.test(v.lang))
    ?? voices[0];
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = pickVoice;
}

let captionTimer: number | null = null;

function showCaption(text: string) {
  const el = document.getElementById('announcer-caption');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('hidden');
  el.classList.remove('announcer-pop');
  // restart the pop-in animation every time
  void (el as HTMLElement).offsetWidth;
  el.classList.add('announcer-pop');
  if (captionTimer !== null) window.clearTimeout(captionTimer);
  captionTimer = window.setTimeout(() => el.classList.add('hidden'), 2600);
}

/** Speaks + captions a line. Safe to call even where speechSynthesis/audio playback is unsupported. */
export function announce(text: string) {
  showCaption(text);
  if (!enabled) return;

  const clipPath = (announcerClips as Record<string, string>)[text];
  if (clipPath) {
    try {
      currentClip?.pause(); // don't stack overlapping lines
      const audio = new Audio(`${import.meta.env.BASE_URL}${clipPath}`);
      audio.volume = announcerVolume;
      currentClip = audio;
      void audio.play().catch(() => {
        // Autoplay can be blocked before the first user gesture unlocks
        // audio — caption is already shown, so just skip the sound.
      });
    } catch {
      // Audio() can throw in odd embedded contexts — caption already shown.
    }
    return;
  }

  // No pre-rendered clip for this (dynamic) line — fall back to live TTS,
  // with a quick synthesized "stinger" layered under it so even the plain
  // device voice reads as part of a hype moment rather than a bare robot.
  if (!('speechSynthesis' in window)) return;
  try {
    playAnnouncerStinger();
    window.speechSynthesis.cancel(); // don't stack overlapping lines
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.05;
    utter.pitch = 0.85;
    utter.volume = announcerVolume;
    if (selectedVoice) utter.voice = selectedVoice;
    window.speechSynthesis.speak(utter);
  } catch {
    // speechSynthesis can throw in odd embedded contexts — caption already shown, so just move on.
  }
}

const pick = (lines: string[]) => lines[Math.floor(Math.random() * lines.length)];

export const MENU_LINES = {
  title: ['FACE KOMBAT!', 'Are you ready?!'],
  play: 'Let\'s go!',
  fighters: 'Choose your fighter!',
  missions: 'Time to cause problems!',
  chaos: 'Things are about to get weird!',
  settings: 'Don\'t touch that dial!',
  upgrades: 'Time to get stronger!',
  custom: 'Say cheese, champ!',
  arena: 'Pick your battlefield!',
};

export const ONBOARDING_LINES = [
  'This is the move stick — drag it to get around. Try not to walk into a wall.',
  'This is the attack button. Try not to miss.',
  'This is block — hold it right before a hit for a perfect parry. Flashy and extremely smug.',
  'Now go make a mess. Good luck out there, champ!',
];

export const RESULT_HYPE_LINES = [
  'BOOMSHAKALAKA!', 'He\'s on fire!', 'From downtown... the face!', 'Rejected!',
  'And the crowd goes mild!', 'Is he serious?!', 'Nothing but face!',
];

export function announceResultHype() { announce(pick(RESULT_HYPE_LINES)); }

export const STREAK_LINE = 'He\'s on fire!';

export function announceChaosModifiers(lines: string[]) {
  if (lines.length === 0) return;
  announce(lines.join(' '));
}
