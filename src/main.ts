import './style.css';
import { startArena, stopArena } from './world';
import { startArena2D, stopArena2D } from './world2d';
import fighters from '../content/fighters.json';
import { loadProfile, getFighterProgress, setFighterProgress, saveProfile } from './progression/store';
import { UPGRADE_STATS, UPGRADE_LABELS, MAX_UPGRADE_LEVEL, upgradeCost } from './progression/economy';
import type { UpgradeStat } from './progression/economy';

type Fighter = { id: string; nameHe: string; name: string; availability: string };
const pilotFighters = (fighters as Fighter[]).filter(fighter => fighter.availability === 'pilot');
const $ = (id: string) => document.getElementById(id)!;
const main = $('main-menu');
const modes = $('mode-menu');
const fighterMenu = $('fighter-menu');
const upgradesMenu = $('upgrades-menu');
const game = $('game-screen');
const rotate = $('rotate-overlay');
let selectedMode = '3d';
let selectedFighter = pilotFighters[0]?.id ?? 'FK01';
let selectedTeam: string[] = [];

function pickRivalDuo(exclude: string[]): [string, string] {
  const pool = pilotFighters.map(f => f.id).filter(id => !exclude.includes(id));
  const a = pool[Math.floor(Math.random() * pool.length)] ?? 'FK02';
  const b = pool.filter(id => id !== a)[Math.floor(Math.random() * (pool.length - 1))] ?? 'FK03';
  return [a, b];
}

function show(screen: 'main' | 'modes' | 'fighters' | 'game' | 'upgrades') {
  main.classList.toggle('hidden', screen !== 'main');
  modes.classList.toggle('hidden', screen !== 'modes');
  fighterMenu.classList.toggle('hidden', screen !== 'fighters');
  upgradesMenu.classList.toggle('hidden', screen !== 'upgrades');
  game.classList.toggle('hidden', screen !== 'game');
  if (screen === 'main') refreshCurrencyPill();
  if (screen === 'upgrades') renderUpgrades();
  if (screen === 'game') {
    updateOrientation();
    if (selectedMode === '2d') {
      const teamA: [string, string] = [selectedTeam[0] ?? selectedFighter, selectedTeam[1] ?? pickRivalDuo([selectedFighter])[0]];
      const teamB = pickRivalDuo(teamA);
      startArena2D($('game-canvas') as HTMLCanvasElement, teamA, teamB);
    } else {
      startArena($('game-canvas') as HTMLCanvasElement, selectedFighter);
    }
  } else {
    stopArena();
    stopArena2D();
    rotate.classList.add('hidden');
  }
}
function updateOrientation() {
  rotate.classList.toggle('hidden', !window.matchMedia('(orientation: portrait)').matches || game.classList.contains('hidden'));
}
function renderFighters() {
  const grid = $('fighters-grid');
  grid.innerHTML = '';
  pilotFighters.forEach((fighter, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `fighter-card${fighter.id === selectedFighter ? ' selected' : ''}`;
    card.dataset.fighterId = fighter.id;
    const swatch = document.createElement('span');
    swatch.className = 'fighter-swatch';
    swatch.dataset.tone = String(index % 5);
    const name = document.createElement('strong');
    name.textContent = fighter.nameHe;
    const sub = document.createElement('small');
    sub.textContent = fighter.name;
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
  if (pill) pill.textContent = `${loadProfile().currency} מטבעות`;
}

function renderUpgrades() {
  const profile = loadProfile();
  const currencyLabel = $('upgrades-currency');
  currencyLabel.textContent = String(profile.currency);
  const list = $('upgrades-list');
  list.innerHTML = '';
  pilotFighters.forEach(fighter => {
    const row = document.createElement('div');
    row.className = 'upgrade-row';
    const head = document.createElement('div');
    head.className = 'upgrade-row-head';
    head.innerHTML = `<span>${fighter.nameHe}</span><small>${fighter.name}</small>`;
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
      buyButton.textContent = maxed ? 'מקסימום' : `שדרג (${cost})`;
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
    ? 'בחר שני לוחמים לצוות שלך (עד 2).'
    : '15 לוחמי Pilot זמינים. בשלב הזה הם משתמשים במודל אימון משותף עם צבעי זיהוי שונים.';
  show('fighters');
});
$('fighter-back').addEventListener('click', () => show('modes'));
$('fighter-confirm').addEventListener('click', () => show('game'));
$('exit-game').addEventListener('click', () => show('fighters'));
$('result-exit').addEventListener('click', () => show('fighters'));
document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach(item => item.classList.remove('selected'));
    button.classList.add('selected');
    selectedMode = button.dataset.mode || '3d';
    $('launch-button').textContent = selectedMode === '2d' ? 'המשך לבחירת צוות ←' : 'המשך לבחירת לוחם ←';
  });
});
window.addEventListener('resize', updateOrientation);
window.addEventListener('orientationchange', updateOrientation);
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error));
}
