// The NBA-Jam-style announcer. There's no recorded voice-over in the
// project, so "voice line" is delivered two ways, both real and working
// right now (no placeholder/no-op):
//   1. SpeechSynthesis (built into every modern mobile/desktop browser) —
//      an actual spoken line, picked to sound hype rather than robotic
//      where possible.
//   2. An on-screen caption banner (#announcer-caption in index.html) so
//      the line is always readable even with sound off, on unsupported
//      browsers, or if "Reduce flashing"/TTS is disabled.
// Volume is controlled by the Settings menu's "Announcer" slider.
let announcerVolume = 0.8;
let enabled = true;
let selectedVoice: SpeechSynthesisVoice | null = null;

export function setAnnouncerVolume(v: number) {
  announcerVolume = Math.max(0, Math.min(1, v));
  enabled = announcerVolume > 0.02;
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

/** Speaks + captions a line. Safe to call even where speechSynthesis is unsupported. */
export function announce(text: string) {
  showCaption(text);
  if (!enabled) return;
  if (!('speechSynthesis' in window)) return;
  try {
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
