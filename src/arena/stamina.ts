// Player stamina meter. Costs/regen per the spec. Dash and Special Attack
// (combat.ts's dashButton/specialButton handlers) spend dash/specialAttack
// below; medium_punch's cost wasn't given an exact number in the spec, so
// mediumAttack is a judgment call placed between light (free) and heavy
// (22). Rival AI doesn't spend stamina; this is a player-only system for
// now (the rival is a simple state machine, not a resource-managed fighter).
export const STAMINA_MAX = 100;

export const STAMINA_COST = {
  dash: 18,
  blockPerSecond: 10,
  mediumAttack: 14,
  heavyAttack: 22,
  specialAttack: 32,
  launcher: 25,
  /** Refunded on a successful Perfect Parry — rewards good defense. */
  perfectParryRefund: 15,
  /** Cost of a *failed* parry attempt (blocking too early, no attack to punish). */
  failedParryCost: 12,
} as const;

export const STAMINA_REGEN_PER_SECOND = 14;
/** Regen only resumes this long after the last time stamina was spent. */
export const STAMINA_REGEN_DELAY = 1;
/** How long heavy/special/launcher attacks are locked out after hitting empty. */
export const STAMINA_LOCKOUT_DURATION = 2;

export interface StaminaState {
  value: number;
  timeSinceSpend: number;
  lockoutTimer: number;
}

export function freshStamina(): StaminaState {
  return { value: STAMINA_MAX, timeSinceSpend: STAMINA_REGEN_DELAY, lockoutTimer: 0 };
}

/** Call every frame. `spending` is the amount drained this frame (e.g. blockPerSecond * dt while holding block) — pass 0 most frames. */
export function updateStamina(state: StaminaState, dt: number, spending: number): StaminaState {
  if (spending > 0) {
    state.value = Math.max(0, state.value - spending);
    state.timeSinceSpend = 0;
    if (state.value <= 0 && state.lockoutTimer <= 0) state.lockoutTimer = STAMINA_LOCKOUT_DURATION;
  } else {
    state.timeSinceSpend += dt;
    if (state.timeSinceSpend >= STAMINA_REGEN_DELAY) {
      state.value = Math.min(STAMINA_MAX, state.value + STAMINA_REGEN_PER_SECOND * dt);
    }
  }
  state.lockoutTimer = Math.max(0, state.lockoutTimer - dt);
  return state;
}

/** Attempts to spend a lump cost (e.g. a heavy attack on activation). Returns false (and does nothing) if not enough stamina or currently locked out. */
export function trySpendStamina(state: StaminaState, cost: number): boolean {
  if (state.lockoutTimer > 0 || state.value < cost) return false;
  state.value = Math.max(0, state.value - cost);
  state.timeSinceSpend = 0;
  if (state.value <= 0) state.lockoutTimer = STAMINA_LOCKOUT_DURATION;
  return true;
}

export function isHeavyLocked(state: StaminaState): boolean {
  return state.lockoutTimer > 0;
}

/** A Perfect Parry refunds stamina rather than spending it. */
export function refundStamina(state: StaminaState, amount: number) {
  state.value = Math.min(STAMINA_MAX, state.value + amount);
}
