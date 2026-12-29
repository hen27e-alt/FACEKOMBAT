// Tunable gameplay constants for the 3D training arena.
export const ARENA_LIMIT = 10;
export const PLAYER_SPEED = 5.5;
export const JUMP_SPEED = 7.2;
export const GRAVITY = 18;
export const ATTACK_DAMAGE = 18;
export const ATTACK_COOLDOWN = 0.55;
export const GROUND_Y = 1.1;

// --- Hit/hurt boxes -------------------------------------------------------
// The hitbox is a sphere projected in front of the attacker (along their
// facing direction); the hurtbox is a sphere around the defender's center.
// A hit lands when the two spheres overlap — this replaces the old
// "distance + facing dot product" approximation with a real (if simple)
// box-vs-box overlap test, and naturally handles "must be in front".
export const HITBOX_FORWARD_OFFSET = 1.0;
export const HITBOX_RADIUS = 0.65;
export const HURTBOX_RADIUS = 0.6;

// --- Hitstun / combo scaling ----------------------------------------------
// A hit that lands while the target is *already* stunned (mid-combo/juggle)
// gets a stun+knockback bonus, so stringing hits together feels rewarding.
export const STUN_RIVAL = 0.3;
export const STUN_PLAYER = 0.2;
export const COMBO_STUN_MULTIPLIER = 1.6;

// --- Knockback --------------------------------------------------------
// Knockback is an impulse (units/second) that decays exponentially over a
// few frames, instead of one instant position jump.
export const KNOCKBACK_LIGHT = 4.5;
export const KNOCKBACK_COMBO = 7;
export const KNOCKBACK_DECAY = 7;

// --- Blocking / perfect parry ----------------------------------------------
// Pressing block opens a short (150ms) perfect-parry window: a rival attack
// that connects inside that window is punished hard (big stun + knockback
// on the rival) instead of merely being no-sold like an ordinary block.
export const PARRY_WINDOW = 0.15;
export const BLOCK_STUN = 0.42;
export const PERFECT_PARRY_STUN = 0.75;

// --- Hospital arena props/NPCs (step 5 — exaggerated environmental mayhem) -
// Throwable beds: pick up near one, throw it at the rival or at a patient
// NPC. On impact it "breaks" (becomes inert wreckage) and knocks whatever
// it hit — which can in turn knock a second NPC into a chain/domino hit.
export const PROP_PICKUP_RADIUS = 2.2;
export const PROP_CARRY_RADIUS = 0.75;
export const PROP_RADIUS = 0.75;
export const PROP_THROW_SPEED = 11;
export const PROP_THROW_UP_SPEED = 2.5;
export const NPC_RADIUS = 0.6;
export const NPC_CHAIN_RADIUS = 1.1;
export const NPC_KNOCKBACK_DECAY = 6;
export const NPC_CHAIN_TRANSFER = 0.6;
export const PROP_HIT_RIVAL_DAMAGE = 14;
export const PROP_HIT_RIVAL_STUN = 0.5;
export const PROP_HIT_KNOCKBACK = 8.5;
