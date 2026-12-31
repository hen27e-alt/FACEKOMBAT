import './style.css';
import { startArena, stopArena } from './world';
import { startArena2D, stopArena2D } from './world2d';
import fighters from '../content/fighters.json';
import {
  loadProfile, getFighterProgress, setFighterProgress, saveProfile, getFighterMastery, updateSettings,
} from './progression/store';
import { masteryLevel, masteryTitle } from './progression/types';
import { UPGRADE_STATS, UPGRADE_LABELS, MAX_UPGRADE_LEVEL, upgradeCost } from './progression/economy';
import type { UpgradeStat } from './progression/economy';
import { SELECTABLE_ARENAS, DEFAULT_ARENA_ID } from './arena/arenaThemes';
import { ensureDailyMissions, ensureWeeklyMissions, ensureMonthlyMissions, claimMission } from './progression/missions';
import { styleRank } from './progression/style';
import { announce, setAnnouncerVolume, MENU_LINES, ONBOARDING_LINES } from './announcer';
import {
  unlockAudio, playHover, playConfirm, playBack, playButtonPress,
  setMusicVolume, setSfxVolume, startMenuMusic, stopMenuMusic,
} from './audio/sfx';
import { transitionToScreen, staggerChildEntrance } from './ui/transitions';
import type { TransitionStyle } from './ui/transitions';

type Fighter = { id: string; name: string; archetype?: string; availability: string };
const allPilotFighters = (fighters as Fighter[]).filter(fighter => fighter.availability === 'pilot');

/**
 * Test-team scope (decided 31.12): for the current local single-player
 * testing phase, narrow fighter/arena select down to a smaller, archetype-
 * balanced roster instead of the full 15 pilot fighters / 12 real arenas.
 * Nothing is deleted — flip TEST_TEAM_MODE to false (or clear the id lists)
 * to go back to the full roster for the later "global launch" phase.
 */
const TEST_TEAM_MODE = true;
const TEST_TEAM_FIGHTER_IDS = [
  'FK01', // The Brawler — brawler
  'FK05', // The Ref — brawler
  'FK11', // Masked Meteor — brawler
  'FK04', // Neon Ninja — speedster
  'FK07', // Sharkbait — speedster
  'FK13', // Lucha Loco — speedster
  'FK06', // Gorilla King — tank
  'FK14', // Robo-Brawler — tank
  'FK15', // Muck Monster — tank
];
const TEST_TEAM_ARENA_IDS = ['MOON', 'FAST_FOOD', 'STADIUM', 'SCHOOL', 'ATLANTIS'];

const pilotFighters = TEST_TEAM_MODE
  ? allPilotFighters.filter(fighter => TEST_TEAM_FIGHTER_IDS.includes(fighter.id))
  : allPilotFighters;
const selectableArenas = TEST_TEAM_MODE
  ? SELECTABLE_ARENAS.filter(arena => TEST_TEAM_ARENA_IDS.includes(arena.id))
  : SELECTABLE_ARENAS;

const $ = (id: string) => document.getElementById(id)!;
const main = $('main-menu');
const modes = $('mode-menu');
const fighterMenu = $('fighter-menu');
const arenaMenu = $('arena-menu');
const upgradesMenu = $('upgrades-menu');
const customMenu = $('custom-menu');
const settingsMenu = $('settings-menu');
const missionsMenu = $('missions-menu');
const profileMenu = $('profile-menu');
const game = $('game-screen');
const rotate = $('rotate-overlay');
let selectedMode = '3d';
let selectedFighter = pilotFighters[0]?.id ?? 'FK01';
let selectedTeam: string[] = [];
let selectedArena = selectableArenas.some(arena => arena.id === DEFAULT_ARENA_ID)
  ? DEFAULT_ARENA_ID
  : (selectableArenas[0]?.id ?? DEFAULT_ARENA_ID);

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

