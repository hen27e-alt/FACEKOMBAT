// Looks up and updates the combat HUD DOM elements (health bars, result
// overlay, status line). Pure DOM glue, no Babylon or game-state logic.
export interface HudElements {
  joystick: HTMLElement;
  knob: HTMLElement;
  jumpButton: HTMLButtonElement;
  attackButton: HTMLButtonElement;
  blockButton: HTMLButtonElement;
  dashButton: HTMLButtonElement | null;
  specialButton: HTMLButtonElement | null;
  interactButton: HTMLButtonElement | null;
  tagButton: HTMLButtonElement | null;
  assistButton: HTMLButtonElement | null;
  playerFill: HTMLElement | null;
  playerLabel: HTMLElement | null;
  resultOverlay: HTMLElement | null;
  resultTitle: HTMLElement | null;
  resultText: HTMLElement | null;
  restartButton: HTMLButtonElement | null;
  healthFill: HTMLElement | null;
  healthLabel: HTMLElement | null;
  combatStatus: HTMLElement | null;
  comboCounter: HTMLElement | null;
  staminaFill: HTMLElement | null;
}

/** Returns null if any control required for gameplay is missing. */
export function getHudElements(): HudElements | null {
  const joystick = document.getElementById('joystick');
  const knob = document.getElementById('stick-knob');
  const jumpButton = document.getElementById('jump-button') as HTMLButtonElement | null;
  const attackButton = document.getElementById('attack-button') as HTMLButtonElement | null;
  const blockButton = document.getElementById('block-button') as HTMLButtonElement | null;

  if (!joystick || !knob || !jumpButton || !attackButton || !blockButton) return null;

  return {
    joystick,
    knob,
    jumpButton,
    attackButton,
    blockButton,
    dashButton: document.getElementById('dash-button') as HTMLButtonElement | null,
    specialButton: document.getElementById('special-button') as HTMLButtonElement | null,
    interactButton: document.getElementById('interact-button') as HTMLButtonElement | null,
    tagButton: document.getElementById('tag-button') as HTMLButtonElement | null,
    assistButton: document.getElementById('assist-button') as HTMLButtonElement | null,
    playerFill: document.getElementById('player-health-fill'),
    playerLabel: document.getElementById('player-health-label'),
    resultOverlay: document.getElementById('result-overlay'),
    resultTitle: document.getElementById('result-title'),
    resultText: document.getElementById('result-text'),
    restartButton: document.getElementById('restart-round') as HTMLButtonElement | null,
    healthFill: document.getElementById('dummy-health-fill'),
    healthLabel: document.getElementById('dummy-health-label'),
    combatStatus: document.getElementById('combat-status'),
    comboCounter: document.getElementById('combo-counter'),
    staminaFill: document.getElementById('stamina-fill'),
  };
}

/** Big, juicy on-screen combo counter — hidden entirely at 0. `tier` drives escalating visual intensity (see arena/combo.ts). */
export function setComboCounter(hud: HudElements, streak: number, tier: 'none' | 'building' | 'hype' | 'on_fire') {
  const el = hud.comboCounter;
  if (!el) return;
  if (streak <= 1) {
    el.classList.add('hidden');
    el.classList.remove('combo-building', 'combo-hype', 'combo-on-fire');
    return;
  }
  el.classList.remove('hidden');
  el.textContent = tier === 'on_fire' ? `${streak} HIT COMBO — ON FIRE!` : `${streak} HIT COMBO`;
  el.classList.toggle('combo-building', tier === 'building');
  el.classList.toggle('combo-hype', tier === 'hype');
  el.classList.toggle('combo-on-fire', tier === 'on_fire');
  // restart the pop animation on every new hit
  el.classList.remove('combo-pop');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('combo-pop');
}

export function setStaminaBar(hud: HudElements, value: number, max: number) {
  if (!hud.staminaFill) return;
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  hud.staminaFill.style.width = `${pct}%`;
  hud.staminaFill.classList.toggle('stamina-low', pct <= 20);
}

export function updateHealth(
  hud: HudElements,
  playerHealth: number,
  rivalHealth: number,
  playerMaxHealth = 100,
  rivalMaxHealth = 100,
) {
  if (hud.healthFill) hud.healthFill.style.width = `${Math.min(100, (rivalHealth / rivalMaxHealth) * 100)}%`;
  if (hud.playerFill) hud.playerFill.style.width = `${Math.min(100, (playerHealth / playerMaxHealth) * 100)}%`;
  if (hud.healthLabel) hud.healthLabel.textContent = `Training rival · ${rivalHealth}/${rivalMaxHealth}`;
  if (hud.playerLabel) hud.playerLabel.textContent = `You · ${playerHealth}/${playerMaxHealth}`;
}

export function setCombatStatus(hud: HudElements, text: string) {
  if (hud.combatStatus) hud.combatStatus.textContent = text;
}
