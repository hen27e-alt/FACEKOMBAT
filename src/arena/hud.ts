// Looks up and updates the combat HUD DOM elements (health bars, result
// overlay, status line). Pure DOM glue, no Babylon or game-state logic.
export interface HudElements {
  joystick: HTMLElement;
  knob: HTMLElement;
  jumpButton: HTMLButtonElement;
  attackButton: HTMLButtonElement;
  blockButton: HTMLButtonElement;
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
  };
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