type Screen = 'main' | 'modes' | 'fighters' | 'arenas' | 'game' | 'upgrades' | 'custom' | 'settings' | 'missions' | 'profile';

// Every screen element, keyed by name, so show() can look up both the
// target screen and (for the exit animation) whichever screen is currently
// visible without a long if/else chain.
const SCREENS: Record<Screen, HTMLElement> = {
  main, modes, fighters: fighterMenu, arenas: arenaMenu, game, upgrades: upgradesMenu,
  custom: customMenu, settings: settingsMenu, missions: missionsMenu, profile: profileMenu,
};
// Per-screen transition "flavor" (see ui/transitions.ts): fighter/arena
// select get the showier punch-zoom (you're picking something exciting),
// entering a fight gets the biggest explode, everything else gets a quick
// side slam-in.
const SCREEN_STYLE: Partial<Record<Screen, TransitionStyle>> = {
  fighters: 'punch-zoom', arenas: 'punch-zoom', game: 'explode',
};
let currentScreen: Screen = 'main';

// --- Simple navigation stack, so every "Back" button returns to wherever
// the player actually came from (Fighters opened straight from Home goes
// back to Home; opened via Play → Mode Select → Fighters goes back to Mode
// Select) instead of each back-button hardcoding one fixed target screen.
const navStack: Screen[] = ['main'];
/** Forward navigation (opening a screen deeper in the flow) — pushes onto the stack. */
function navigateTo(screen: Screen) {
  navStack.push(screen);
  show(screen);
}
/** Back navigation — pops the stack and returns to whatever is now on top (never below 'main'). */
function goBack() {
  if (navStack.length > 1) navStack.pop();
  show(navStack[navStack.length - 1]);
}

