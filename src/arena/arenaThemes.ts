import { Color3 } from '@babylonjs/core';

export type PropShape = 'box' | 'sphere' | 'cylinder';

/** One themed throwable prop slot for an arena — a shape stand-in (no 3D-asset pipeline yet) labeled with what it represents. */
export interface ArenaPropDef {
  shape: PropShape;
  label: string;
  labelHe: string;
}

/** One themed bystander/beatable NPC slot for an arena. `scale` lets e.g. a polar bear read bigger than a penguin. */
export interface ArenaNpcDef {
  label: string;
  labelHe: string;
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
  /** Themed throwable props for this arena (see props.ts) — what the player picks up and hurls. */
  propDefs: ArenaPropDef[];
  /** Themed bystander NPCs for this arena — hit-reactive, can be thrown/chained into. */
  npcDefs: ArenaNpcDef[];
}

export const ARENA_THEMES: Record<string, ArenaTheme> = {
  MOON: {
    id: 'MOON',
    nameHe: 'הירח',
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
      { shape: 'sphere', label: 'Moon rock', labelHe: 'סלע ירחי' },
      { shape: 'cylinder', label: 'Oxygen tank', labelHe: 'מיכל חמצן' },
      { shape: 'cylinder', label: 'Buggy wheel', labelHe: 'גלגל רכב ירחי' },
      { shape: 'sphere', label: 'Alien egg pod', labelHe: 'תרמיל חייזר' },
    ],
    npcDefs: [
      { label: 'Astronaut', labelHe: 'אסטרונאוט' },
      { label: 'Alien', labelHe: 'חייזר', scale: 0.85 },
    ],
  },
  MARS: {
    id: 'MARS',
    nameHe: 'מאדים',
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
      { shape: 'sphere', label: 'Red rock', labelHe: 'סלע אדום' },
      { shape: 'box', label: 'Rover part', labelHe: 'חלק מרכב מאדים' },
      { shape: 'box', label: 'Drone bot', labelHe: 'רובוט רחפן' },
    ],
    npcDefs: [
      { label: 'Mars robot', labelHe: 'רובוט מאדים' },
      { label: 'Green alien', labelHe: 'חייזר ירוק', scale: 0.9 },
    ],
  },
  NORTH_POLE: {
    id: 'NORTH_POLE',
    nameHe: 'הקוטב הצפוני',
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
      { shape: 'box', label: 'Ice block', labelHe: 'קוביית קרח' },
      { shape: 'box', label: 'Sled', labelHe: 'מזחלת' },
      { shape: 'sphere', label: 'Snowball', labelHe: 'כדור שלג' },
    ],
    npcDefs: [
      { label: 'Polar bear', labelHe: 'דוב קוטב', scale: 1.3 },
      { label: 'Penguin', labelHe: 'פינגווין', scale: 0.65 },
    ],
  },
  ATLANTIS: {
    id: 'ATLANTIS',
    nameHe: 'אטלנטיס',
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
      { shape: 'cylinder', label: 'Coral chunk', labelHe: 'שבר אלמוג' },
      { shape: 'box', label: 'Treasure chest', labelHe: 'תיבת אוצר' },
      { shape: 'sphere', label: 'Giant pearl', labelHe: 'פנינה ענקית' },
    ],
    npcDefs: [
      { label: 'Mermaid guard', labelHe: 'שומרת בת-ים' },
      { label: 'Sunken sailor', labelHe: 'מלח טבוע' },
    ],
  },
  FAST_FOOD: {
    id: 'FAST_FOOD',
    nameHe: 'מזון מהיר',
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
      { shape: 'box', label: 'Food tray', labelHe: 'מגש אוכל' },
      { shape: 'cylinder', label: 'Drink cup', labelHe: 'כוס שתייה' },
      { shape: 'box', label: 'Fry box', labelHe: 'קופסת צ׳יפס' },
    ],
    npcDefs: [
      { label: 'Cashier', labelHe: 'קופאי' },
      { label: 'Cook', labelHe: 'טבח' },
    ],
  },
  HOSPITAL: {
    id: 'HOSPITAL',
    nameHe: 'בית חולים',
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
      { shape: 'box', label: 'Gurney', labelHe: 'אלונקה גלגלים' },
      { shape: 'cylinder', label: 'IV stand', labelHe: 'עמוד עירוי' },
      { shape: 'box', label: 'Wheelchair', labelHe: 'כיסא גלגלים' },
    ],
    npcDefs: [
      { label: 'Doctor', labelHe: 'רופא' },
      { label: 'Nurse', labelHe: 'אחות' },
      { label: 'Patient', labelHe: 'חולה' },
    ],
  },
  FURNITURE: {
    id: 'FURNITURE',
    nameHe: 'חנות רהיטים',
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
      { shape: 'box', label: 'Flatpack box', labelHe: 'קופסת רהיט שטוח' },
      { shape: 'sphere', label: 'Giant cushion', labelHe: 'כרית ענקית' },
      { shape: 'cylinder', label: 'Floor lamp', labelHe: 'מנורת רצפה' },
    ],
    npcDefs: [
      { label: 'Lost shopper', labelHe: 'קונה אבוד' },
      { label: 'Sales clerk', labelHe: 'מוכר' },
    ],
  },
  GAS_STATION: {
    id: 'GAS_STATION',
    nameHe: 'תחנת דלק',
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
      { shape: 'cylinder', label: 'Tire', labelHe: 'צמיג' },
      { shape: 'cylinder', label: 'Fuel canister', labelHe: 'מיכל דלק' },
      { shape: 'box', label: 'Crate', labelHe: 'ארגז' },
    ],
    npcDefs: [
      { label: 'Cashier', labelHe: 'קופאי' },
      { label: 'Mechanic', labelHe: 'מכונאי' },
    ],
  },
  URBAN_PARK: {
    id: 'URBAN_PARK',
    nameHe: 'פארק עירוני',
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
      { shape: 'box', label: 'Bench plank', labelHe: 'משטח ספסל' },
      { shape: 'cylinder', label: 'Trash can', labelHe: 'פח אשפה' },
      { shape: 'cylinder', label: 'Bicycle', labelHe: 'אופניים' },
    ],
    npcDefs: [
      { label: 'Jogger', labelHe: 'רץ בוקר' },
      { label: 'Street vendor', labelHe: 'רוכל' },
    ],
  },
  STADIUM: {
    id: 'STADIUM',
    nameHe: 'אצטדיון',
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
      { shape: 'sphere', label: 'Ball', labelHe: 'כדור' },
      { shape: 'cylinder', label: 'Traffic cone', labelHe: 'קונוס' },
      { shape: 'cylinder', label: 'Water cooler', labelHe: 'מצנן מים' },
    ],
    npcDefs: [
      { label: 'Ball boy', labelHe: 'איסוף כדורים', scale: 0.85 },
      { label: 'Steward', labelHe: 'סדרן' },
    ],
  },
  CINEMA: {
    id: 'CINEMA',
    nameHe: 'קולנוע',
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
      { shape: 'cylinder', label: 'Popcorn bucket', labelHe: 'דלי פופקורן' },
      { shape: 'cylinder', label: 'Film reel', labelHe: 'גליל סרט' },
      { shape: 'box', label: 'Seat cushion', labelHe: 'מושב כיסא' },
    ],
    npcDefs: [
      { label: 'Usher', labelHe: 'סדרן קולנוע' },
      { label: 'Concession worker', labelHe: 'עובד קנטינה' },
    ],
  },
  SCHOOL: {
    id: 'SCHOOL',
    nameHe: 'בית ספר',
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
      { shape: 'box', label: 'Desk & chair', labelHe: 'שולחן וכיסא' },
      { shape: 'box', label: 'Backpack', labelHe: 'תיק גב' },
      { shape: 'sphere', label: 'Basketball', labelHe: 'כדורסל' },
    ],
    npcDefs: [
      { label: 'Teacher', labelHe: 'מורה' },
      { label: 'Janitor', labelHe: 'שרת' },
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
