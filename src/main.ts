import './style.css';
import { startArena, stopArena } from './world';
import { startArena2D, stopArena2D } from './world2d';
import fighters from '../content/fighters.json';
import { loadProfile, getFighterProgress, setFighterProgress, saveProfile } from './progression/store';
import { UPGRADE_STATS, UPGRADE_LABELS, MAX_UPGRADE_LEVEL, upgradeCost } from './progression/economy';
import type { UpgradeStat } from './progression/economy';
import { SELECTABLE_ARENAS, DEFAULT_ARENA_ID } from './arena/arenaThemes';

type Fighter = { id: string; name: string; archetype?: string; availability: string };
const pilotFighters = (fighters as Fighter[]).filter(fighter => fighter.availability === 'pilot');
const $ = (id: string) => document.getElementById(id)!;
const main = $('main-menu');
const modes = $('mode-menu');
const fighterMenu = $('fighter-menu');
const arenaMenu = $('arena-menu');
const upgradesMenu = $('upgrades-menu');
const customMenu = $('custom-menu');
const game = $('game-screen');
const rotate = $('rotate-overlay');
let selectedMode = '3d';
let selectedFighter = pilotFighters[0]?.id ?? 'FK01';
let selectedTeam: string[] = [];
let selectedArena = DEFAULT_ARENA_ID;

const CUSTOM_FIGHTER: Fighter = {
  id: 'CUSTOM', name: 'Crazy Fighter', archetype: 'You', availability: 'pilot',
};

/** pilotFighters plus the player's own face-capture "crazy fighter", if they've saved one. */
function getSelectableFighters(): Fighter[] {
  const profile = loadProfile();
  return profile.customFighter ? [...pilotFighters, CUSTOM_FIGHTER] : pilotFighters;
}

function pickRivalDuo(exclude: string[]): [string, string] {
  // Never picks CUSTOM — the AI rival shouldn't randomly wear the player's
  // own face.
  const pool = pilotFighters.map(f => f.id).filter(id => !exclude.includes(id));
  const a = pool[Math.floor(Math.random() * pool.length)] ?? 'FK02';
  const b = pool.filter(id => id !== a)[Math.floor(Math.random() * (pool.length - 1))] ?? 'FK03';
  return [a, b];
}

function show(screen: 'main' | 'modes' | 'fighters' | 'arenas' | 'game' | 'upgrades' | 'custom') {
  main.classList.toggle('hidden', screen !== 'main');
  modes.classList.toggle('hidden', screen !== 'modes');
  fighterMenu.classList.toggle('hidden', screen !== 'fighters');
  arenaMenu.classList.toggle('hidden', screen !== 'arenas');
  upgradesMenu.classList.toggle('hidden', screen !== 'upgrades');
  customMenu.classList.toggle('hidden', screen !== 'custom');
  game.classList.toggle('hidden', screen !== 'game');
  if (screen === 'main') refreshCurrencyPill();
  if (screen === 'upgrades') renderUpgrades();
  if (screen === 'custom') refreshCustomScreen();
  if (screen !== 'custom') stopCamera();
  if (screen === 'fighters') renderFighters();
  if (screen === 'arenas') renderArenas();
  if (screen === 'game') {
    updateOrientation();
    if (selectedMode === '2d') {
      const teamA: [string, string] = [selectedTeam[0] ?? selectedFighter, selectedTeam[1] ?? pickRivalDuo([selectedFighter])[0]];
      const teamB = pickRivalDuo(teamA);
      startArena2D($('game-canvas') as HTMLCanvasElement, teamA, teamB, selectedArena);
    } else {
      startArena($('game-canvas') as HTMLCanvasElement, selectedFighter, selectedArena);
    }
  } else {
    stopArena();
    stopArena2D();
    rotate.classList.add('hidden');
  }
}