function show(screen: Screen) {
  const fromEl = SCREENS[currentScreen];
  const toEl = SCREENS[screen];
  transitionToScreen(fromEl, toEl, SCREEN_STYLE[screen] ?? 'slam');
  currentScreen = screen;
  if (screen === 'main') { refreshCurrencyPill(); refreshMenuStats(); startMenuMusic(); } else { stopMenuMusic(); }
  if (screen === 'upgrades') renderUpgrades();
  if (screen === 'custom') refreshCustomScreen();
  if (screen !== 'custom') stopCamera();
  if (screen === 'fighters') renderFighters();
  if (screen === 'arenas') renderArenas();
  if (screen === 'settings') renderSettings();
  if (screen === 'missions') renderMissions('daily');
  if (screen === 'profile') renderProfile();
  if (screen === 'game') {
    updateOrientation();
    // Fixed (31.12, real-device test): these two HUD strings were hardcoded
    // in index.html for 3D mode ("Training fight · 3D FREE ROAM" and the
    // camera-drag hint) and never updated for a 2D match, so every 2D fight
    // showed a wrong mode label and a hint for a camera drag that 2D mode
    // doesn't have (scene2d.ts's camera never rotates).
    const modeLabel = $('hud-mode-label');
    const hudHint = $('hud-hint');
    if (modeLabel) modeLabel.textContent = selectedMode === '2d' ? 'Training fight · 2D CLASSIC 2v2' : 'Training fight · 3D FREE ROAM';
    if (hudHint) hudHint.textContent = selectedMode === '2d' ? 'Move on the left · tag/assist bring in your partner' : 'Drag on the right to rotate the camera · move on the left';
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
  selectableArenas.forEach(arena => {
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

    // Fighter Mastery (progression/types.ts): lifetime level + title, shown
    // right on the select card so progress is visible without digging into
    // a separate screen.
    const mastery = getFighterMastery(loadProfile(), fighter.id);
    const level = masteryLevel(mastery);
    if (mastery.matches > 0) {
      const badge = document.createElement('small');
      badge.className = 'mastery-badge';
      badge.textContent = `Lv.${level} · ${masteryTitle(level)}`;
      card.append(badge);
    }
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

/** Local leaderboard + win streak + missions-remaining pill, shown right on the main menu. */
function refreshMenuStats() {
  const profile = loadProfile();
  const missions = ensureDailyMissions(profile);
  saveProfile(profile); // persists a fresh mission roll on a new day
  const doneCount = missions.missions.filter(m => m.done).length;
  const missionsPill = document.getElementById('missions-pill');
  if (missionsPill) missionsPill.textContent = `${doneCount}/${missions.missions.length}`;
  const style = document.getElementById('stat-best-style');
  if (style) style.textContent = String(profile.leaderboard.bestStyleScore);
  const streak = document.getElementById('stat-win-streak');
  if (streak) streak.textContent = String(profile.leaderboard.bestWinStreak);
  const ko = document.getElementById('stat-fastest-ko');
  if (ko) ko.textContent = profile.leaderboard.fastestKoMs ? `${(profile.leaderboard.fastestKoMs / 1000).toFixed(1)}s` : '—';
}

type MissionTab = 'daily' | 'weekly' | 'monthly';
let activeMissionTab: MissionTab = 'daily';

function missionBoardFor(profile: ReturnType<typeof loadProfile>, tab: MissionTab) {
  if (tab === 'weekly') return ensureWeeklyMissions(profile);
  if (tab === 'monthly') return ensureMonthlyMissions(profile);
  return ensureDailyMissions(profile);
}

function renderMissions(tab: MissionTab = activeMissionTab) {
  activeMissionTab = tab;
  document.querySelectorAll<HTMLButtonElement>('#missions-menu .tab-button').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.tab === tab);
  });
  const profile = loadProfile();
  // Ensure all three boards exist/re-roll together so switching tabs never
  // shows a stale board from a previous day/week/month.
  ensureDailyMissions(profile);
  ensureWeeklyMissions(profile);
  ensureMonthlyMissions(profile);
  saveProfile(profile);

  const state = missionBoardFor(profile, tab);
  const list = $('missions-list');
  // Tab switch: quick fade+slide (transform/opacity only, per spec).
  list.classList.remove('tab-fade-in');
  void list.offsetWidth;
  list.classList.add('tab-fade-in');
  list.innerHTML = '';
  state.missions.forEach(mission => {
    const row = document.createElement('div');
    row.className = 'upgrade-row mission-row';
    const pct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
    row.innerHTML = `
      <div class="upgrade-row-head"><span>${mission.flavor}</span><small>${mission.progress}/${mission.target}</small></div>
      <div class="mission-progress-track"><div class="mission-progress-fill" style="width:${pct}%"></div></div>`;
    const footer = document.createElement('div');
    footer.className = 'upgrade-stat';
    footer.innerHTML = `<span>Reward</span><span>${mission.reward} coins</span>`;
    const claimButton = document.createElement('button');
    claimButton.className = 'upgrade-buy claim-button';
    claimButton.type = 'button';
    if (mission.claimed) {
      claimButton.textContent = '✅ Claimed';
      claimButton.disabled = true;
    } else if (mission.done) {
      claimButton.textContent = `Claim ${mission.reward} coins`;
      claimButton.addEventListener('click', () => {
        const current = loadProfile();
        const board = missionBoardFor(current, tab);
        const granted = claimMission(board, mission.id);
        if (granted > 0) {
          current.currency += granted;
          saveProfile(current);
          playConfirm();
          refreshCurrencyPill();
          renderMissions(tab);
        }
      });
    } else {
      claimButton.textContent = 'In progress…';
      claimButton.disabled = true;
    }
    footer.append(claimButton);
    row.append(footer);
    list.append(row);
  });
}

function renderSettings() {
  const { settings } = loadProfile();
  (document.getElementById('setting-music') as HTMLInputElement).value = String(Math.round(settings.musicVolume * 100));
  (document.getElementById('setting-sfx') as HTMLInputElement).value = String(Math.round(settings.sfxVolume * 100));
  (document.getElementById('setting-announcer') as HTMLInputElement).value = String(Math.round(settings.announcerVolume * 100));
  (document.getElementById('setting-shake') as HTMLInputElement).checked = settings.screenShake;
  (document.getElementById('setting-flash') as HTMLInputElement).checked = settings.reduceFlashing;
  (document.getElementById('setting-chaos') as HTMLInputElement).checked = settings.chaosMode;
}

function wireSettingsControls() {
  const persist = (patch: Parameters<typeof updateSettings>[1]) => {
    const profile = loadProfile();
    updateSettings(profile, patch);
    saveProfile(profile);
  };
  $('setting-music').addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value) / 100;
    setMusicVolume(v);
    persist({ musicVolume: v });
  });
  $('setting-sfx').addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value) / 100;
    setSfxVolume(v);
    persist({ sfxVolume: v });
  });
  $('setting-announcer').addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value) / 100;
    setAnnouncerVolume(v);
    persist({ announcerVolume: v });
  });
  $('setting-shake').addEventListener('change', (e) => persist({ screenShake: (e.target as HTMLInputElement).checked }));
  $('setting-flash').addEventListener('change', (e) => persist({ reduceFlashing: (e.target as HTMLInputElement).checked }));
  $('setting-chaos').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    persist({ chaosMode: on });
    if (on) announce(MENU_LINES.chaos);
  });
}

