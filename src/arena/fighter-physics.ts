// Resolves a real roster fighter (content/fighters.json's FK01-FK15, or the
// player's own CUSTOM face-captured fighter) to one of the three physics
// archetypes already defined in fighters-extended.json (brawler / speedster
// / tank). That file's weight/moveSpeed/jumpSpeed values previously only
// backed combat-verify-demo.ts's content-validation checks - this module is
// what actually connects them to real gameplay (see world.ts).
//
// content/fighters.json's own `archetype` field (Human/Animal/Comedy/
// Wrestling-inspired/Sci-fi/Creature) is a flavor/category label, not a
// physics archetype, so it can't be used directly - this mapping is a
// judgment call based on each fighter's name/concept, not derived from
// existing data. Roughly 3 brawler / 6 speedster / 6 tank, matching how
// each character reads (ninjas and sharks are fast; gorillas and rigs are
// heavy; "Brawler"-named/wrestling all-rounders sit in the middle).
import { DEFAULT_HURTBOX } from './attack-data';
import type { FighterPhysics } from './combat-physics';
import { DEFAULT_PHYSICS } from './combat-physics';
import fightersExtended from './fighters-extended.json';

export type PhysicsArchetype = 'brawler' | 'speedster' | 'tank';

export const FIGHTER_PHYSICS_ARCHETYPE: Record<string, PhysicsArchetype> = {
  FK01: 'brawler', // The Brawler
  FK02: 'tank', // Iron Chef - "iron", heavy-handed
  FK03: 'speedster', // Dr. Crash - reckless and quick
  FK04: 'speedster', // Neon Ninja
  FK05: 'brawler', // The Ref - all-rounder
  FK06: 'tank', // Gorilla King
  FK07: 'speedster', // Sharkbait
  FK08: 'speedster', // Kangaroo Jack - built to bound around fast
  FK09: 'tank', // Granny Smash - slow but hits like a truck
  FK10: 'speedster', // Delivery Dan - built for speed
  FK11: 'brawler', // Masked Meteor
  FK12: 'tank', // Big Rig Bruno - literally a rig
  FK13: 'speedster', // Lucha Loco - acrobatic luchador
  FK14: 'tank', // Robo-Brawler - heavy chassis
  FK15: 'tank', // Muck Monster - slow, heavy creature
  // FK46-FK51 (31.12): new named reskin characters each inherit their base
  // pilot's physics archetype directly (see fighters.ts's RESKIN_BASE_MODEL) -
  // they share that base's model/animations, so sharing its gameplay feel
  // too keeps movement/attack timing consistent with how the character looks.
  FK46: 'speedster', // Tiger Warrior <- Lucha Loco
  FK47: 'tank', // Golden Lion <- Gorilla King
  FK48: 'tank', // Dragon Knight <- Robo-Brawler
  FK49: 'tank', // Drunken Monster <- Big Rig Bruno
  FK50: 'tank', // Green Troll <- Muck Monster
  FK51: 'speedster', // Black Panther Assassin <- Neon Ninja
};

interface ArchetypeFixture {
  id: string;
  weight: number;
  moveSpeed: number;
  jumpSpeed: number;
}

const ARCHETYPES = fightersExtended as ArchetypeFixture[];

/** Resolves any fighter id (including the unmapped CUSTOM face-captured
 * fighter, which falls back to 'brawler' - a balanced middle-ground rather
 * than favoring speed or weight) to its FighterPhysics. Hurtbox size is
 * shared across archetypes (fighters-extended.json doesn't define one) -
 * only weight/moveSpeed/jumpSpeed vary. */
export function physicsForFighter(fighterId: string): FighterPhysics {
  const archetypeId = FIGHTER_PHYSICS_ARCHETYPE[fighterId] ?? 'brawler';
  const fixture = ARCHETYPES.find((a) => a.id === archetypeId);
  if (!fixture) return DEFAULT_PHYSICS;
  return {
    weight: fixture.weight,
    moveSpeed: fixture.moveSpeed,
    jumpSpeed: fixture.jumpSpeed,
    hurtbox: DEFAULT_HURTBOX,
  };
}
