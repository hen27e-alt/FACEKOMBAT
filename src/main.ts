import './style.css';
import { startArena, stopArena } from './world';
import fighters from '../content/fighters.json';

type Fighter = { id: string; nameHe: string; name: string; availability: string };
const pilotFighters = (fighters as Fighter[]).filter(fighter => fighter.availability === 'pilot');
const $ = (id: string) => document.getElementById(id)!;
const main = $('main-menu');
const modes = $('mode-menu');
const fighterMenu = $('fighter-menu');
const game = $('game-screen');
const rotate = $('rotate-overlay');
let selectedMode = '3d';
let selectedFighter = pilotFighters[0]?.id ?? 'FK01';

function show(screen: 'main' | 'modes' | 'fighters' | 'game') {
  main.classList.toggle('hidden', screen !== 'main');
  modes.classList.toggle('hidden', screen !== 'modes');
  fighterMenu.classList.toggle('hidden', screen !== 'fighters');
  game.classList.toggle('hidden', screen !== 'game');
  if (screen === 'game') {
    updateOrientation();
    startArena($('game-canvas') as HTMLCanvasElement, selectedFighter);
  } else {
    stopArena();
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
      selectedFighter = fighter.id;
      grid.querySelectorAll('.fighter-card').forEach(item => item.classList.remove('selected'));
      card.classList.add('selected');
    });
    grid.append(card);
  });
}
renderFighters();
$('play-button').addEventListener('click', () => show('modes'));
$('back-button').addEventListener('click', () => show('main'));
$('launch-button').addEventListener('click', () => { if (selectedMode === '3d') show('fighters'); });
$('fighter-back').addEventListener('click', () => show('modes'));
$('fighter-confirm').addEventListener('click', () => show('game'));
$('exit-game').addEventListener('click', () => show('fighters'));
$('result-exit').addEventListener('click', () => show('fighters'));
document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach(item => item.classList.remove('selected'));
    button.classList.add('selected');
    selectedMode = button.dataset.mode || '3d';
    $('launch-button').toggleAttribute('disabled', selectedMode === '2d');
    $('launch-button').textContent = selectedMode === '2d' ? 'מצב 2D — בפיתוח' : 'המשך לבחירת לוחם ←';
  });
});
window.addEventListener('resize', updateOrientation);
window.addEventListener('orientationchange', updateOrientation);
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error));
}