// --- Profile / Login (local-only; see progression/store.ts) ----------------
// No backend exists for this app yet, so "login" is just picking a display
// name that's saved to this browser (profile.playerName + profile.loggedIn).
// Mirrors the spec's two states: a simple create-profile screen before a
// name is chosen, and a stats/rank view afterward.
function renderProfile() {
  const profile = loadProfile();
  const loginView = $('profile-login-view');
  const loggedInView = $('profile-logged-in-view');
  if (!profile.loggedIn) {
    loginView.classList.remove('hidden');
    loggedInView.classList.add('hidden');
    (document.getElementById('profile-username-input') as HTMLInputElement).value = '';
    return;
  }
  loginView.classList.add('hidden');
  loggedInView.classList.remove('hidden');
  $('profile-avatar').textContent = profile.avatarEmoji;
  $('profile-username-display').textContent = profile.playerName;
  $('profile-rank-display').textContent = styleRank(profile.leaderboard.bestStyleScore);
  $('profile-stat-streak').textContent = String(profile.winStreak);
  $('profile-stat-style').textContent = String(profile.leaderboard.bestStyleScore);
  const totalMatches = Object.values(profile.mastery).reduce((sum, m) => sum + m.matches, 0);
  $('profile-stat-matches').textContent = String(totalMatches);
}

function wireProfileScreen() {
  $('profile-back').addEventListener('click', () => goBack());
  $('profile-create-button').addEventListener('click', () => {
    const input = document.getElementById('profile-username-input') as HTMLInputElement;
    const name = input.value.trim();
    if (!name) { input.focus(); return; }
    const profile = loadProfile();
    profile.playerName = name;
    profile.loggedIn = true;
    saveProfile(profile);
    playConfirm();
    renderProfile();
  });
  $('profile-edit-button').addEventListener('click', () => {
    const profile = loadProfile();
    profile.loggedIn = false;
    saveProfile(profile);
    renderProfile();
    window.setTimeout(() => (document.getElementById('profile-username-input') as HTMLInputElement)?.focus(), 50);
  });
  $('profile-missions-button').addEventListener('click', () => navigateTo('missions'));
}

// --- Missions Board tabs (Daily / Weekly / Monthly) -------------------------
function wireMissionTabs() {
  document.querySelectorAll<HTMLButtonElement>('#missions-menu .tab-button').forEach(btn => {
    btn.addEventListener('click', () => renderMissions(btn.dataset.tab as MissionTab));
  });
}