function renderArenas() {
  const grid = $('arenas-grid');
  grid.innerHTML = '';
  SELECTABLE_ARENAS.forEach(arena => {
    const card = document.createElement('button');
    card.className = 'fighter-card arena-card';
    card.dataset.arenaId = arena.id;
    card.classList.toggle('selected', arena.id === selectedArena);
    card.innerHTML = `<strong>${arena.emoji} ${arena.name}</strong>`;
    card.addEventListener('click', () => {
      selectedArena = arena.id;
      grid.querySelectorAll('.arena-card').forEach(item => item.classList.remove('selected'));
      card.classList.add('selected');
    });
    grid.appendChild(card);
  });
}
function updateOrientation() {
  rotate.classList.toggle('hidden', !window.matchMedia('(orientation: portrait)').matches || game.classList.contains('hidden'));
}
function renderFighters() {
  const grid = $('fighters-grid');
  grid.innerHTML = '';
  getSelectableFighters().forEach((fighter, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `fighter-card${fighter.id === selectedFighter ? ' selected' : ''}`;
    card.dataset.fighterId = fighter.id;
    const swatch = document.createElement('span');
    swatch.className = 'fighter-swatch';
    swatch.dataset.tone = String(index % 5);
    const name = document.createElement('strong');
    name.textContent = fighter.name;
    const sub = document.createElement('small');
    sub.textContent = fighter.archetype ?? '';
    card.append(swatch, name, sub);
    card.addEventListener('click', () => {
      if (selectedMode === '2d') {
        if (selectedTeam.includes(fighter.id)) {
          selectedTeam = selectedTeam.filter(id => id !== fighter.id);
          card.classList.remove('selected');
        } else if (selectedTeam.length < 2) {
          selectedTeam.push(fighter.id);
          card.classList.add('selected');
        }
      } else {
        selectedFighter = fighter.id;
        grid.querySelectorAll('.fighter-card').forEach(item => item.classList.remove('selected'));
        card.classList.add('selected');
      }
    });
    grid.append(card);
  });
}
function refreshCurrencyPill() {
  const pill = document.getElementById('main-currency-pill');
  if (pill) pill.textContent = `${loadProfile().currency} coins`;
}

function renderUpgrades() {
  const profile = loadProfile();
  const currencyLabel = $('upgrades-currency');
  currencyLabel.textContent = String(profile.currency);
  const list = $('upgrades-list');
  list.innerHTML = '';
  getSelectableFighters().forEach(fighter => {
    const row = document.createElement('div');
    row.className = 'upgrade-row';
    const head = document.createElement('div');
    head.className = 'upgrade-row-head';
    head.innerHTML = `<span>${fighter.name}</span><small>${fighter.archetype ?? ''}</small>`;
    row.append(head);

    const progress = getFighterProgress(profile, fighter.id);
    UPGRADE_STATS.forEach((stat: UpgradeStat) => {
      const level = progress[stat];
      const statRow = document.createElement('div');
      statRow.className = 'upgrade-stat';

      const label = document.createElement('span');
      label.textContent = UPGRADE_LABELS[stat];

      const dots = document.createElement('span');
      dots.className = 'upgrade-stat-levels';
      for (let i = 0; i < MAX_UPGRADE_LEVEL; i++) {
        const dot = document.createElement('span');
        dot.className = `upgrade-dot${i < level ? ' filled' : ''}`;
        dots.append(dot);
      }

      const buyButton = document.createElement('button');
      buyButton.type = 'button';
      buyButton.className = 'upgrade-buy';
      const maxed = level >= MAX_UPGRADE_LEVEL;
      const cost = maxed ? 0 : upgradeCost(level);
      buyButton.textContent = maxed ? 'MAX' : `Upgrade (${cost})`;
      buyButton.disabled = maxed || profile.currency < cost;
      buyButton.addEventListener('click', () => {
        const current = loadProfile();
        const currentProgress = getFighterProgress(current, fighter.id);
        const currentLevel = currentProgress[stat];
        const buyCost = upgradeCost(currentLevel);
        if (currentLevel >= MAX_UPGRADE_LEVEL || current.currency < buyCost) return;
        current.currency -= buyCost;
        setFighterProgress(current, fighter.id, { ...currentProgress, [stat]: currentLevel + 1 });
        saveProfile(current);
        renderUpgrades();
      });

      statRow.append(label, dots, buyButton);
      row.append(statRow);
    });

    list.append(row);
  });
}

