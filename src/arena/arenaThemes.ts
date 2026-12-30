import { Color3 } from '@babylonjs/core';

export type PropShape = 'box' | 'sphere' | 'cylinder';

/** One themed throwable prop slot for an arena — a shape stand-in (no 3D-asset pipeline yet) labeled with what it represents. */
export interface ArenaPropDef {
  shape: PropShape;
  label: string;
}

/** One themed bystander/beatable NPC slot for an arena. `scale` lets e.g. a polar bear read bigger than a penguin. */
export interface ArenaNpcDef {
  label: string;
  scale?: number;
}

/**
 * Visual theme for one arena. Until the project has a real environment-art
 * pipeline, "distinct arena" means a distinct color/lighting palette over
 * the same blockout geometry (floor, ring, prop boxes, NPC capsules) rather
 * than unique models — but the palettes, prop shapes and NPC rosters are
 * chosen so each arena reads as genuinely different, not just a reskinned
 * hospital.
 */
export interface ArenaTheme {
  id: string;
  name: string;
  emoji: string;
  sky: Color3;
  floor: Color3;
  ring: Color3;
  blockout: Color3;
  propPrimary: Color3;
  propAccent: Color3;
  npc: Color3;
  /** PBR surface response for the floor — how shiny/rough and how metallic it reads. */
  floorRoughness: number;
  floorMetallic: number;
  /** Fog tint + density, so distance fades into the arena's own mood instead of flat clear color. */
  fogColor: Color3;
  fogDensity: number;
  /** Themed throwable props for this arena (see props.ts) — what the player picks up and hurls. */
  propDefs: ArenaPropDef[];
  /** Themed bystander NPCs for this arena — hit-reactive, can be thrown/chained into. */
  npcDefs: ArenaNpcDef[];
}

