import './style.css';
import { startArena, stopArena } from './world';
const $=(id:string)=>document.getElementById(id)!;
const main=$('main-menu'), modes=$('mode-menu'), game=$('game-screen'), rotate=$('rotate-overlay');
let selected='3d';
function show(screen:'main'|'modes'|'game'){
 main.classList.toggle('hidden',screen!=='main');modes.classList.toggle('hidden',screen!=='modes');game.classList.toggle('hidden',screen!=='game');
 if(screen==='game'){updateOrientation();startArena($('game-canvas') as HTMLCanvasElement)}else{stopArena();rotate.classList.add('hidden')}
}
function updateOrientation(){rotate.classList.toggle('hidden',!window.matchMedia('(orientation: portrait)').matches)}
$('play-button').addEventListener('click',()=>show('modes'));$('back-button').addEventListener('click',()=>show('main'));$('launch-button').addEventListener('click',()=>{if(selected==='3d')show('game')});$('exit-game').addEventListener('click',()=>show('modes'));
document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.mode-card').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');selected=b.dataset.mode||'3d';$('launch-button').toggleAttribute('disabled',selected==='2d');$('launch-button').textContent=selected==='2d'?'מצב 2D — בפיתוח':'התחל קרב ניסיון ←'}));
window.addEventListener('resize',updateOrientation);window.addEventListener('orientationchange',updateOrientation);
if('serviceWorker'in navigator&&import.meta.env.PROD)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(console.error));