// --- Onboarding (first-time tutorial) ---------------------------------------
function runOnboardingIfNeeded() {
  const profile = loadProfile();
  if (profile.onboardingDone) return;
  const overlay = $('onboarding-overlay');
  const titleEl = $('onboarding-title');
  const textEl = $('onboarding-text');
  const nextButton = $('onboarding-next') as HTMLButtonElement;
  let step = 0;
  const showStep = () => {
    titleEl.textContent = `Step ${step + 1} of ${ONBOARDING_LINES.length}`;
    textEl.textContent = ONBOARDING_LINES[step];
    announce(ONBOARDING_LINES[step]);
    nextButton.textContent = step === ONBOARDING_LINES.length - 1 ? 'Let\'s go! →' : 'Next →';
  };
  const finish = () => {
    const current = loadProfile();
    current.onboardingDone = true;
    current.currency += 50;
    current.firstStylePoints = 0;
    current.firstTitle = 'Fresh Face';
    saveProfile(current);
    overlay.classList.add('hidden');
    refreshCurrencyPill();
  };
  nextButton.onclick = () => {
    playConfirm();
    step++;
    if (step >= ONBOARDING_LINES.length) finish();
    else showStep();
  };
  $('onboarding-skip').addEventListener('click', () => { playBack(); finish(); }, { once: true });
  overlay.classList.remove('hidden');
  showStep();
}

