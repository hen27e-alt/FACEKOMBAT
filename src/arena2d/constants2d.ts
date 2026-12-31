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
// Basic "heavy hit" / X-Ray system (31.12, per the design brief): 2D only
// has one attack button so far (no light/heavy move set yet), so a heavy
// hit is approximated as a random crit chance on a landed attack rather
// than a distinct move type — gives the arcade-critical-hit feel the brief
// asks for without inventing a move-weight system that doesn't exist yet.
export const CRIT_CHANCE_2D = 0.25;
export const CRIT_DAMAGE_MULTIPLIER_2D = 1.6;
export const STUN_ON_HIT_2D = 0.3;
export const STUN_ON_BLOCKED_HIT_2D = 0.42;
// Bumped 31.12 (per the user's own design brief — "strong, exaggerated
// arcade-style knockback") from 5/7 to hit noticeably harder and carry
// further before the decay reels it back in.
export const KNOCKBACK_2D = 8;
export const KNOCKBACK_DECAY_2D = 5.5;

export const TAG_COOLDOWN_2D = 3;
export const BENCH_OFFSET_2D = 1.6; // how far behind the active fighter the benched teammate stands
export const AI_COMEBACK_TAG_HEALTH = 30; // rival AI tags its bench fighter in once its active one drops below this

// Assist move: the bench partner leaps in for one extra hit. It is a real,
// blockable-ish attack, not a guaranteed combo extender — it has its own
// range, a windup (telegraph) the rival can be lucky/unlucky against, and a
// long cooldown so it's a deliberate resource, not a spammable button.
export const ASSIST_COOLDOWN_2D = 7;
export const ASSIST_WINDUP_2D = 0.4;
export const ASSIST_DAMAGE_2D = 22;
export const ASSIST_RANGE_BONUS_2D = 1.4;
// Chance the rival "reads" the assist and avoids/blocks it for zero damage.
// A full reactive-block state machine for the rival is a further upgrade;
// this probability is the current, honest approximation of "sometimes it
// gets blocked".
export const ASSIST_BLOCK_CHANCE = 0.35;