export const ARENA_THEMES: Record<string, ArenaTheme> = {
  MOON: {
    id: 'MOON',
    name: 'The Moon',
    emoji: '🌕',
    sky: new Color3(0.02, 0.02, 0.04),
    floor: new Color3(0.55, 0.54, 0.52),
    ring: new Color3(0.75, 0.78, 0.85),
    blockout: new Color3(0.4, 0.4, 0.42),
    propPrimary: new Color3(0.6, 0.6, 0.58),
    propAccent: new Color3(0.8, 0.82, 0.86),
    npc: new Color3(0.85, 0.85, 0.88),
    floorRoughness: 0.9,
    floorMetallic: 0.0,
    fogColor: new Color3(0.03, 0.03, 0.05),
    fogDensity: 0.01,
    propDefs: [
      { shape: 'sphere', label: 'Moon rock' },
      { shape: 'cylinder', label: 'Oxygen tank' },
      { shape: 'cylinder', label: 'Buggy wheel' },
      { shape: 'sphere', label: 'Alien egg pod' },
    ],
    npcDefs: [
      { label: 'Astronaut' },
      { label: 'Alien', scale: 0.85 },
    ],
  },
  MARS: {
    id: 'MARS',
    name: 'Mars',
    emoji: '🔴',
    sky: new Color3(0.2, 0.08, 0.05),
    floor: new Color3(0.6, 0.28, 0.14),
    ring: new Color3(0.9, 0.45, 0.1),
    blockout: new Color3(0.5, 0.24, 0.12),
    propPrimary: new Color3(0.7, 0.32, 0.15),
    propAccent: new Color3(0.9, 0.5, 0.2),
    npc: new Color3(0.3, 0.75, 0.4),
    floorRoughness: 0.95,
    floorMetallic: 0.0,
    fogColor: new Color3(0.35, 0.15, 0.08),
    fogDensity: 0.016,
    propDefs: [
      { shape: 'sphere', label: 'Red rock' },
      { shape: 'box', label: 'Rover part' },
      { shape: 'box', label: 'Drone bot' },
    ],
    npcDefs: [
      { label: 'Mars robot' },
      { label: 'Green alien', scale: 0.9 },
    ],
  },
  NORTH_POLE: {
    id: 'NORTH_POLE',
    name: 'North Pole',
    emoji: '❄️',
    sky: new Color3(0.55, 0.68, 0.85),
    floor: new Color3(0.9, 0.93, 0.97),
    ring: new Color3(0.15, 0.55, 0.85),
    blockout: new Color3(0.8, 0.86, 0.95),
    propPrimary: new Color3(0.85, 0.92, 0.98),
    propAccent: new Color3(0.3, 0.6, 0.9),
    npc: new Color3(0.95, 0.96, 0.98),
    floorRoughness: 0.15,
    floorMetallic: 0.05,
    fogColor: new Color3(0.8, 0.88, 0.96),
    fogDensity: 0.015,
    propDefs: [
      { shape: 'box', label: 'Ice block' },
      { shape: 'box', label: 'Sled' },
      { shape: 'sphere', label: 'Snowball' },
    ],
    npcDefs: [
      { label: 'Polar bear', scale: 1.3 },
      { label: 'Penguin', scale: 0.65 },
    ],
  },
  ATLANTIS: {
    id: 'ATLANTIS',
    name: 'Atlantis',
    emoji: '🔱',
    sky: new Color3(0.02, 0.1, 0.18),
    floor: new Color3(0.08, 0.3, 0.35),
    ring: new Color3(0.2, 0.85, 0.75),
    blockout: new Color3(0.1, 0.28, 0.3),
    propPrimary: new Color3(0.15, 0.4, 0.4),
    propAccent: new Color3(0.9, 0.75, 0.2),
    npc: new Color3(0.3, 0.7, 0.65),
    floorRoughness: 0.4,
    floorMetallic: 0.1,
    fogColor: new Color3(0.03, 0.15, 0.2),
    fogDensity: 0.022,
    propDefs: [
      { shape: 'cylinder', label: 'Coral chunk' },
      { shape: 'box', label: 'Treasure chest' },
      { shape: 'sphere', label: 'Giant pearl' },
    ],
    npcDefs: [
      { label: 'Mermaid guard' },
      { label: 'Sunken sailor' },
    ],
  },
  FAST_FOOD: {
    id: 'FAST_FOOD',
    name: 'Fast Food Joint',
    emoji: '🍔',
    sky: new Color3(0.08, 0.05, 0.04),
    floor: new Color3(0.85, 0.82, 0.7),
    ring: new Color3(0.9, 0.15, 0.1),
    blockout: new Color3(0.9, 0.75, 0.2),
    propPrimary: new Color3(0.85, 0.6, 0.2),
    propAccent: new Color3(0.9, 0.85, 0.2),
    npc: new Color3(0.9, 0.9, 0.85),
    floorRoughness: 0.5,
    floorMetallic: 0.02,
    fogColor: new Color3(0.2, 0.15, 0.1),
    fogDensity: 0.014,
    propDefs: [
      { shape: 'box', label: 'Food tray' },
      { shape: 'cylinder', label: 'Drink cup' },
      { shape: 'box', label: 'Fry box' },
    ],
    npcDefs: [
      { label: 'Cashier' },
      { label: 'Cook' },
    ],
  },
  HOSPITAL: {
    id: 'HOSPITAL',
    name: 'Emergency Room',
    emoji: '🏥',
    sky: new Color3(0.05, 0.06, 0.08),
    floor: new Color3(0.82, 0.85, 0.88),
    ring: new Color3(0.9, 0.04, 0.1),
    blockout: new Color3(0.78, 0.8, 0.82),
    propPrimary: new Color3(0.88, 0.9, 0.92),
    propAccent: new Color3(0.4, 0.7, 0.85),
    npc: new Color3(0.65, 0.78, 0.8),
    floorRoughness: 0.25,
    floorMetallic: 0.04,
    fogColor: new Color3(0.78, 0.82, 0.86),
    fogDensity: 0.012,
    propDefs: [
      { shape: 'box', label: 'Gurney' },
      { shape: 'cylinder', label: 'IV stand' },
      { shape: 'box', label: 'Wheelchair' },
    ],
    npcDefs: [
      { label: 'Doctor' },
      { label: 'Nurse' },
      { label: 'Patient' },
    ],
  },
  FURNITURE: {
    id: 'FURNITURE',
    name: 'Furniture Store',
    emoji: '🛋️',
    sky: new Color3(0.1, 0.08, 0.06),
    floor: new Color3(0.78, 0.68, 0.5),
    ring: new Color3(0.2, 0.45, 0.85),
    blockout: new Color3(0.85, 0.78, 0.55),
    propPrimary: new Color3(0.85, 0.7, 0.4),
    propAccent: new Color3(0.9, 0.5, 0.3),
    npc: new Color3(0.6, 0.55, 0.5),
    floorRoughness: 0.6,
    floorMetallic: 0.0,
    fogColor: new Color3(0.2, 0.17, 0.13),
    fogDensity: 0.01,
    propDefs: [
      { shape: 'box', label: 'Flatpack box' },
      { shape: 'sphere', label: 'Giant cushion' },
      { shape: 'cylinder', label: 'Floor lamp' },
    ],
    npcDefs: [
      { label: 'Lost shopper' },
      { label: 'Sales clerk' },
    ],
  },
  GAS_STATION: {
    id: 'GAS_STATION',
    name: 'Gas Station',
    emoji: '⛽',
    sky: new Color3(0.35, 0.3, 0.2),
    floor: new Color3(0.4, 0.4, 0.42),
    ring: new Color3(0.9, 0.7, 0.1),
    blockout: new Color3(0.55, 0.5, 0.3),
    propPrimary: new Color3(0.2, 0.2, 0.22),
    propAccent: new Color3(0.9, 0.2, 0.1),
    npc: new Color3(0.8, 0.75, 0.6),
    floorRoughness: 0.7,
    floorMetallic: 0.08,
    fogColor: new Color3(0.4, 0.33, 0.2),
    fogDensity: 0.013,
    propDefs: [
      { shape: 'cylinder', label: 'Tire' },
      { shape: 'cylinder', label: 'Fuel canister' },
      { shape: 'box', label: 'Crate' },
    ],
    npcDefs: [
      { label: 'Cashier' },
      { label: 'Mechanic' },
    ],
  },
  URBAN_PARK: {
    id: 'URBAN_PARK',
    name: 'Urban Park',
    emoji: '🌳',
    sky: new Color3(0.4, 0.6, 0.85),
    floor: new Color3(0.25, 0.5, 0.25),
    ring: new Color3(0.9, 0.35, 0.15),
    blockout: new Color3(0.3, 0.55, 0.3),
    propPrimary: new Color3(0.45, 0.32, 0.2),
    propAccent: new Color3(0.3, 0.5, 0.3),
    npc: new Color3(0.8, 0.65, 0.5),
    floorRoughness: 0.85,
    floorMetallic: 0.0,
    fogColor: new Color3(0.5, 0.65, 0.8),
    fogDensity: 0.009,
    propDefs: [
      { shape: 'box', label: 'Bench plank' },
      { shape: 'cylinder', label: 'Trash can' },
      { shape: 'cylinder', label: 'Bicycle' },
    ],
    npcDefs: [
      { label: 'Jogger' },
      { label: 'Street vendor' },
    ],
  },
  STADIUM: {
    id: 'STADIUM',
    name: 'Stadium',
    emoji: '🏟️',
    sky: new Color3(0.1, 0.3, 0.15),
    floor: new Color3(0.1, 0.45, 0.18),
    ring: new Color3(0.95, 0.95, 0.95),
    blockout: new Color3(0.15, 0.5, 0.2),
    propPrimary: new Color3(0.9, 0.9, 0.9),
    propAccent: new Color3(0.9, 0.2, 0.15),
    npc: new Color3(0.9, 0.85, 0.3),
    floorRoughness: 0.8,
    floorMetallic: 0.0,
    fogColor: new Color3(0.2, 0.4, 0.25),
    fogDensity: 0.008,
    propDefs: [
      { shape: 'sphere', label: 'Ball' },
      { shape: 'cylinder', label: 'Traffic cone' },
      { shape: 'cylinder', label: 'Water cooler' },
    ],
    npcDefs: [
      { label: 'Ball boy', scale: 0.85 },
      { label: 'Steward' },
    ],
  },
  CINEMA: {
    id: 'CINEMA',
    name: 'Cinema',
    emoji: '🎬',
    sky: new Color3(0.03, 0.02, 0.04),
    floor: new Color3(0.18, 0.05, 0.08),
    ring: new Color3(0.85, 0.65, 0.15),
    blockout: new Color3(0.25, 0.08, 0.1),
    propPrimary: new Color3(0.9, 0.85, 0.6),
    propAccent: new Color3(0.85, 0.15, 0.15),
    npc: new Color3(0.25, 0.2, 0.25),
    floorRoughness: 0.55,
    floorMetallic: 0.0,
    fogColor: new Color3(0.08, 0.03, 0.05),
    fogDensity: 0.016,
    propDefs: [
      { shape: 'cylinder', label: 'Popcorn bucket' },
      { shape: 'cylinder', label: 'Film reel' },
      { shape: 'box', label: 'Seat cushion' },
    ],
    npcDefs: [
      { label: 'Usher' },
      { label: 'Concession worker' },
    ],
  },
  SCHOOL: {
    id: 'SCHOOL',
    name: 'School Hall',
    emoji: '🏫',
    sky: new Color3(0.4, 0.55, 0.75),
    floor: new Color3(0.75, 0.7, 0.55),
    ring: new Color3(0.2, 0.4, 0.85),
    blockout: new Color3(0.8, 0.78, 0.6),
    propPrimary: new Color3(0.6, 0.45, 0.3),
    propAccent: new Color3(0.9, 0.8, 0.2),
    npc: new Color3(0.85, 0.75, 0.6),
    floorRoughness: 0.45,
    floorMetallic: 0.0,
    fogColor: new Color3(0.5, 0.58, 0.7),
    fogDensity: 0.009,
    propDefs: [
      { shape: 'box', label: 'Desk & chair' },
      { shape: 'box', label: 'Backpack' },
      { shape: 'sphere', label: 'Basketball' },
    ],
    npcDefs: [
      { label: 'Teacher' },
      { label: 'Janitor' },
    ],
  },
};

export const DEFAULT_ARENA_ID = 'HOSPITAL';

/** The pilot arenas selectable in the menu, in a fixed display order. */
export const SELECTABLE_ARENAS: ArenaTheme[] = [
  ARENA_THEMES.MOON, ARENA_THEMES.MARS, ARENA_THEMES.NORTH_POLE, ARENA_THEMES.ATLANTIS,
  ARENA_THEMES.FAST_FOOD, ARENA_THEMES.HOSPITAL, ARENA_THEMES.FURNITURE, ARENA_THEMES.GAS_STATION,
  ARENA_THEMES.URBAN_PARK, ARENA_THEMES.STADIUM, ARENA_THEMES.CINEMA, ARENA_THEMES.SCHOOL,
];

export function getArenaTheme(arenaId: string): ArenaTheme {
  return ARENA_THEMES[arenaId] ?? ARENA_THEMES[DEFAULT_ARENA_ID];
}