// --- Global menu juice: press animation + punchy sound on every big button -
// Delegated on `document` (rather than queried once) so it covers buttons
// that are created later by renderFighters()/renderArenas()/renderUpgrades()
// /renderMissions(), not just the ones present at page load. Mobile-only per
// spec: no hover states (hover sound only fires on a real mouse, guarded by
// `(hover: hover)` so it's a no-op on touch), scale-down-then-bounce press
// feedback on every tap, and a distinct punchier playButtonPress sound
// (rather than the softer playClick used by in-match HUD controls).
const JUICE_SELECTOR = '.primary-button, .secondary-button, .mode-card, .back-button, .fighter-card, .upgrade-buy, .tab-button';
const HAS_HOVER = window.matchMedia('(hover: hover)').matches;
function wireMenuJuice() {
  const unlockOnce = () => { unlockAudio(); window.removeEventListener('pointerdown', unlockOnce); };
  window.addEventListener('pointerdown', unlockOnce);

  if (HAS_HOVER) {
    let lastHovered: Element | null = null;
    document.addEventListener('mouseover', (e) => {
      const button = (e.target as HTMLElement).closest(JUICE_SELECTOR);
      if (button && button !== lastHovered) playHover();
      lastHovered = button;
    });
  }

  // Press animation: scale to 0.92 on press, bounce back to 1.0 on release —
  // driven by a class toggle (keeps the actual keyframe timing in CSS) so it
  // works uniformly across every current and future button matching the
  // selector without each one needing its own listener.
  document.addEventListener('pointerdown', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>(JUICE_SELECTOR);
    if (!button) return;
    button.classList.remove('button-press-anim');
    void button.offsetWidth;
    button.classList.add('button-press-anim');
    playButtonPress();
  });
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest(JUICE_SELECTOR)) playConfirm();
  });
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
$('upgrades-button').addEventListener('click', () => { announce(MENU_LINES.upgrades); navigateTo('upgrades'); });
$('upgrades-back').addEventListener('click', () => goBack());
$('settings-button').addEventListener('click', () => { announce(MENU_LINES.settings); navigateTo('settings'); });
$('settings-back').addEventListener('click', () => goBack());
$('missions-button').addEventListener('click', () => { announce(MENU_LINES.missions); navigateTo('missions'); });
$('missions-back').addEventListener('click', () => goBack());
refreshCurrencyPill();
$('play-button').addEventListener('click', () => { announce(MENU_LINES.play); navigateTo('modes'); });
$('back-button').addEventListener('click', () => goBack());
function openFighterSelect() {
  selectedTeam = [];
  document.querySelectorAll('#fighters-grid .fighter-card').forEach(item => item.classList.remove('selected'));
  if (selectedMode === '3d') {
    const grid = $('fighters-grid');
    const first = grid.querySelector(`[data-fighter-id="${selectedFighter}"]`);
    first?.classList.add('selected');
  }
  // Fixed (31.12, real-device test): this used to always say "15 pilot
  // fighters ... share a training model with different ID colors" — stale
  // from before each FK01-FK15 pilot got its own real rigged Mixamo model
  // (see fighters.ts), and wrong on the count once test-team scoping
  // narrowed the roster. Only the training rival (fighters.ts's
  // createRival) is still the plain capsule dummy by design.
  $('fighter-note').textContent = selectedMode === '2d'
    ? 'Pick two fighters for your team (up to 2).'
    : `${pilotFighters.length} pilot fighters available, each with their own character model.`;
  announce(MENU_LINES.fighters);
  navigateTo('fighters');
}
$('launch-button').addEventListener('click', openFighterSelect);
$('fighter-back').addEventListener('click', () => goBack());
// Home-screen shortcuts straight into Fighter Select / Arena Select, for
// browsing the roster/arenas without starting a training fight (spec's
// standalone "Fighter Select" / "Arena Select" screens, reachable directly
// from Home — not only after Play → Mode Select).
$('home-fighters-button')?.addEventListener('click', () => { selectedMode = selectedMode || '3d'; openFighterSelect(); });
$('home-arenas-button')?.addEventListener('click', () => { announce(MENU_LINES.arena); navigateTo('arenas'); });
$('profile-button')?.addEventListener('click', () => navigateTo('profile'));
$('fighter-confirm').addEventListener('click', () => { announce(MENU_LINES.arena); navigateTo('arenas'); });
$('arena-back').addEventListener('click', () => goBack());
$('arena-confirm').addEventListener('click', () => { announce(MENU_LINES.play); navigateTo('game'); });
// Exiting a match always lands back on fighter select (to pick a rematch),
// not strictly "one step back" — so this truncates the nav stack down to
// 'fighters' rather than calling goBack(), keeping Back consistent with
// Home/Mode-Select/Fighters/Arenas/Game as the normal flow's stack shape.
function exitToFighterSelect() {
  const idx = navStack.lastIndexOf('fighters');
  navStack.length = idx >= 0 ? idx + 1 : 1;
  show(navStack[navStack.length - 1] ?? 'fighters');
}
$('exit-game').addEventListener('click', exitToFighterSelect);
$('result-exit').addEventListener('click', exitToFighterSelect);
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

$('custom-button').addEventListener('click', () => { announce(MENU_LINES.custom); navigateTo('custom'); });
$('custom-back').addEventListener('click', () => goBack());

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

// --- Startup: apply saved audio settings, wire menu juice, run onboarding --
(() => {
  const profile = loadProfile();
  setMusicVolume(profile.settings.musicVolume);
  setSfxVolume(profile.settings.sfxVolume);
  setAnnouncerVolume(profile.settings.announcerVolume);
  wireSettingsControls();
  wireProfileScreen();
  wireMissionTabs();
  wireMenuJuice();
  refreshMenuStats();
  // The Home screen is visible by default (no transitionToScreen() call
  // happens for it on page load), so its staggered button entrance has to
  // be kicked off here explicitly, or the buttons would stay at opacity:0
  // forever (see .stagger-children CSS).
  staggerChildEntrance(main);
  // "FACE KOMBAT!" hype line on first load, then the first-time tutorial if
  // the player hasn't been through it yet.
  announce(MENU_LINES.title[Math.floor(Math.random() * MENU_LINES.title.length)]);
  runOnboardingIfNeeded();
})();
