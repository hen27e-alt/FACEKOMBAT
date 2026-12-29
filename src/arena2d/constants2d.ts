// Tunable constants for the 2D Classic 2v2 side-view mode. Kept separate
// from arena/constants.ts since the two modes balance independently, even
// though several numbers intentionally mirror the 3D mode's feel.
export const STAGE_HALF_WIDTH = 7;
export const GROUND_Y_2D = 1.1;
export const MOVE_SPEED_2D = 5.5;
export const JUMP_SPEED_2D = 7.2;
export const GRAVITY_2D = 18;

export const HITBOX_OFFSET_2D = 1.0;
export const HITBOX_RADIUS_2D = 0.65;
export const HURTBOX_RADIUS_2D = 0.6;
export const ATTACK_DAMAGE_2D = 16;
export const ATTACK_COOLDOWN_2D = 0.5;
export const STUN_ON_HIT_2D = 0.3;
export const STUN_ON_BLOCKED_HIT_2D = 0.42;
export const KNOCKBACK_2D = 5;
export const KNOCKBACK_DECAY_2D = 7;

export const TAG_COOLDOWN_2D = 3;
export const BENCH_OFFSET_2D = 1.6; // how far behind the active fighter the benched teammate stands
export const AI_COMEBACK_TAG_HEALTH = 30; // rival AI tags its bench fighter in once its active one drops below this
