import type { TransformNode, Scene, ArcRotateCamera } from '@babylonjs/core';
import { Color3, Vector3 } from '@babylonjs/core';
import { GROUND_Y } from './constants';
import { getChaosState } from './chaos';
import type { AttackData } from './attack-data';
import { ATTACKS } from './attack-data';
import {
  boxesOverlap,
  computeKnockback,
  isAttackActive,
  attackDuration,
  type FighterPhysics,
  DEFAULT_PHYSICS,
} from './combat-physics';
import type { CombatSounds } from './combat-sounds';
import { playSafe } from './combat-sounds';
import type { CombatVFX } from './combat-vfx';
import type { EmissiveTarget } from './fighters';
import type { HudElements } from './hud';
import { setCombatStatus, updateHealth } from './hud';
import type { MatchStyleStats } from '../progression/style';
import { freshStyleStats } from '../progression/style';
import {
  comboTier, comboTierDamageMultiplier, comboTierJuiceMultiplier, comboThresholdLine,
  scaledComboDamage, COMBO_BREAK_LINES, attackWeightClass, baseHitstop,
  juggleGravityMultiplier, MAX_JUGGLE_HITS, JUGGLE_NO_HIT_TIMEOUT, JUGGLE_LANDING_RECOVERY,
} from './combo';
import { announce } from '../announcer';
import { setComboCounter, setStaminaBar } from './hud';
import { playComboHit, playComboBreak, playOnFireStart, playPerfectParrySting, playDash } from '../audio/sfx';
import {
  freshStamina, updateStamina, trySpendStamina, isHeavyLocked, refundStamina, STAMINA_COST, STAMINA_MAX,
} from './stamina';

type RivalState = 'approach' | 'telegraph' | 'attack' | 'recover';

export interface CombatRefs {
  fighter: TransformNode;
  fighterMaterial: EmissiveTarget;
  rival: TransformNode;
  rivalMaterial: EmissiveTarget;
  hud: HudElements;
  scene: Scene;
  camera: ArcRotateCamera;
  sounds?: CombatSounds;
  vfx?: CombatVFX;
  playAttack?: () => void;
  playHit?: () => void;
  playVictory?: () => void;
}

export interface PlayerStatMultipliers {
  damageMultiplier: number;
  incomingDamageMultiplier: number;
  healthBonus: number;
}

const DEFAULT_PLAYER_STATS: PlayerStatMultipliers = {
  damageMultiplier: 1,
  incomingDamageMultiplier: 1,
  healthBonus: 0,
};

/**
 * Real frame-data hit/hurtbox combat: attacks are defined in `attack-data.ts`
 * (startup/active/recovery in seconds, AABB hitbox vs. a standing hurtbox)
 * and resolved in `combat-physics.ts` (Y-rotation-aware box overlap,
 * weight-scaled knockback, juggle bonus for airborne targets) - replacing
 * the previous single hardcoded sphere-vs-sphere hit check. `sounds`/`vfx`
 * are optional hooks for audio/particle feedback (see combat-sounds.ts /
 * combat-vfx.ts) - both no-op safely if omitted or not yet implemented.
 * See docs/DESIGN_NOTES.md for why/when this replaced the older system.
 */
