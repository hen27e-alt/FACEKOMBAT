import { Color3 } from '@babylonjs/core';

/**
 * Visual theme for one arena. Until the project has a real environment-art
 * pipeline, "distinct arena" means a distinct color/lighting palette over
 * the same blockout geometry (floor, ring, prop boxes, NPC capsules) rather
 * than unique models — but the palettes are chosen so each arena reads as
 * genuinely different at a glance, not just a reskinned hospital.
 */
export interface ArenaTheme {
  id: string;
  nameHe: string;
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
}

export const ARENA_THEMES: Record<string, ArenaTheme> = {
  AR15: {
    id: 'AR15',
    nameHe: 'חדר המיון',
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
  },
  AR12: {
    id: 'AR12',
    nameHe: 'קזינו לאס וגאס',
    emoji: '🎰',
    sky: new Color3(0.08, 0.02, 0.05),
    floor: new Color3(0.18, 0.04, 0.08),
    ring: new Color3(0.95, 0.74, 0.18),
    blockout: new Color3(0.3, 0.06, 0.1),
    propPrimary: new Color3(0.85, 0.65, 0.15),
    propAccent: new Color3(0.9, 0.1, 0.15),
    npc: new Color3(0.2, 0.18, 0.22),
    floorRoughness: 0.75,
    floorMetallic: 0.0,
    fogColor: new Color3(0.1, 0.03, 0.06),
    fogDensity: 0.018,
  },
  AR06: {
    id: 'AR06',
    nameHe: 'האי הטרופי',
    emoji: '🏝️',
    sky: new Color3(0.35, 0.65, 0.85),
    floor: new Color3(0.85, 0.78, 0.55),
    ring: new Color3(0.15, 0.55, 0.45),
    blockout: new Color3(0.42, 0.6, 0.35),
    propPrimary: new Color3(0.95, 0.85, 0.5),
    propAccent: new Color3(0.2, 0.55, 0.3),
    npc: new Color3(0.9, 0.6, 0.45),
    floorRoughness: 0.95,
    floorMetallic: 0.0,
    fogColor: new Color3(0.55, 0.75, 0.88),
    fogDensity: 0.008,
  },
};

export const DEFAULT_ARENA_ID = 'AR15';

/** The pilot arenas selectable in the menu, in a fixed display order. */
export const SELECTABLE_ARENAS: ArenaTheme[] = [ARENA_THEMES.AR15, ARENA_THEMES.AR12, ARENA_THEMES.AR06];

export function getArenaTheme(arenaId: string): ArenaTheme {
  return ARENA_THEMES[arenaId] ?? ARENA_THEMES[DEFAULT_ARENA_ID];
}
