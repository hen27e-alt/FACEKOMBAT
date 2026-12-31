import { Color3 } from '@babylonjs/core';
import type { HudElements } from '../arena/hud';
import { setCombatStatus, updateHealth } from '../arena/hud';
import type { Fighter2D } from './scene2d';
import {
  AI_COMEBACK_TAG_HEALTH, ASSIST_BLOCK_CHANCE, ASSIST_COOLDOWN_2D, ASSIST_DAMAGE_2D,
  ASSIST_RANGE_BONUS_2D, ASSIST_WINDUP_2D, ATTACK_COOLDOWN_2D, ATTACK_DAMAGE_2D, BENCH_OFFSET_2D,
  GRAVITY_2D, GROUND_Y_2D, HITBOX_OFFSET_2D, HITBOX_RADIUS_2D, HURTBOX_RADIUS_2D,
  JUMP_SPEED_2D, KNOCKBACK_2D, KNOCKBACK_DECAY_2D,
  STAGE_HALF_WIDTH, STUN_ON_BLOCKED_HIT_2D, STUN_ON_HIT_2D, TAG_COOLDOWN_2D,
} from './constants2d';

export interface Team2D {
  active: Fighter2D;
  bench: Fighter2D;
  tagCooldown: number;
  assistCooldown: number;
  // Max health for this team's fighters this round (player's can be raised
  // by purchased "vitality" upgrades; the rival always plays at 100).
  baseHealth: number;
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

type RivalState = 'approach' | 'telegraph' | 'attack' | 'recover';

function hitLands(attacker: Fighter2D, defender: Fighter2D): boolean {
  const hitboxX = attacker.mesh.position.x + attacker.facing * HITBOX_OFFSET_2D;
  return Math.abs(hitboxX - defender.mesh.position.x) <= HITBOX_RADIUS_2D + HURTBOX_RADIUS_2D;
}

function applyKnockbackAndStun(target: Fighter2D, fromX: number, stun: number) {
  const dir = target.mesh.position.x >= fromX ? 1 : -1;
  target.knockback = dir * KNOCKBACK_2D;
  target.stun = stun;
}

/**
 * Drives one round of 2D Classic 2v2: the player controls their team's
 * active fighter (attack/block/jump + tag), the rival team is fully
 * AI-controlled (active fighter fights with the same approach/telegraph/
 * attack/recover state machine as the 3D training rival; its bench fighter
 * is swapped in automatically once the active one is badly hurt — a simple
 * "comeback" tag).
 */
export function createCombat2D(
  playerTeam: Team2D,
  rivalTeam: Team2D,
  hud: HudElements,
  signal: AbortSignal,
  playerStats: PlayerStatMultipliers = DEFAULT_PLAYER_STATS,
  // Called once when a round ends; may return a short status suffix (e.g. a
  // currency-earned line) to append to the result text.
  onRoundEnd?: (won: boolean) => string | void,
) {
  let roundOver = false;
  let blocking = false;
  let rivalState: RivalState = 'approach';
  let rivalStateTimer = 0;
  let playerAssist: { timer: number } | null = null;

  const refreshHud = () => {
    updateHealth(
      hud,
      Math.max(0, playerTeam.active.health),
      Math.max(0, rivalTeam.active.health),
      playerTeam.baseHealth,
      rivalTeam.baseHealth,
    );
    const benchRowAlly = document.getElementById('ally-bench-health');
    const benchRowRival = document.getElementById('rival-bench-health');
    if (benchRowAlly) benchRowAlly.textContent = String(Math.max(0, Math.round(playerTeam.bench.health)));
    if (benchRowRival) benchRowRival.textContent = String(Math.max(0, Math.round(rivalTeam.bench.health)));
  };

  const finish = (playerWon: boolean) => {
    if (roundOver) return;
    roundOver = true;
    blocking = false;
    hud.blockButton.classList.remove('active');
    hud.attackButton.disabled = true;
    hud.jumpButton.disabled = true;
    hud.blockButton.disabled = true;
    if (hud.assistButton) hud.assistButton.disabled = true;
    hud.resultOverlay?.classList.remove('hidden');
    if (hud.resultTitle) hud.resultTitle.textContent = playerWon ? 'Victory!' : 'Defeat!';
    const base = playerWon
      ? 'Your team cleared out both rivals!'
      : 'Both of your fighters went down — the rival team wins.';
    const extra = onRoundEnd?.(playerWon);
    if (hud.resultText) hud.resultText.textContent = extra ? `${base} ${extra}` : base;
    setCombatStatus(hud, 'Round over');
  };

  const swapTag = (team: Team2D) => {
    // NOTE: deliberately does NOT block on `team.active.health <= 0` - every
    // call site below calls swapTag() specifically because the active
    // fighter's health JUST hit 0 (a KO -> auto comeback-tag the bench
    // fighter in). Blocking on that condition used to make this a no-op in
    // exactly that case, which soft-locked the round: the KO'd fighter was
    // never swapped out, the AI/finish() logic downstream never re-checked
    // (it only ever read `team.active`), and the match would hang forever
    // with a "dead" fighter still marked active whenever the bench partner
    // was still alive. See docs/DESIGN_NOTES.md (Phase 11 QA pass).
    if (team.tagCooldown > 0 || team.bench.health <= 0) return;
    const temp = team.active;
    team.active = team.bench;
    team.bench = temp;
    team.tagCooldown = TAG_COOLDOWN_2D;
    team.active.mesh.scaling.setAll(1);
    team.bench.mesh.scaling.setAll(0.82);
    team.active.material.alpha = 1;
    team.bench.material.alpha = 0.5;
  };

  hud.attackButton.addEventListener('click', () => {
    const fighter = playerTeam.active;
    if (fighter.attackCooldown > 0 || fighter.stun > 0 || blocking || roundOver) return;
    fighter.attackCooldown = ATTACK_COOLDOWN_2D;
    fighter.attackAnimation = 0.2;
    fighter.attackHasHit = false;
  }, { signal });

  const startBlock = () => { if (!roundOver) { blocking = true; hud.blockButton.classList.add('active'); } };
  const endBlock = () => { blocking = false; hud.blockButton.classList.remove('active'); };
  hud.blockButton.addEventListener('pointerdown', startBlock, { signal });
  hud.blockButton.addEventListener('pointerup', endBlock, { signal });
  hud.blockButton.addEventListener('pointercancel', endBlock, { signal });
  hud.blockButton.addEventListener('lostpointercapture', endBlock, { signal });

  hud.tagButton?.addEventListener('click', () => swapTag(playerTeam), { signal });

  hud.assistButton?.addEventListener('click', () => {
    if (roundOver || playerAssist || playerTeam.assistCooldown > 0 || playerTeam.bench.health <= 0) return;
    playerTeam.assistCooldown = ASSIST_COOLDOWN_2D;
    playerAssist = { timer: ASSIST_WINDUP_2D };
    setCombatStatus(hud, 'Your team is winding up an assist!');
  }, { signal });

  hud.jumpButton.addEventListener('click', () => {
    const fighter = playerTeam.active;
    if (!fighter.grounded || roundOver) return;
    fighter.grounded = false;
    fighter.verticalVelocity = JUMP_SPEED_2D;
  }, { signal });

  function updateTeamPhysics(dt: number, fighter: Fighter2D, benchMate: Fighter2D, benchOffset: number) {
    fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
    fighter.attackAnimation = Math.max(0, fighter.attackAnimation - dt);
    fighter.stun = Math.max(0, fighter.stun - dt);
    fighter.hitFlash = Math.max(0, fighter.hitFlash - dt);
    if (Math.abs(fighter.knockback) > 0.05) {
      fighter.mesh.position.x += fighter.knockback * dt;
      fighter.mesh.position.x = Math.max(-STAGE_HALF_WIDTH, Math.min(STAGE_HALF_WIDTH, fighter.mesh.position.x));
      fighter.knockback *= Math.max(0, 1 - KNOCKBACK_DECAY_2D * dt);
    } else {
      fighter.knockback = 0;
    }
    fighter.material.emissiveColor = fighter.hitFlash > 0 ? new Color3(0.9, 0.8, 0.8) : Color3.Black();
    if (!fighter.grounded) {
      fighter.verticalVelocity -= GRAVITY_2D * dt;
      fighter.mesh.position.y += fighter.verticalVelocity * dt;
      if (fighter.mesh.position.y <= GROUND_Y_2D) {
        fighter.mesh.position.y = GROUND_Y_2D;
        fighter.verticalVelocity = 0;
        fighter.grounded = true;
      }
    }
    benchMate.mesh.position.x = fighter.mesh.position.x + benchOffset;
  }

  function update(dt: number): boolean {
    if (roundOver) return false;

    playerTeam.tagCooldown = Math.max(0, playerTeam.tagCooldown - dt);
    rivalTeam.tagCooldown = Math.max(0, rivalTeam.tagCooldown - dt);
    playerTeam.assistCooldown = Math.max(0, playerTeam.assistCooldown - dt);
    rivalStateTimer = Math.max(0, rivalStateTimer - dt);
    if (hud.assistButton) {
      hud.assistButton.disabled = !!playerAssist || playerTeam.assistCooldown > 0 || playerTeam.bench.health <= 0;
    }

    const player = playerTeam.active;
    const rival = rivalTeam.active;

    updateTeamPhysics(dt, player, playerTeam.bench, -BENCH_OFFSET_2D * (player.facing || -1));
    updateTeamPhysics(dt, rival, rivalTeam.bench, BENCH_OFFSET_2D * (rival.facing || 1));

    player.facing = rival.mesh.position.x >= player.mesh.position.x ? 1 : -1;
    rival.facing = player.mesh.position.x >= rival.mesh.position.x ? 1 : -1;

    const playerBlocking = blocking && player.stun <= 0 && player.attackAnimation <= 0;

    if (player.attackAnimation > 0 && !player.attackHasHit && rival.health > 0) {
      if (hitLands(player, rival)) {
        const dmg = Math.round(ATTACK_DAMAGE_2D * playerStats.damageMultiplier);
        rival.health = Math.max(0, rival.health - dmg);
        player.attackHasHit = true;
        applyKnockbackAndStun(rival, player.mesh.position.x, STUN_ON_HIT_2D);
        rival.hitFlash = 0.16;
        setCombatStatus(hud, `Hit! ${dmg} dmg`);
        if (rival.health === 0) {
          if (rivalTeam.bench.health <= 0) finish(true);
          else swapTag(rivalTeam);
        }
      }
    }

    // Assist move: resolves at the end of its windup. A real attack with its
    // own range (not a guaranteed hit) and a chance the rival avoids/blocks
    // it outright — see ASSIST_BLOCK_CHANCE.
    if (playerAssist) {
      playerAssist.timer -= dt;
      if (playerAssist.timer <= 0) {
        playerAssist = null;
        const distance = Math.abs(player.mesh.position.x - rival.mesh.position.x);
        const inRange = rival.health > 0
          && distance <= HITBOX_RADIUS_2D + HURTBOX_RADIUS_2D + ASSIST_RANGE_BONUS_2D;
        if (!inRange) {
          setCombatStatus(hud, 'Assist missed — rival was too far');
        } else if (Math.random() < ASSIST_BLOCK_CHANCE) {
          setCombatStatus(hud, 'Rival blocked the assist!');
        } else {
          const dmg = Math.round(ASSIST_DAMAGE_2D * playerStats.damageMultiplier);
          rival.health = Math.max(0, rival.health - dmg);
          applyKnockbackAndStun(rival, player.mesh.position.x, STUN_ON_HIT_2D * 1.3);
          rival.hitFlash = 0.22;
          setCombatStatus(hud, `Assist landed! ${dmg} dmg`);
          if (rival.health === 0) {
            if (rivalTeam.bench.health <= 0) finish(true);
            else swapTag(rivalTeam);
          }
        }
      }
    }

    // Rival AI (active fighter only): approach -> telegraph -> attack -> recover,
    // same state machine shape as the 3D training rival.
    if (rival.health > 0 && rival.stun <= 0 && !roundOver) {
      const distance = Math.abs(player.mesh.position.x - rival.mesh.position.x);
      if (rivalState === 'approach') {
        if (distance > 2.2) {
          rival.mesh.position.x += rival.facing * -2.6 * dt;
        } else {
          rivalState = 'telegraph';
          rivalStateTimer = 0.55;
          setCombatStatus(hud, 'Rival winding up — block!');
        }
      } else if (rivalState === 'telegraph' && rivalStateTimer <= 0) {
        rivalState = 'attack';
        rivalStateTimer = 0.18;
        if (hitLands(rival, player)) {
          if (playerBlocking) {
            setCombatStatus(hud, 'Blocked!');
          } else {
            const dmg = Math.round(10 * playerStats.incomingDamageMultiplier);
            player.health = Math.max(0, player.health - dmg);
            applyKnockbackAndStun(player, rival.mesh.position.x, STUN_ON_BLOCKED_HIT_2D);
            player.hitFlash = 0.2;
            setCombatStatus(hud, `Took ${dmg} dmg`);
            if (player.health === 0) {
              if (playerTeam.bench.health <= 0) finish(false);
              else swapTag(playerTeam);
            }
          }
        }
      } else if (rivalState === 'attack' && rivalStateTimer <= 0) {
        rivalState = 'recover';
        rivalStateTimer = 0.4;
      } else if (rivalState === 'recover' && rivalStateTimer <= 0) {
        rivalState = 'approach';
      }
    }

    // Simple comeback logic: AI tags its bench fighter in once its active one is badly hurt.
    if (rival.health > 0 && rival.health < AI_COMEBACK_TAG_HEALTH && rivalTeam.tagCooldown <= 0
      && rivalTeam.bench.health > rival.health) {
      swapTag(rivalTeam);
    }

    refreshHud();
    return true;
  }

  function resetFighter(fighter: Fighter2D, x: number, maxHealth: number) {
    fighter.health = maxHealth;
    fighter.mesh.position.set(x, GROUND_Y_2D, 0);
    fighter.attackCooldown = 0;
    fighter.attackAnimation = 0;
    fighter.attackHasHit = false;
    fighter.stun = 0;
    fighter.knockback = 0;
    fighter.hitFlash = 0;
    fighter.verticalVelocity = 0;
    fighter.grounded = true;
    fighter.material.emissiveColor = Color3.Black();
  }

  function reset() {
    roundOver = false;
    blocking = false;
    rivalState = 'approach';
    rivalStateTimer = 0;
    playerAssist = null;
    playerTeam.tagCooldown = 0;
    rivalTeam.tagCooldown = 0;
    playerTeam.assistCooldown = 0;
    resetFighter(playerTeam.active, -3, playerTeam.baseHealth);
    resetFighter(playerTeam.bench, -4.6, playerTeam.baseHealth);
    resetFighter(rivalTeam.active, 3, rivalTeam.baseHealth);
    resetFighter(rivalTeam.bench, 4.6, rivalTeam.baseHealth);
    playerTeam.active.mesh.scaling.setAll(1);
    playerTeam.bench.mesh.scaling.setAll(0.82);
    rivalTeam.active.mesh.scaling.setAll(1);
    rivalTeam.bench.mesh.scaling.setAll(0.82);
    hud.blockButton.classList.remove('active');
    hud.resultOverlay?.classList.add('hidden');
    hud.attackButton.disabled = false;
    hud.jumpButton.disabled = false;
    hud.blockButton.disabled = false;
    if (hud.assistButton) hud.assistButton.disabled = false;
    refreshHud();
    setCombatStatus(hud, 'Ready to fight');
  }

  hud.restartButton?.addEventListener('click', reset, { signal });

  return { update };
}