export function createCombatController(
  refs: CombatRefs,
  movementUpdate: (dt: number, canMove: boolean) => void,
  applyPlayerKnockback: (impulse: Vector3) => void,
  resetMovement: () => void,
  signal: AbortSignal,
  playerStats: PlayerStatMultipliers = DEFAULT_PLAYER_STATS,
  playerPhysics: FighterPhysics = DEFAULT_PHYSICS,
  rivalPhysics: FighterPhysics = DEFAULT_PHYSICS,
  onRoundEnd?: (result: { won: boolean; stats: MatchStyleStats; elapsedMs: number }) => string | void,
) {
  const {
    fighter, fighterMaterial, rival, rivalMaterial, hud, sounds, vfx,
  } = refs;
  const { jumpButton, attackButton, blockButton, restartButton, resultOverlay, resultTitle, resultText } = hud;

  // Bigger, punchier press feedback on every in-match HUD button (jump,
  // block, attack, dash, special, interact/tag/assist) - a bigger scale dip
  // than the menu's button-press-anim (see style.css's hud-press-anim),
  // triggered on pointerdown so it reads instantly, not after the click
  // fires. The generic `.action-buttons button:disabled` dimming already
  // existed; this adds real per-tap motion, which was previously missing
  // entirely on these buttons (only the menu's buttons had it).
  const hudButtons = [
    jumpButton, attackButton, blockButton, hud.dashButton, hud.specialButton,
    hud.interactButton, hud.tagButton, hud.assistButton,
  ].filter((b): b is HTMLButtonElement => !!b);
  for (const button of hudButtons) {
    button.addEventListener('pointerdown', () => {
      button.classList.remove('hud-press-anim');
      void button.offsetWidth;
      button.classList.add('hud-press-anim');
    }, { signal });
  }

  let currentAttack: AttackData | null = null;
  let attackElapsed = 0;
  let attackHasHit = false;

  let rivalHealth = 100;
  let playerHealth = 100 + playerStats.healthBonus;
  let blocking = false;
  let parryWindow = 0;
  let roundOver = false;
  let rivalState: RivalState = 'approach';
  let rivalStateTimer = 0;
  let playerStun = 0;
  let rivalStun = 0;
  let playerHitFlash = 0;
  let hitFlash = 0;
  let hitstopRequest = 0;

  const rivalKnockback = new Vector3(0, 0, 0);
  const PARRY_WINDOW = 0.18;

  // --- Style Points tracking (see progression/style.ts) --------------------
  // Pure bookkeeping, no gameplay effect — fed to onRoundEnd at finishRound.
  let styleStats: MatchStyleStats = freshStyleStats();
  let comboStreak = 0;
  // Combo breaks if no hit lands within COMBO_WINDOW of the last one — which
  // naturally also covers "opponent blocks" (no hit = timer keeps ticking)
  // and "opponent leaves hitstun" (hitstun durations are well under 0.9s, so
  // failing to follow up before it expires times out the same way).
  const COMBO_WINDOW = 0.9;
  let comboWindowTimer = 0;
  const matchStartedAt = performance.now();
  let stamina = freshStamina();

  // --- Juggle system (see arena/combo.ts) -----------------------------------
  // Only heavy_kick/launcher (canJuggle:true) can start or continue a juggle
  // on an airborne rival; gravity pulls the rival down faster the longer the
  // juggle runs, and it's capped at MAX_JUGGLE_HITS.
  let juggleHitCount = 0;
  let juggleNoHitTimer = 0;

  // Perfect-Parry counter window: the next player hit within this many
  // seconds of a successful Perfect Parry deals 1.4x damage.
  const PARRY_COUNTER_WINDOW = 0.8;
  const PARRY_COUNTER_DAMAGE_MULT = 1.4;
  let parryCounterTimer = 0;

  // "ON FIRE" (15+ hit combo) visual: a warm screen glow that holds for 4s
  // from the last on-fire-tier hit, matching the damage buff's duration.
  const ON_FIRE_GLOW_DURATION = 4;
  let onFireGlowTimer = 0;

  function breakCombo() {
    if (comboStreak >= 3) {
      const breakLine = pick(COMBO_BREAK_LINES);
      announce(breakLine);
      setCombatStatus(hud, breakLine);
      playComboBreak();
    }
    comboStreak = 0;
    comboWindowTimer = 0;
    onFireGlowTimer = 0;
    document.getElementById('game-screen')?.classList.remove('on-fire-glow');
    setComboCounter(hud, 0, 'none');
  }

  const WIN_LINES = [
    'Sent straight to the ER!',
    'Knocked clear into reception!',
    'Left without the condiments!',
    'VIP treatment from the fridge!',
    'Woke up already in the parking lot!',
  ];
  const LOSE_LINES = [
    "This time it's you headed to the ER...",
    "This time you're the one without condiments.",
    'This time you got knocked into reception.',
    "You got the rival's VIP treatment.",
  ];
  const pick = (lines: string[]) => lines[Math.floor(Math.random() * lines.length)];

  const finishRound = (won: boolean) => {
    if (roundOver) return;
    roundOver = true;
    blocking = false;
    blockButton.classList.remove('active');
    attackButton.disabled = true;
    jumpButton.disabled = true;
    blockButton.disabled = true;
    resultOverlay?.classList.remove('hidden');
    if (resultTitle) resultTitle.textContent = won ? 'Victory!' : 'Defeat!';
    if (won) refs.playVictory?.(); else refs.playHit?.();
    playSafe(sounds?.ko);
    const base = pick(won ? WIN_LINES : LOSE_LINES);
    // Fixed (31.12, real-device test): this flavor line only ever reached
    // resultText (on-screen text) — it was never passed to announce(), so
    // the real recorded win/lose clips for these exact lines (see
    // announcer-clips.json) never actually played as audio.
    announce(base);
    styleStats.won = won;
    const extra = onRoundEnd?.({ won, stats: styleStats, elapsedMs: performance.now() - matchStartedAt });
    if (resultText) resultText.textContent = extra ? `${base} ${extra}` : base;
    hitstopRequest = Math.max(hitstopRequest, 0.15);
    setCombatStatus(hud, 'Round over');
  };

  const startBlock = () => {
    if (!roundOver && !currentAttack && playerStun <= 0 && stamina.value > 0) {
      if (!blocking) parryWindow = PARRY_WINDOW;
      blocking = true;
      blockButton.classList.add('active');
    }
  };
  const endBlock = () => {
    blocking = false;
    blockButton.classList.remove('active');
  };

  // Cancel system: a light attack that has already landed can be canceled
  // into the next, heavier attack in the chain while it's still recovering
  // (classic arcade "hit-confirm" cancel) — light_punch -> medium_punch ->
  // heavy_kick -> launcher. Canceling only works after the current attack
  // has actually hit; whiffing doesn't let you skip recovery. Special
  // Attack is deliberately NOT part of this chain — it's a standalone
  // finisher started fresh (see specialButton below), not a cancel target.
  const CANCEL_CHAIN: Record<string, string> = {
    light_punch: 'medium_punch', medium_punch: 'heavy_kick', heavy_kick: 'launcher',
  };

  // Stamina cost per attack id (light_punch has none — it's the free
  // starter). Mirrors attack-data.ts's weight classes.
  const ATTACK_STAMINA_COST: Record<string, number> = {
    medium_punch: STAMINA_COST.mediumAttack,
    heavy_kick: STAMINA_COST.heavyAttack,
    launcher: STAMINA_COST.launcher,
  };

  attackButton.addEventListener('click', () => {
    if (playerStun > 0 || roundOver) return;
    if (currentAttack) {
      const nextId = attackHasHit ? CANCEL_CHAIN[currentAttack.id] : undefined;
      if (!nextId) return;
      const cost = ATTACK_STAMINA_COST[nextId];
      if (cost && (isHeavyLocked(stamina) || !trySpendStamina(stamina, cost))) {
        setCombatStatus(hud, 'Too tired for that — keep punching!');
        return;
      }
      currentAttack = ATTACKS[nextId];
      attackElapsed = 0;
      attackHasHit = false;
      refs.playAttack?.();
      setCombatStatus(hud, `Cancel into ${currentAttack.name}!`);
      return;
    }
    currentAttack = ATTACKS.light_punch;
    attackElapsed = 0;
    attackHasHit = false;
    refs.playAttack?.();
    setCombatStatus(hud, 'Attacking!');
  }, { signal });

  // Special Attack: a standalone, high-damage finisher (not part of the
  // cancel chain — see CANCEL_CHAIN's comment above). Only usable when not
  // already mid-attack, same busy/stun/round gating as the starter punch.
  hud.specialButton?.addEventListener('click', () => {
    if (playerStun > 0 || roundOver || currentAttack) return;
    if (isHeavyLocked(stamina) || !trySpendStamina(stamina, STAMINA_COST.specialAttack)) {
      setCombatStatus(hud, 'Too tired for that — keep punching!');
      return;
    }
    currentAttack = ATTACKS.special_attack;
    attackElapsed = 0;
    attackHasHit = false;
    refs.playAttack?.();
    announce('Special Attack!');
    setCombatStatus(hud, 'Special Attack!');
  }, { signal });

  // Dash: a quick burst of movement in whatever direction the fighter is
  // currently facing, reusing the existing knockback-impulse-plus-decay
  // system in movement.ts (applyPlayerKnockback) rather than a second,
  // parallel movement mechanic — the same friction/Chaos-Mode "Slippery
  // Floor" interaction a hit's knockback gets applies to a dash for free.
  // Blocked while mid-attack/blocking/stunned, same as every other action
  // that spends stamina.
  const DASH_IMPULSE = 7.5;
  hud.dashButton?.addEventListener('click', () => {
    if (playerStun > 0 || roundOver || currentAttack || blocking) return;
    if (isHeavyLocked(stamina) || !trySpendStamina(stamina, STAMINA_COST.dash)) {
      setCombatStatus(hud, 'Too tired to dash!');
      return;
    }
    const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
    applyPlayerKnockback(facing.scale(DASH_IMPULSE));
    playDash();
    setCombatStatus(hud, 'Dash!');
  }, { signal });

  blockButton.addEventListener('pointerdown', startBlock, { signal });
  blockButton.addEventListener('pointerup', endBlock, { signal });
  blockButton.addEventListener('pointercancel', endBlock, { signal });
  blockButton.addEventListener('lostpointercapture', endBlock, { signal });

  restartButton?.addEventListener('click', () => {
    playerHealth = 100 + playerStats.healthBonus;
    rivalHealth = 100;
    roundOver = false;
    blocking = false;
    parryWindow = 0;
    parryCounterTimer = 0;
    currentAttack = null;
    attackElapsed = 0;
    attackHasHit = false;
    playerStun = 0;
    rivalStun = 0;
    playerHitFlash = 0;
    hitFlash = 0;
    hitstopRequest = 0;
    rivalState = 'approach';
    rivalStateTimer = 0;
    rivalKnockback.setAll(0);
    styleStats = freshStyleStats();
    comboStreak = 0;
    comboWindowTimer = 0;
    juggleHitCount = 0;
    juggleNoHitTimer = 0;
    setComboCounter(hud, 0, 'none');
    stamina = freshStamina();
    setStaminaBar(hud, stamina.value, STAMINA_MAX);
    resetMovement();
    // NOTE: the supplied source reset these to literal y=0; this project's
    // ground plane is y=GROUND_Y (1.1, see constants.ts), not 0 - using the
    // literal would have sunk both fighters into the floor after a rematch.
    fighter.position.set(0, GROUND_Y, 0);
    fighter.rotation.y = 0;
    rival.position.set(0, GROUND_Y, 3.2);
    rival.rotation.y = Math.PI;
    fighter.scaling.setAll(1);
    rival.scaling.setAll(1);
    fighterMaterial.emissiveColor = Color3.Black();
    rivalMaterial.emissiveColor = Color3.Black();
    endBlock();
    resultOverlay?.classList.add('hidden');
    attackButton.disabled = false;
    jumpButton.disabled = false;
    blockButton.disabled = false;
    updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
    setCombatStatus(hud, 'Ready to fight');
  }, { signal });

  function update(dt: number): boolean {
    if (roundOver) return false;

    playerStun = Math.max(0, playerStun - dt);
    rivalStun = Math.max(0, rivalStun - dt);
    playerHitFlash = Math.max(0, playerHitFlash - dt);
    hitFlash = Math.max(0, hitFlash - dt);
    rivalStateTimer = Math.max(0, rivalStateTimer - dt);
    parryCounterTimer = Math.max(0, parryCounterTimer - dt);
    if (onFireGlowTimer > 0) {
      onFireGlowTimer = Math.max(0, onFireGlowTimer - dt);
      if (onFireGlowTimer === 0) document.getElementById('game-screen')?.classList.remove('on-fire-glow');
    }

    // Failed parry: the Perfect Parry window closes with nothing to punish
    // (held block too early, no rival attack arrived) — costs stamina.
    if (parryWindow > 0) {
      parryWindow = Math.max(0, parryWindow - dt);
      if (parryWindow === 0 && blocking) trySpendStamina(stamina, STAMINA_COST.failedParryCost);
    }

    // Stamina: continuous blocking drains it; it only regenerates after a
    // short delay with no spend. Hitting empty auto-breaks an active block.
    updateStamina(stamina, dt, blocking ? STAMINA_COST.blockPerSecond * dt : 0);
    setStaminaBar(hud, stamina.value, STAMINA_MAX);
    if (blocking && stamina.value <= 0) endBlock();

    if (currentAttack) {
      attackElapsed += dt;
      if (attackElapsed >= attackDuration(currentAttack)) {
        currentAttack = null;
        attackElapsed = 0;
        attackHasHit = false;
        setCombatStatus(hud, 'Ready to fight');
      }
    }

    // Combo window: breaks the combo (with dramatic feedback) if no hit
    // lands within COMBO_WINDOW of the last one — covers all three spec
    // cases (opponent blocks, no hit within 0.9s, opponent leaves hitstun)
    // without needing to special-case each one separately.
    if (comboStreak > 0) {
      comboWindowTimer -= dt;
      if (comboWindowTimer <= 0) breakCombo();
    }

    const canMove = playerStun <= 0 && !currentAttack && !blocking;
    movementUpdate(dt, canMove);

    if (rivalKnockback.lengthSquared() > 0.0025) {
      rival.position.addInPlace(rivalKnockback.scale(dt));
      // Vertical decay is sped up by juggleGravityMultiplier while a juggle
      // is active, so a long juggle string pulls the rival back to earth
      // faster instead of hanging in the air indefinitely.
      const gravityMul = juggleHitCount > 0 ? juggleGravityMultiplier(juggleHitCount) : 1;
      rivalKnockback.x = rivalKnockback.x * Math.max(0, 1 - 7 * dt);
      rivalKnockback.z = rivalKnockback.z * Math.max(0, 1 - 7 * dt);
      rivalKnockback.y = rivalKnockback.y * Math.max(0, 1 - 7 * gravityMul * dt);
    } else {
      rivalKnockback.setAll(0);
    }

    // Juggle end conditions: opponent lands, or too long since the last
    // juggle hit -> forced landing recovery (can't block/attack briefly).
    if (juggleHitCount > 0) {
      juggleNoHitTimer -= dt;
      if (juggleNoHitTimer <= 0 || rival.position.y <= GROUND_Y + 0.05) {
        rivalStun = Math.max(rivalStun, JUGGLE_LANDING_RECOVERY);
        juggleHitCount = 0;
      }
    }

    // Player attack
    if (currentAttack && isAttackActive(attackElapsed, currentAttack) && !attackHasHit) {
      const facing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
      if (
        rivalHealth > 0 &&
        boxesOverlap(fighter.position, fighter.rotation.y, currentAttack.hitbox, rival.position, rivalPhysics.hurtbox)
      ) {
        const isCombo = rivalStun > 0;
        const previousCombo = comboStreak;
        comboStreak = isCombo ? comboStreak + 1 : 1;
        comboWindowTimer = COMBO_WINDOW;
        const tier = comboTier(comboStreak);
        // Arcade-style damage scaling: each hit in a combo string does less
        // than the last (floored), with an "ON FIRE" (15+ hit) bonus on top.
        const scaledBase = scaledComboDamage(currentAttack.damage * playerStats.damageMultiplier, comboStreak);
        // Perfect-Parry counter window: the first hit after a Perfect Parry
        // deals bonus damage, then the window is consumed.
        const counterMult = parryCounterTimer > 0 ? PARRY_COUNTER_DAMAGE_MULT : 1;
        if (parryCounterTimer > 0) parryCounterTimer = 0;
        const dmg = Math.round(scaledBase * comboTierDamageMultiplier(tier) * counterMult);
        rivalHealth = Math.max(0, rivalHealth - dmg);

        styleStats.hits++;
        styleStats.attacksUsed.add(currentAttack.id);
        styleStats.maxComboHits = Math.max(styleStats.maxComboHits, comboStreak);
        styleStats.finisherDamage = dmg;
        setComboCounter(hud, comboStreak, tier);
        playComboHit(comboStreak);
        const thresholdLine = comboThresholdLine(previousCombo, comboStreak);
        if (thresholdLine) announce(thresholdLine);
        if (tier === 'on_fire') {
          if (onFireGlowTimer <= 0) { playOnFireStart(); document.getElementById('game-screen')?.classList.add('on-fire-glow'); }
          onFireGlowTimer = ON_FIRE_GLOW_DURATION;
        }

        const rawIsAirborne = rival.position.y > GROUND_Y + 0.3;
        // Only canJuggle attacks continue a juggle; past MAX_JUGGLE_HITS the
        // hit still lands (and still damages) but no longer extends the
        // launch — the rival is treated as grounded for knockback purposes.
        const isAirborne = rawIsAirborne && currentAttack.canJuggle && juggleHitCount < MAX_JUGGLE_HITS;
        if (rawIsAirborne && currentAttack.canJuggle) {
          juggleHitCount++;
          juggleNoHitTimer = JUGGLE_NO_HIT_TIMEOUT;
        } else if (!rawIsAirborne && currentAttack.canJuggle) {
          juggleHitCount = 1; // starting a fresh juggle from the ground
          juggleNoHitTimer = JUGGLE_NO_HIT_TIMEOUT;
        }
        const kb = computeKnockback(currentAttack, rivalPhysics.weight, isAirborne);
        const chaosKb = getChaosState().knockbackMul; // Explosive Hits chaos modifier
        const dir = facing.clone().normalize();
        rivalKnockback.addInPlace(new Vector3(dir.x * kb.x * chaosKb, kb.y * chaosKb, dir.z * kb.x * chaosKb));

        rivalStun = currentAttack.hitstun * (isCombo ? 1.25 : 1);
        hitFlash = 0.16;
        attackHasHit = true;
        // Escalating hitstop/shake with combo length (5+/10+/15+ tiers).
        const juice = comboTierJuiceMultiplier(tier);
        hitstopRequest = Math.max(hitstopRequest, baseHitstop(attackWeightClass(currentAttack)) * juice);

        // VFX + Sound
        vfx?.playHitSparks(rival.position, dmg >= 15 ? 1.5 : 1);
        vfx?.shakeCamera((dmg >= 15 ? 0.6 : 0.32) * juice);
        vfx?.spawnDamageNumber(rival.position, dmg, isCombo);
        playSafe(dmg >= 15 ? sounds?.heavyHit : sounds?.hit);

        setCombatStatus(hud, isCombo ? `Combo x${comboStreak}! ${dmg} dmg` : `Hit! ${dmg} dmg`);
        if (rivalHealth === 0) finishRound(true);
      }
    }

    fighterMaterial.emissiveColor = playerHitFlash > 0 ? new Color3(0.9, 0.8, 0.8) : Color3.Black();
    rivalMaterial.emissiveColor = hitFlash > 0 ? new Color3(0.9, 0.8, 0.8) : Color3.Black();

    // Rival AI
    const toPlayer = fighter.position.subtract(rival.position);
    const distanceToPlayer = toPlayer.length();

    if (rivalHealth > 0 && rivalStun <= 0) {
      if (rivalState === 'approach') {
        if (distanceToPlayer > 2.25) {
          const direction = toPlayer.normalize();
          rival.position.addInPlace(direction.scale(2.6 * dt));
          rival.rotation.y = Math.atan2(direction.x, direction.z);
        } else {
          rivalState = 'telegraph';
          rivalStateTimer = 0.58;
          setCombatStatus(hud, 'Rival winding up — block!');
        }
      } else if (rivalState === 'telegraph' && rivalStateTimer <= 0) {
        rivalState = 'attack';
        rivalStateTimer = 0.18;
        if (boxesOverlap(rival.position, rival.rotation.y, ATTACKS.light_punch.hitbox, fighter.position, playerPhysics.hurtbox)) {
          const towardRival = rival.position.subtract(fighter.position);
          const playerFacing = new Vector3(Math.sin(fighter.rotation.y), 0, Math.cos(fighter.rotation.y));
          const guardFacing = towardRival.lengthSquared() > 0 && Vector3.Dot(playerFacing, towardRival.normalize()) > 0.15;

          if (blocking && guardFacing && parryWindow > 0) {
            setCombatStatus(hud, 'Perfect!');
            announce('Perfect!');
            styleStats.perfectParries++;
            rivalStun = 0.65;
            rivalKnockback.addInPlace(toPlayer.normalize().scale(4));
            hitstopRequest = Math.max(hitstopRequest, 0.13);
            refundStamina(stamina, STAMINA_COST.perfectParryRefund);
            parryCounterTimer = PARRY_COUNTER_WINDOW;
            parryWindow = 0; // resolved — don't also charge a "failed parry" cost this frame
            vfx?.playParryBurst(fighter.position);
            vfx?.shakeCamera(0.75, 0.28);
            playSafe(sounds?.parry);
            playPerfectParrySting();
          } else if (blocking && guardFacing) {
            setCombatStatus(hud, 'Blocked!');
            rivalStun = 0.35;
            parryWindow = 0;
            vfx?.playBlockFlash(fighter.position);
            playSafe(sounds?.block);
          } else {
            const isCombo = playerStun > 0;
            const dmg = Math.round(10 * playerStats.incomingDamageMultiplier);
            playerHealth = Math.max(0, playerHealth - dmg);
            // Getting hit breaks the player's own combo on the rival, too.
            if (comboStreak > 0) breakCombo();
            playerStun = isCombo ? 0.5 : 0.35;
            playerHitFlash = 0.2;
            refs.playHit?.();
            applyPlayerKnockback(toPlayer.normalize().scale((isCombo ? 5 : 3) * getChaosState().knockbackMul));
            hitstopRequest = Math.max(hitstopRequest, 0.08);
            vfx?.playHitSparks(fighter.position, 1.1);
            vfx?.shakeCamera(0.45);
            playSafe(sounds?.hit);
            setCombatStatus(hud, blocking ? 'Blocked the wrong direction' : `Took ${dmg} dmg`);
            if (playerHealth === 0) finishRound(false);
          }
          updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
        }
      } else if (rivalState === 'attack' && rivalStateTimer <= 0) {
        rivalState = 'recover';
        rivalStateTimer = 0.42;
      } else if (rivalState === 'recover' && rivalStateTimer <= 0) {
        rivalState = 'approach';
      }
    }

    updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
    return true;
  }

  function applyExternalHitOnRival(impulse: Vector3, stunBonus: number, damage: number) {
    if (roundOver || rivalHealth <= 0) return;
    rivalHealth = Math.max(0, rivalHealth - damage);
    styleStats.hits++;
    styleStats.finisherDamage = damage;
    comboStreak = 1;
    comboWindowTimer = COMBO_WINDOW;
    rivalStun = Math.max(rivalStun, stunBonus);
    rivalKnockback.addInPlace(impulse);
    hitFlash = 0.2;
    hitstopRequest = Math.max(hitstopRequest, 0.1);
    vfx?.playHitSparks(rival.position, 1.3);
    vfx?.shakeCamera(0.5);
    playSafe(sounds?.hit);
    setCombatStatus(hud, 'Hit by a flying prop!');
    updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
    if (rivalHealth === 0) finishRound(true);
  }

  /** Damages the player fighter from an external source (currently: Moon-arena meteors — see arena/meteors.ts). Mirrors applyExternalHitOnRival. */
  function applyExternalHitOnPlayer(impulse: Vector3, damage: number) {
    if (roundOver || playerHealth <= 0) return;
    playerHealth = Math.max(0, playerHealth - damage);
    if (comboStreak > 0) breakCombo();
    playerStun = Math.max(playerStun, 0.3);
    applyPlayerKnockback(impulse);
    playerHitFlash = 0.2;
    hitstopRequest = Math.max(hitstopRequest, 0.1);
    vfx?.playHitSparks(fighter.position, 1.2);
    vfx?.shakeCamera(0.5);
    playSafe(sounds?.hit);
    setCombatStatus(hud, 'Hit by a meteor!');
    updateHealth(hud, playerHealth, rivalHealth, 100 + playerStats.healthBonus);
    if (playerHealth === 0) finishRound(false);
  }

  function takeHitstop(): number {
    const value = hitstopRequest;
    hitstopRequest = 0;
    return value;
  }

  return { update, applyExternalHitOnRival, applyExternalHitOnPlayer, takeHitstop };
}