renderFighters();
$('upgrades-button').addEventListener('click', () => show('upgrades'));
$('upgrades-back').addEventListener('click', () => show('main'));
refreshCurrencyPill();
$('play-button').addEventListener('click', () => show('modes'));
$('back-button').addEventListener('click', () => show('main'));
$('launch-button').addEventListener('click', () => {
  selectedTeam = [];
  document.querySelectorAll('#fighters-grid .fighter-card').forEach(item => item.classList.remove('selected'));
  if (selectedMode === '3d') {
    const grid = $('fighters-grid');
    const first = grid.querySelector(`[data-fighter-id="${selectedFighter}"]`);
    first?.classList.add('selected');
  }
  $('fighter-note').textContent = selectedMode === '2d'
    ? 'Pick two fighters for your team (up to 2).'
    : '15 pilot fighters available. For now they share a training model with different ID colors.';
  show('fighters');
});
$('fighter-back').addEventListener('click', () => show('modes'));
$('fighter-confirm').addEventListener('click', () => show('arenas'));
$('arena-back').addEventListener('click', () => show('fighters'));
$('arena-confirm').addEventListener('click', () => show('game'));
$('exit-game').addEventListener('click', () => show('fighters'));
$('result-exit').addEventListener('click', () => show('fighters'));
document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach(item => item.classList.remove('selected'));
    button.classList.add('selected');
    selectedMode = button.dataset.mode || '3d';
    $('launch-button').textContent = selectedMode === '2d' ? 'Continue to team select →' : 'Continue to fighter select →';
  });
});
window.addEventListener('resize', updateOrientation);
window.addEventListener('orientationchange', updateOrientation);
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error));
}

// --- Crazy fighter: face capture via the device camera -------------------
// The photo never leaves the browser — it's read straight from a local
// camera stream into a canvas and saved to localStorage as a data: URL
// (see progression/store.ts). No upload, no server involved.
let cameraStream: MediaStream | null = null;
let capturedPhoto: string | null = null;

function stopCamera() {
  cameraStream?.getTracks().forEach(track => track.stop());
  cameraStream = null;
}

function resetCameraUi() {
  capturedPhoto = null;
  ($('camera-video') as HTMLVideoElement).classList.add('hidden');
  $('camera-preview').classList.add('hidden');
  $('camera-capture').classList.add('hidden');
  $('camera-retake').classList.add('hidden');
  $('camera-save').classList.add('hidden');
  $('camera-start').classList.remove('hidden');
}

function refreshCustomScreen() {
  resetCameraUi();
  const hasCustom = !!loadProfile().customFighter;
  $('custom-delete').classList.toggle('hidden', !hasCustom);
  $('camera-status').textContent = hasCustom
    ? 'You already have a saved Crazy Fighter. Retake the photo to replace it.'
    : 'No Crazy Fighter saved yet.';
}

$('custom-button').addEventListener('click', () => show('custom'));
$('custom-back').addEventListener('click', () => show('main'));

$('camera-start').addEventListener('click', async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    const video = $('camera-video') as HTMLVideoElement;
    video.srcObject = cameraStream;
    video.classList.remove('hidden');
    $('camera-start').classList.add('hidden');
    $('camera-capture').classList.remove('hidden');
    $('camera-status').textContent = 'Camera active — center your face and press "Capture".';
  } catch {
    $('camera-status').textContent = 'Couldn\'t access the camera. Check browser permissions and try again.';
  }
});

$('camera-capture').addEventListener('click', () => {
  const video = $('camera-video') as HTMLVideoElement;
  const canvas = $('camera-canvas') as HTMLCanvasElement;
  const size = Math.min(video.videoWidth || 480, video.videoHeight || 480);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const sx = ((video.videoWidth || size) - size) / 2;
  const sy = ((video.videoHeight || size) - size) / 2;
  ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
  capturedPhoto = canvas.toDataURL('image/jpeg', 0.85);
  const preview = $('camera-preview') as HTMLImageElement;
  preview.src = capturedPhoto;
  preview.classList.remove('hidden');
  video.classList.add('hidden');
  $('camera-capture').classList.add('hidden');
  $('camera-retake').classList.remove('hidden');
  $('camera-save').classList.remove('hidden');
  $('camera-status').textContent = 'This is how it\'ll look. Retake or save.';
  stopCamera();
});

$('camera-retake').addEventListener('click', () => resetCameraUi());

$('camera-save').addEventListener('click', () => {
  if (!capturedPhoto) return;
  const profile = loadProfile();
  profile.customFighter = { photoDataUrl: capturedPhoto };
  saveProfile(profile);
  $('camera-status').textContent = 'Saved! Look for "Crazy Fighter" in the fighter list.';
  $('custom-delete').classList.remove('hidden');
});

$('custom-delete').addEventListener('click', () => {
  const profile = loadProfile();
  delete profile.customFighter;
  saveProfile(profile);
  refreshCustomScreen();
});
