import { trackCenter, trackFrame } from './tracks.ts';

export const CONFIG = {
  duration: 360,
  timeBonusPerSecond: 10,
  roadWidth: 16,
  roadVariation: 1.5,
  roadBend: 4.6,
  roadBendFrequency: 0.014,
  roadSecondaryBend: 0.9,
  roadSecondaryFrequency: 0.029,
  roadWidthFrequency: 0.014,
  splitDrawDistance: 360,
  splitMarkingFade: 0.2,
  bridgeDrawDistance: 320,
  roadMarkingDrawDistance: 250,
  playerZ: 8,
  playerDepthMin: -3,
  playerDepthMax: 4,
  playerDepthSpeed: 7,
  playerWidth: 1.75,
  playerLength: 3.5,
  baseSpeed: 25,
  maxSpeed: 43,
  worldPace: 0.65,
  raceSpeedScale: 0.85,
  speedStep: 0.5,
  maxSpeedMultiplier: 8,
  gearShiftTime: 1.1,
  gearBrakeTime: 0.65,
  turboMultiplier: 16,
  turboDuration: 3,
  turboRamp: 0.16,
  turboRelease: 0.24,
  turboMargin: 40,
  turboCornerDrift: 7,
  turboSafeCurvature: 0.035,
  turboBriefCurvature: 0.05,
  turboHazardClearance: 60,
  turboEndClearance: 20,
  turboAfterburnerLength: 14,
  turboAfterburnerWidth: 2.4,
  brakingSpeed: 13,
  acceleration: 16,
  deceleration: 26,
  coastSpeed: 25,
  steerSpeed: 11,
  steerResponse: 10,
  sciFiSteerReversal: 6,
  steerAcceleration: 75,
  steerRelease: 85,
  steerAssistResponse: 7,
  cornerDrift: 6,
  enemySpawn: 1.65,
  enemyPool: 18,
  enemyProjectilePool: 48,
  enemyMinSpeed: 18,
  enemyMaxSpeed: 30,
  enemyLateralSpeed: 2.8,
  enemySteerResponse: 5,
  enemyRoadMargin: 1.6,
  enemyFireCooldown: 3,
  enemyProjectileSpeed: 34,
  enemyProjectileRelativeCap: 0.45,
  enemyMissileSpeed: 12,
  enemyMissileTurnRate: 3.5,
  enemyMissileLateralSpeed: 5,
  enemyMissileLifetime: 12,
  enemyFrontFireRange: 80,
  enemyAmmoDamage: { bullet: 2, missile: 4, mine: 8 },
  enemyRearSpeed: 10,
  enemyWidth: 1.7,
  enemyLength: 3.4,
  enemyHealth: [1, 2, 3],
  collisionDamage: [1, 10],
  collisionCooldown: 1.1,
  fireCooldown: 0.2,
  fireBoostDuration: 10,
  fireLockRate: 0.8,
  projectileSpeed: 72,
  pickupDistance: 60,
  pickupSpawnLead: 48,
  pickupCollectionWindow: 2.3,
  offRoadMargin: 0.8,
  crashMargin: 1,
  flyoverDamage: 35,
  flyoverFallDuration: 0.9,
  flyoverFallDrift: 7,
  tunnelWallDamage: 8,
  tunnelWallCooldown: 0.4,
  tunnelHeight: 9,
  tunnelCameraHeight: 3.5,
  tunnelCameraDistance: 20,
  tunnelCameraClearance: 8,
  featureCameraLead: 200,
  featureCameraExitHold: 70,
  offRoadSteering: 0.42,
  offRoadDrift: 2.4,
  respawnDuration: 0.8,
  jumpLength: 36,
  jumpRampLength: 4,
  jumpTakeoffSpeed: 34,
  jumpWarningSeconds: 4,
  jumpSlowSeconds: 2,
  jumpSlowFactor: 0.65,
  jumpAirFactor: 0.75,
  jumpFallDuration: 1.2,
  roadPatchDuration: 4.25,
  cycloneRadius: 2.4,
  cycloneLead: 85,
  cycloneSpin: 1.1,
  shieldDuration: 5,
  shieldWarning: 2,
  healthRepair: 50,
  distanceScore: 3,
  accelerationScoreRate: 0.18,
  accelerationScoreCap: 1.2,
  brakingScoreRate: 0.35,
  enemyScore: 10,
  afterburnerBaseLength: 2.5,
  afterburnerLengthStep: 1.3,
  afterburnerBaseWidth: 0.65,
  afterburnerWidthStep: 0.18,
  pickupScore: 50,
  bonusPickupScore: 150,
  landingMinLength: 22,
  landingMaxLength: 72,
  landingTargetDuration: 1.2,
} as const;

// Keep course timing and mini-game motion independent of race travel speed.
export const RACE_WORLD_PACE = CONFIG.worldPace * CONFIG.raceSpeedScale;
export const RACE_PACE = CONFIG.baseSpeed * CONFIG.worldPace;
export const RACE_DISTANCE = RACE_PACE * CONFIG.duration;
const LEVEL_TIME_SCALE = CONFIG.duration / 90;
export const COURSE_STRETCH = 2;
export const SPLIT_TRANSITION = 110;
export const SPEED_GEARS = [1, 2, 3, 4, 6, 8] as const;

export function speedGear(multiplier: number): number {
  let gear = 0;
  for (let index = 1; index < SPEED_GEARS.length; index++)
    if (multiplier >= SPEED_GEARS[index]!) gear = index;
  return gear;
}

export function gearMultiplier(gear: number): number {
  return SPEED_GEARS[Math.max(0, Math.min(SPEED_GEARS.length - 1, gear))]!;
}

export function impactGearLoss(damage: number): number {
  return damage >= 30
    ? 5
    : damage >= 15
      ? 4
      : damage >= 8
        ? 3
        : damage >= 4
          ? 2
          : 1;
}

export type Terrain = 'grass' | 'sand' | 'gravel' | 'snow';
export type Lighting =
  'day' | 'overcast' | 'mist' | 'rain' | 'golden' | 'sunset' | 'night' | 'dusk';

const EARLY_LEVEL_THEMES = [
  {
    name: 'FROST FOREST',
    weather: 'snow',
    terrain: 'snow',
    lighting: 'overcast',
    sky: 0x294b68,
    horizon: 0x91b6ce,
    fog: 0x294b68,
    ground: 0x6a8390,
    hill: 0x8fa8ba,
    tree: 0x356b72,
    water: 0x79cde7,
    sand: 0xdce8e8,
    light: 0xbdefff,
    river: true,
    beach: false,
  },
  {
    name: 'MISTY PINES',
    weather: 'mist',
    terrain: 'grass',
    lighting: 'mist',
    sky: 0x31575f,
    horizon: 0x8eb8bb,
    fog: 0x31575f,
    ground: 0x3e6557,
    hill: 0x587d78,
    tree: 0x1e604f,
    water: 0x62aebc,
    sand: 0xa9b6a0,
    light: 0xc3f1e8,
    river: true,
    beach: false,
  },
  {
    name: 'RIVER VALLEY',
    weather: 'rain',
    terrain: 'grass',
    lighting: 'rain',
    sky: 0x23475e,
    horizon: 0x7398b3,
    fog: 0x23475e,
    ground: 0x426b43,
    hill: 0x537e6b,
    tree: 0x247b53,
    water: 0x3eadd3,
    sand: 0xc4c49b,
    light: 0xb8e8ff,
    river: true,
    beach: true,
  },
  {
    name: 'COASTAL RUN',
    weather: 'clear',
    terrain: 'gravel',
    lighting: 'day',
    sky: 0x276e87,
    horizon: 0xb6e7ef,
    fog: 0x276e87,
    ground: 0x527e53,
    hill: 0x6b967a,
    tree: 0x2d8b62,
    water: 0x39c8e4,
    sand: 0xf0d39a,
    light: 0xd8f7ff,
    river: true,
    beach: true,
  },
  {
    name: 'GOLDEN WOODS',
    weather: 'wind',
    terrain: 'grass',
    lighting: 'golden',
    sky: 0x6a6a64,
    horizon: 0xf0c38a,
    fog: 0x6a6a64,
    ground: 0x6b7342,
    hill: 0x8a8b62,
    tree: 0xb0913e,
    water: 0x5caeb8,
    sand: 0xe8c17d,
    light: 0xffe7ad,
    river: true,
    beach: false,
  },
  {
    name: 'WHITEOUT',
    weather: 'snow',
    terrain: 'snow',
    lighting: 'overcast',
    sky: 0x4c6e87,
    horizon: 0xd0e4ee,
    fog: 0x4c6e87,
    ground: 0x8aa0a8,
    hill: 0xa8bac7,
    tree: 0x4e7e87,
    water: 0x8bd8f1,
    sand: 0xe5edf0,
    light: 0xd4f3ff,
    river: true,
    beach: true,
  },
  {
    name: 'SUNSET BEACH',
    weather: 'sandstorm',
    terrain: 'sand',
    lighting: 'sunset',
    sky: 0x805a73,
    horizon: 0xf0a26d,
    fog: 0x805a73,
    ground: 0x876c55,
    hill: 0x9b7366,
    tree: 0x4b8c68,
    water: 0x58b8cf,
    sand: 0xf3bd83,
    light: 0xffd8b0,
    river: true,
    beach: true,
  },
  {
    name: 'NIGHT OASIS',
    weather: 'sandstorm',
    terrain: 'sand',
    lighting: 'night',
    sky: 0x07142d,
    horizon: 0x17365b,
    fog: 0x07142d,
    ground: 0x695844,
    hill: 0x705b4b,
    tree: 0x244b45,
    water: 0x2c778f,
    sand: 0x9f8258,
    light: 0x9cbfff,
    river: true,
    beach: true,
  },
  {
    name: 'VOLCANIC COAST',
    weather: 'rain',
    terrain: 'gravel',
    lighting: 'rain',
    sky: 0x633c53,
    horizon: 0xcf795e,
    fog: 0x633c53,
    ground: 0x5f4c52,
    hill: 0x85535a,
    tree: 0x6f6a50,
    water: 0x5eabc4,
    sand: 0xd49b71,
    light: 0xffb78b,
    river: true,
    beach: true,
  },
  {
    name: 'TROPICAL HEAT',
    weather: 'heat',
    terrain: 'grass',
    lighting: 'day',
    sky: 0x3e7d8c,
    horizon: 0xffd996,
    fog: 0x3e7d8c,
    ground: 0x547b47,
    hill: 0x5d8a69,
    tree: 0x258b58,
    water: 0x35d4d8,
    sand: 0xffda91,
    light: 0xffefb1,
    river: true,
    beach: true,
  },
] as const;

export const LEVEL_THEMES = [
  ...EARLY_LEVEL_THEMES,
  {
    ...EARLY_LEVEL_THEMES[4],
    name: 'AMBER RIDGE',
    sky: 0x725445,
    hill: 0xa06d48,
    ground: 0x7b6944,
    tree: 0xb77738,
  },
  {
    ...EARLY_LEVEL_THEMES[7],
    name: 'BLUE HOUR',
    lighting: 'dusk',
    sky: 0x132b55,
    horizon: 0x5e83b3,
    ground: 0x334c60,
    hill: 0x52677e,
    water: 0x428cba,
  },
  {
    ...EARLY_LEVEL_THEMES[5],
    name: 'FROZEN PASS',
    sky: 0x244c73,
    horizon: 0x9acde5,
    ground: 0x6c91a6,
    hill: 0x8faec6,
    tree: 0x327d9b,
  },
  {
    ...EARLY_LEVEL_THEMES[6],
    name: 'DESERT STORM',
    weather: 'sandstorm',
    lighting: 'mist',
    sky: 0x8c6458,
    horizon: 0xe4a97d,
    ground: 0x957457,
    hill: 0xae8061,
    sand: 0xf2c58b,
  },
  {
    ...EARLY_LEVEL_THEMES[2],
    name: 'EMERALD CANOPY',
    weather: 'rain',
    lighting: 'rain',
    sky: 0x245e67,
    ground: 0x286d49,
    hill: 0x3e855f,
    tree: 0x23a765,
    water: 0x32c6ba,
  },
  {
    ...EARLY_LEVEL_THEMES[7],
    name: 'MIDNIGHT CITY',
    sky: 0x070e2b,
    horizon: 0x28477c,
    ground: 0x263b55,
    hill: 0x3d4e73,
    tree: 0x276e87,
    water: 0x2c9acb,
  },
  {
    ...EARLY_LEVEL_THEMES[8],
    name: 'ASHEN VALLEY',
    weather: 'wind',
    lighting: 'overcast',
    sky: 0x414b65,
    horizon: 0x9b9fb6,
    ground: 0x595c63,
    hill: 0x777c87,
    tree: 0x4b6670,
  },
  {
    ...EARLY_LEVEL_THEMES[6],
    name: 'CRIMSON DUNES',
    lighting: 'sunset',
    sky: 0x663d67,
    horizon: 0xff956d,
    ground: 0x89554d,
    hill: 0xaa625a,
    sand: 0xf49b70,
  },
  {
    ...EARLY_LEVEL_THEMES[1],
    name: 'STORM FRONT',
    weather: 'rain',
    lighting: 'rain',
    sky: 0x183b57,
    horizon: 0x79a8c4,
    ground: 0x31535f,
    hill: 0x456c7d,
    tree: 0x236c70,
  },
  {
    ...EARLY_LEVEL_THEMES[9],
    name: 'NEON HORIZON',
    lighting: 'dusk',
    sky: 0x28305b,
    horizon: 0xff9d8e,
    ground: 0x3b5268,
    hill: 0x5b6283,
    tree: 0x2d9b87,
    water: 0x43d6e3,
  },
] as const;

export type LevelTheme = (typeof LEVEL_THEMES)[number];

export const JUMPS = [
  { id: 1, at: 1250, required: 3, length: 36, surface: 'water' },
  { id: 2, at: 2100, required: 4, length: 48, surface: 'sand' },
  { id: 3, at: 2700, required: 4, length: 56, surface: 'gravel' },
] as const;

export type LandingSurface = 'water' | 'sand' | 'gravel';

export const LANDING_SURFACES = {
  water: { speed: 0.55, steering: 0.62, drift: 2.2, color: 0x49b9e6 },
  sand: { speed: 0.7, steering: 0.72, drift: 3.2, color: 0xe8bc73 },
  gravel: { speed: 0.85, steering: 0.82, drift: 1.8, color: 0xa78a68 },
} as const;

export function landingSurface(level: number, id: number): LandingSurface {
  const surfaces: LandingSurface[] = ['water', 'sand', 'gravel'];
  return surfaces[(level - 2 + id - 1) % surfaces.length] ?? 'water';
}

export function landingLength(surface: LandingSurface): number {
  return Math.min(
    CONFIG.landingMaxLength,
    Math.max(
      CONFIG.landingMinLength,
      RACE_PACE *
        LANDING_SURFACES[surface].speed *
        CONFIG.landingTargetDuration,
    ),
  );
}

export interface Jump {
  id: number;
  at: number;
  required: number;
  length: number;
  time?: number;
  surface?: LandingSurface;
}

export interface RoadPatch {
  id: number;
  kind: 'gravel' | 'snow' | 'water' | 'sand';
  at: number;
  time: number;
  duration: number;
  length: number;
  fadeStart?: boolean;
}

export interface Cyclone {
  id: number;
  at: number;
  lane: number;
}

const cycloneSchedules = new Map<number, Cyclone[]>();

export function cycloneSchedule(level: number): Cyclone[] {
  const cached = cycloneSchedules.get(level);
  if (cached) return cached;
  if (LEVEL_THEMES[level - 1]?.weather !== 'sandstorm') {
    cycloneSchedules.set(level, []);
    return [];
  }
  const zones = splitSchedule(level);
  const jumps = levelJumpSchedule(level);
  const junctions = junctionSchedule(level);
  const safe = (at: number) =>
    zones.every(
      (zone) =>
        at < zone.at - SPLIT_TRANSITION - 25 ||
        at > zone.at + zone.length + SPLIT_TRANSITION + 25,
    ) &&
    jumps.every(
      (jump) =>
        at < jump.at - 25 ||
        at >
          jump.at + jump.length + landingLength(jump.surface ?? 'gravel') + 25,
    ) &&
    junctions.every((junction) => Math.abs(at - junction.at) > 25);
  const cyclones: Cyclone[] = [];
  for (const [index, target] of [420, 1200, 2100].entries()) {
    let at = target;
    for (let delta = 0; delta <= 400; delta += 10) {
      const candidate = [target - delta, target + delta].find(
        (value) =>
          value > 150 &&
          value < RACE_DISTANCE - 150 &&
          safe(value) &&
          cyclones.every((cyclone) => Math.abs(value - cyclone.at) > 350),
      );
      if (candidate !== undefined) {
        at = candidate;
        break;
      }
    }
    cyclones.push({
      id: index + 1,
      at,
      lane: (index % 2 === 0 ? -1 : 1) * (index === 2 ? 1.8 : 3.5),
    });
  }
  cycloneSchedules.set(level, cyclones);
  return cyclones;
}

export function cycloneX(cyclone: Cyclone, world: number): number {
  return cyclone.lane + Math.sin((world - cyclone.at) * 0.025) * 2;
}

export interface LevelDefinition {
  id: number;
  name: string;
  bend: number;
  enemyFactor: number;
  jumps: { time: number; required: number; length: number }[];
  gravel: number[];
  snow: number[];
}

const LEVEL_LAYOUTS: LevelDefinition[] = [
  {
    id: 1,
    name: 'OPEN ROAD',
    bend: 0.35,
    enemyFactor: 0.65,
    jumps: [],
    gravel: [],
    snow: [],
  },
  {
    id: 2,
    name: 'FIRST FLIGHT',
    bend: 0.5,
    enemyFactor: 0.75,
    jumps: [
      { time: 35, required: 1, length: 18 },
      { time: 68, required: 1, length: 22 },
    ],
    gravel: [],
    snow: [],
  },
  {
    id: 3,
    name: 'LIFT OFF',
    bend: 0.65,
    enemyFactor: 0.85,
    jumps: [
      { time: 28, required: 2, length: 28 },
      { time: 55, required: 2, length: 32 },
      { time: 78, required: 2, length: 32 },
    ],
    gravel: [],
    snow: [],
  },
  {
    id: 4,
    name: 'GRAVEL RUN',
    bend: 0.8,
    enemyFactor: 0.95,
    jumps: [
      { time: 30, required: 4, length: 38 },
      { time: 65, required: 4, length: 42 },
    ],
    gravel: [18, 46, 76],
    snow: [],
  },
  {
    id: 5,
    name: 'LONG HAUL',
    bend: 0.95,
    enemyFactor: 1.05,
    jumps: [
      { time: 25, required: 4, length: 56 },
      { time: 55, required: 4, length: 60 },
      { time: 78, required: 4, length: 60 },
    ],
    gravel: [18, 45, 70],
    snow: [],
  },
  {
    id: 6,
    name: 'WHITEOUT',
    bend: 1.1,
    enemyFactor: 1.15,
    jumps: [
      { time: 25, required: 4, length: 56 },
      { time: 55, required: 4, length: 60 },
      { time: 78, required: 4, length: 60 },
    ],
    gravel: [18, 45, 70],
    snow: [25, 52, 78],
  },
  {
    id: 7,
    name: 'CROSSWIND',
    bend: 1.25,
    enemyFactor: 1.25,
    jumps: [
      { time: 22, required: 4, length: 60 },
      { time: 48, required: 4, length: 64 },
      { time: 74, required: 4, length: 64 },
    ],
    gravel: [15, 40, 68],
    snow: [],
  },
  {
    id: 8,
    name: 'NIGHT RUN',
    bend: 1.4,
    enemyFactor: 1.35,
    jumps: [
      { time: 20, required: 4, length: 64 },
      { time: 45, required: 4, length: 68 },
      { time: 70, required: 4, length: 68 },
    ],
    gravel: [15, 38, 62],
    snow: [],
  },
  {
    id: 9,
    name: 'FINAL APPROACH',
    bend: 1.6,
    enemyFactor: 1.45,
    jumps: [
      { time: 18, required: 4, length: 68 },
      { time: 40, required: 4, length: 72 },
      { time: 62, required: 4, length: 72 },
      { time: 80, required: 4, length: 72 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 10,
    name: 'TURBO RUN',
    bend: 1.8,
    enemyFactor: 1.55,
    jumps: [
      { time: 16, required: 4, length: 72 },
      { time: 36, required: 4, length: 76 },
      { time: 56, required: 4, length: 76 },
      { time: 76, required: 4, length: 80 },
    ],
    gravel: [12, 32, 52, 72],
    snow: [],
  },
  {
    id: 11,
    name: 'AMBER SWITCHBACK',
    bend: 1.95,
    enemyFactor: 1.65,
    jumps: [
      { time: 18, required: 4, length: 76 },
      { time: 40, required: 4, length: 80 },
      { time: 62, required: 4, length: 80 },
      { time: 80, required: 4, length: 84 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 12,
    name: 'BLUE HOUR',
    bend: 2.05,
    enemyFactor: 1.75,
    jumps: [
      { time: 18, required: 4, length: 80 },
      { time: 39, required: 4, length: 80 },
      { time: 61, required: 4, length: 84 },
      { time: 80, required: 4, length: 84 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 13,
    name: 'FROZEN SWITCHES',
    bend: 2.15,
    enemyFactor: 1.85,
    jumps: [
      { time: 17, required: 4, length: 80 },
      { time: 38, required: 4, length: 84 },
      { time: 60, required: 4, length: 84 },
      { time: 79, required: 4, length: 88 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [22, 44, 66, 84],
  },
  {
    id: 14,
    name: 'DUST DEVIL',
    bend: 2.25,
    enemyFactor: 1.95,
    jumps: [
      { time: 17, required: 4, length: 84 },
      { time: 38, required: 4, length: 84 },
      { time: 59, required: 4, length: 88 },
      { time: 79, required: 4, length: 88 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 15,
    name: 'CANOPY RUSH',
    bend: 2.35,
    enemyFactor: 2.05,
    jumps: [
      { time: 16, required: 4, length: 84 },
      { time: 37, required: 4, length: 88 },
      { time: 58, required: 4, length: 88 },
      { time: 78, required: 4, length: 92 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 16,
    name: 'MIDNIGHT BLITZ',
    bend: 2.45,
    enemyFactor: 2.15,
    jumps: [
      { time: 16, required: 4, length: 88 },
      { time: 37, required: 4, length: 88 },
      { time: 58, required: 4, length: 92 },
      { time: 78, required: 4, length: 92 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 17,
    name: 'ASHEN CIRCUIT',
    bend: 2.55,
    enemyFactor: 2.25,
    jumps: [
      { time: 15, required: 4, length: 88 },
      { time: 36, required: 4, length: 92 },
      { time: 57, required: 4, length: 92 },
      { time: 77, required: 4, length: 96 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 18,
    name: 'CRIMSON GAUNTLET',
    bend: 2.65,
    enemyFactor: 2.35,
    jumps: [
      { time: 15, required: 4, length: 92 },
      { time: 36, required: 4, length: 92 },
      { time: 57, required: 4, length: 96 },
      { time: 77, required: 4, length: 96 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 19,
    name: 'STORM CHASER',
    bend: 2.75,
    enemyFactor: 2.45,
    jumps: [
      { time: 14, required: 4, length: 92 },
      { time: 35, required: 4, length: 96 },
      { time: 56, required: 4, length: 96 },
      { time: 76, required: 4, length: 100 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
  {
    id: 20,
    name: 'FINAL HORIZON',
    bend: 2.85,
    enemyFactor: 2.55,
    jumps: [
      { time: 14, required: 4, length: 96 },
      { time: 35, required: 4, length: 96 },
      { time: 56, required: 4, length: 100 },
      { time: 76, required: 4, length: 100 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [],
  },
];

export const LEVELS: LevelDefinition[] = LEVEL_LAYOUTS.map((level) => {
  const jumps = level.jumps.map((jump) => ({
    ...jump,
    time: outsideSplitTime(
      level.id,
      jump.time * LEVEL_TIME_SCALE,
      jump.length / RACE_PACE + 1,
    ),
  }));
  const occupied: number[] = [];
  const assigned = new Map<string, number>();
  const requests = [
    ...level.gravel.map((time, index) => ({ kind: 'gravel', time, index })),
    ...level.snow.map((time, index) => ({ kind: 'snow', time, index })),
  ].sort((a, b) => a.time - b.time);
  for (const request of requests) {
    const safe = outsideJumpTime(
      level.id,
      request.time * LEVEL_TIME_SCALE,
      jumps,
      occupied,
    );
    if (safe === undefined) continue;
    occupied.push(safe * RACE_PACE);
    assigned.set(`${request.kind}:${request.index}`, safe);
  }
  return {
    ...level,
    jumps,
    gravel: level.gravel
      .map((_, index) => assigned.get(`gravel:${index}`))
      .filter((time): time is number => time !== undefined),
    snow: level.snow
      .map((_, index) => assigned.get(`snow:${index}`))
      .filter((time): time is number => time !== undefined),
  };
});

export function levelJumpSchedule(level: number): Jump[] {
  return (LEVELS[level - 1]?.jumps ?? []).map((jump, index) => ({
    id: index + 1,
    at: jump.time * RACE_PACE,
    required: jump.required,
    length: jump.length,
    time: jump.time,
    surface: landingSurface(level, index + 1),
  }));
}

export function levelRoadPatches(
  level: number,
  jumps: readonly Jump[] = levelJumpSchedule(level),
): RoadPatch[] {
  const definition = LEVELS[level - 1] ?? LEVELS[0]!;
  const patches: RoadPatch[] = [
    ...definition.gravel.map((time, index) => ({
      id: index + 1,
      kind: 'gravel' as const,
      time,
    })),
    ...definition.snow.map((time, index) => ({
      id: index + 20,
      kind: 'snow' as const,
      time,
    })),
  ].map((patch) => ({
    ...patch,
    at: patch.time * RACE_PACE,
    duration: CONFIG.roadPatchDuration,
    length: RACE_PACE * CONFIG.roadPatchDuration,
  }));
  for (const jump of jumps) {
    patches.push({
      id: 100 + jump.id,
      kind: jump.surface ?? 'gravel',
      time: jump.time ?? 0,
      at: jump.at + jump.length,
      duration: CONFIG.landingTargetDuration,
      length: landingLength(jump.surface ?? 'gravel'),
      fadeStart: false,
    });
  }
  return patches.filter(
    (patch) =>
      !splitSchedule(level).some(
        (zone) =>
          patch.at < zone.at + zone.length + SPLIT_TRANSITION &&
          patch.at + patch.length > zone.at - SPLIT_TRANSITION,
      ),
  );
}

export const JUNCTIONS = [
  { id: 1300, at: 2600, side: -1, branch: 'sci-fi', main: 'real' },
  { id: 1700, at: 3400, side: 1, branch: 'real', main: 'sci-fi' },
  { id: 2200, at: 4400, side: -1, branch: 'sci-fi', main: 'real' },
  { id: 2700, at: 5400, side: 1, branch: 'real', main: 'sci-fi' },
] as const;

export interface Junction {
  id: number;
  at: number;
  side: number;
  branch: Environment;
  main: Environment;
}

const junctionSchedules = new Map<number, Junction[]>();

export const WIDE_ZONES = [
  { at: 1680, side: -1 },
  { at: 3800, side: 1 },
  { at: 4600, side: -1 },
  { at: 5200, side: 1 },
] as const;

export type Environment = 'real' | 'sci-fi';
export type Layout = 'arrows' | 'qaop';
export type GameStatus = 'ready' | 'playing' | 'over' | 'complete';
export type PickupKind =
  | 'speed'
  | 'fire'
  | 'shield'
  | 'health'
  | 'bonus'
  | 'ammo'
  | 'turbo'
  | 'breaker';
export type EnemyAmmoKind = 'bullet' | 'missile' | 'mine';
export function enemyAmmoKind(variant: number): EnemyAmmoKind {
  return (['bullet', 'missile', 'mine'] as const)[variant % 3] ?? 'bullet';
}
export function enemyLimit(level: number): number {
  return Math.min(CONFIG.enemyPool, 3 + Math.max(1, level));
}
export function healthPickupCount(level: number): number {
  return level <= 5 ? 1 : level <= 12 ? 2 : 3;
}
export type ObstacleKind = 'hay' | 'signal' | 'sign';
export interface RoadObstacle {
  id: number;
  at: number;
  side: number;
  kind: ObstacleKind;
}

export interface SplitZone {
  id: number;
  at: number;
  length: number;
  lanes: number;
  wrap: boolean;
}

export type RoadFeatureKind = 'tunnel' | 'flyover';

export function featureWorld(
  level: number,
  zone: number,
): Environment | undefined {
  if (breakerLevel(level) && zone === 1) return 'real';
  if (level === 4 && zone === 2) return 'sci-fi';
  const count = level >= 15 ? 3 : level >= 8 ? 2 : 0;
  if (zone < 1 || zone > count) return undefined;
  return zone === 2 || (zone === 3 && level % 2 === 1) ? 'sci-fi' : 'real';
}

export function featureKind(
  level: number,
  zone: number,
  environment: Environment,
): RoadFeatureKind | undefined {
  if (featureWorld(level, zone) !== environment) return undefined;
  return environment === 'sci-fi' ? 'flyover' : 'tunnel';
}

export function featureWindow(
  level: number,
  zone: SplitZone,
): { start: number; end: number } {
  const features = splitSchedule(level).filter(
    (item) => !!featureWorld(level, item.id),
  );
  const index = features.findIndex((item) => item.id === zone.id);
  if (index < 0)
    return {
      start: zone.at - CONFIG.featureCameraLead,
      end: zone.at + zone.length + CONFIG.featureCameraLead,
    };
  const previous = features[index - 1];
  const next = features[index + 1];
  const end = zone.at + zone.length;
  const start = previous
    ? Math.max(
        zone.at - CONFIG.featureCameraLead,
        (previous.at + previous.length + zone.at) / 2,
      )
    : zone.at - CONFIG.featureCameraLead;
  const finish = next
    ? Math.min(end + CONFIG.featureCameraLead, (end + next.at) / 2)
    : end + CONFIG.featureCameraLead;
  return { start, end: finish };
}

export function scheduledFeature(
  world: number,
  level: number,
): { zone: SplitZone; environment: Environment } | undefined {
  const zone = splitSchedule(level).find((item) => {
    if (!featureWorld(level, item.id)) return false;
    const window = featureWindow(level, item);
    return world >= window.start && world <= window.end;
  });
  if (!zone) return undefined;
  const environment = featureWorld(level, zone.id);
  return environment ? { zone, environment } : undefined;
}

export function roadFeature(
  world: number,
  level: number,
  environment: Environment,
): { kind: RoadFeatureKind; zone: SplitZone; core: boolean } | undefined {
  const zone = splitSchedule(level).find((item) => {
    if (!featureKind(level, item.id, environment)) return false;
    const window = featureWindow(level, item);
    return world >= window.start && world <= window.end;
  });
  if (!zone) return undefined;
  const kind = featureKind(level, zone.id, environment);
  return kind
    ? { kind, zone, core: world >= zone.at && world <= zone.at + zone.length }
    : undefined;
}

export function tunnelSkyOccluded(
  world: number,
  level: number,
  environment: Environment,
): boolean {
  const feature = roadFeature(world, level, environment);
  if (feature?.kind !== 'tunnel') return false;
  return (
    world >= feature.zone.at - SPLIT_TRANSITION &&
    world <= feature.zone.at + feature.zone.length + SPLIT_TRANSITION + 20
  );
}

export function featureCameraBlend(
  world: number,
  level: number,
  environment: Environment,
): number {
  void environment;
  const feature = scheduledFeature(world, level);
  if (!feature) return 0;
  const { start, end } = featureWindow(level, feature.zone);
  const entry = feature.zone.at - start;
  const exit = end - (feature.zone.at + feature.zone.length);
  const tunnel = feature.environment === 'real';
  const entryOffset = tunnel
    ? SPLIT_TRANSITION + CONFIG.tunnelCameraClearance
    : 20;
  const hold = tunnel
    ? SPLIT_TRANSITION +
      CONFIG.tunnelCameraDistance -
      CONFIG.playerZ +
      CONFIG.tunnelCameraClearance
    : CONFIG.featureCameraExitHold;
  const leaving = world > feature.zone.at + feature.zone.length + hold;
  const t =
    world < feature.zone.at - entryOffset
      ? (world - start) / Math.max(1, entry - entryOffset)
      : leaving
        ? (end - world) / Math.max(1, exit - hold)
        : 1;
  const blend = Math.min(1, Math.max(0, t));
  // Entering eases like smoothstep; leaving uses smootherstep so the camera climbs out slowly.
  return leaving
    ? blend * blend * blend * (blend * (blend * 6 - 15) + 10)
    : blend * blend * (3 - 2 * blend);
}

export function splitSchedule(level: number): SplitZone[] {
  if (level < 3) return [];
  const lanes = level <= 4 ? 4 : level <= 6 ? 3 : 2;
  return [0.2, 0.5, 0.78].map((fraction, index) => ({
    id: index + 1,
    at: RACE_DISTANCE * fraction,
    length: RACE_DISTANCE * (0.1 + ((level + index) % 3) * 0.025),
    lanes: featureKind(level, index + 1, 'real') === 'tunnel' ? 4 : lanes,
    wrap: level >= 5,
  }));
}

export function breakerLevel(level: number): boolean {
  return level >= 3 && (level - 3) % 4 === 0;
}

export function breakerTunnel(level: number): SplitZone | undefined {
  return breakerLevel(level) ? splitSchedule(level)[0] : undefined;
}

export function breakerEntry(level: number): number | undefined {
  const zone = breakerTunnel(level);
  return zone ? zone.at - SPLIT_TRANSITION : undefined;
}

export function breakerPickupAt(level: number): number | undefined {
  const entry = breakerEntry(level);
  return entry === undefined ? undefined : entry + 85;
}

export function breakerPickupLane(level: number): number {
  const zone = breakerTunnel(level);
  const side = Math.floor((level - 3) / 4) % 2 === 0 ? -1 : 1;
  return side * (zone && zone.lanes >= 4 ? 5 : 2.2);
}

function outsideSplitTime(level: number, time: number, margin = 4): number {
  let world = time * RACE_PACE;
  for (const zone of splitSchedule(level)) {
    const start = zone.at - SPLIT_TRANSITION;
    const end = zone.at + zone.length + SPLIT_TRANSITION;
    if (world >= start && world <= end) {
      const before = start - RACE_PACE * margin - 1;
      const after = end + RACE_PACE;
      world = world - before <= after - world ? before : after;
    }
  }
  return Math.max(1, Math.min(CONFIG.duration - 4, world / RACE_PACE));
}

function outsideJumpTime(
  level: number,
  time: number,
  jumps: readonly { time: number; length: number }[],
  occupied: readonly number[],
): number | undefined {
  const desired = outsideSplitTime(level, time) * RACE_PACE;
  const patchLength = RACE_PACE * CONFIG.roadPatchDuration;
  const margin = 8;
  const landingReserve = CONFIG.landingMinLength + margin;
  const safe = (candidate: number): boolean =>
    candidate >= 0 &&
    candidate + patchLength <= RACE_DISTANCE &&
    !splitSchedule(level).some(
      (zone) =>
        candidate < zone.at + zone.length + SPLIT_TRANSITION &&
        candidate + patchLength > zone.at - SPLIT_TRANSITION,
    ) &&
    !jumps.some(
      (jump) =>
        candidate < jump.time * RACE_PACE + jump.length + landingReserve &&
        candidate + patchLength > jump.time * RACE_PACE - margin,
    ) &&
    !occupied.some(
      (other) =>
        candidate < other + patchLength + 8 &&
        candidate + patchLength + 8 > other,
    );
  if (safe(desired)) return desired / RACE_PACE;
  const candidates = new Set<number>();
  for (
    let candidate = 0;
    candidate + patchLength <= RACE_DISTANCE;
    candidate += 4
  )
    if (safe(candidate)) candidates.add(candidate);
  for (const other of occupied) {
    for (const candidate of [other - patchLength - 8, other + patchLength + 8])
      if (safe(candidate)) candidates.add(candidate);
  }
  for (const jump of jumps) {
    const start = jump.time * RACE_PACE;
    for (const candidate of [
      start - margin - patchLength,
      start + jump.length + landingReserve,
    ])
      if (safe(candidate)) candidates.add(candidate);
  }
  for (const zone of splitSchedule(level)) {
    for (const candidate of [
      zone.at - SPLIT_TRANSITION - patchLength,
      zone.at + zone.length + SPLIT_TRANSITION,
    ])
      if (safe(candidate)) candidates.add(candidate);
  }
  const ordered = [...candidates].sort(
    (a, b) => Math.abs(a - desired) - Math.abs(b - desired) || a - b,
  );
  return ordered[0] === undefined ? undefined : ordered[0] / RACE_PACE;
}

export function splitProfile(
  world: number,
  level: number,
  side: number,
  environment: Environment = 'real',
): {
  active: boolean;
  blend: number;
  offset: number;
  height: number;
  lanes: number;
} {
  const zone = splitSchedule(level).find(
    (item) =>
      world >= item.at - SPLIT_TRANSITION &&
      world <= item.at + item.length + SPLIT_TRANSITION,
  );
  const hill = hillElevation(world, level);
  if (!zone) return { active: false, blend: 0, offset: 0, height: hill, lanes: 4 };
  const blend = Math.min(
    1,
    Math.max(0, (world - (zone.at - SPLIT_TRANSITION)) / SPLIT_TRANSITION),
    Math.max(
      0,
      (zone.at + zone.length + SPLIT_TRANSITION - world) / SPLIT_TRANSITION,
    ),
  );
  const smooth = blend * blend * (3 - 2 * blend);
  const progress = Math.min(1, Math.max(0, (world - zone.at) / zone.length));
  const separation = zone.lanes * 2 + 2;
  const special = !!featureWorld(level, zone.id);
  const offset = special
    ? 0
    : side *
      separation *
      (zone.wrap ? Math.cos(progress * Math.PI) : 1) *
      smooth;
  const height =
    2 * smooth +
    (zone.wrap && !special
      ? side *
        Math.sin(progress * Math.PI) *
        Math.min(8, level - 4) *
        0.8 *
        smooth
      : 0);
  const flyover =
    featureKind(level, zone.id, environment) === 'flyover'
      ? (12 + Math.min(8, level - 8) * 0.8) * smooth
      : 0;
  return {
    active: true,
    blend: smooth,
    offset,
    height: hill + height + flyover,
    lanes: zone.lanes,
  };
}

export function splitHeading(
  world: number,
  level: number,
  side: number,
): number {
  const delta =
    (splitProfile(world + 1, level, side).offset -
      splitProfile(world - 1, level, side).offset) /
    2;
  return delta === 0 ? 0 : -Math.atan(delta);
}

export function junctionSchedule(level: number): Junction[] {
  const cached = junctionSchedules.get(level);
  if (cached) return cached;
  const safe = (at: number, branch: Environment) =>
    at >= 120 &&
    at <= RACE_DISTANCE - 80 &&
    !splitSchedule(level).some(
      (zone) =>
        at >= zone.at - SPLIT_TRANSITION - 16 &&
        at <= zone.at + zone.length + SPLIT_TRANSITION + 16,
    ) &&
    !(
      branch === 'real' &&
      splitSchedule(level).some(
        (zone) =>
          !!featureKind(level, zone.id, 'sci-fi') &&
          at > zone.at + zone.length + SPLIT_TRANSITION &&
          at <= featureWindow(level, zone).end,
      )
    ) &&
    !(LEVELS[level - 1]?.jumps ?? []).some(
      (jump) =>
        at >= jump.time * RACE_PACE - 45 &&
        at <= jump.time * RACE_PACE + jump.length + 45,
    );
  const scheduled: Junction[] = [];
  for (const junction of JUNCTIONS) {
    const previous = scheduled.at(-1)?.at ?? 0;
    if (safe(junction.at, junction.branch) && junction.at - previous >= 120) {
      scheduled.push({ ...junction });
      continue;
    }
    let closest: number | undefined;
    for (
      let at = Math.max(120, previous + 120);
      at <= RACE_DISTANCE - 80;
      at++
    ) {
      if (!safe(at, junction.branch)) continue;
      if (
        closest === undefined ||
        Math.abs(at - junction.at) < Math.abs(closest - junction.at)
      )
        closest = at;
    }
    if (closest !== undefined) scheduled.push({ ...junction, at: closest });
  }
  const feature = splitSchedule(level).find((zone) => featureKind(level, zone.id, 'sci-fi') === 'flyover');
  const entry = scheduled.find((junction) => junction.branch === 'sci-fi');
  if (feature && entry) {
    const target = feature.at - 150;
    for (let delta = 0; delta <= 40; delta++)
      if (safe(target - delta, 'sci-fi')) { entry.at = target - delta; break; }
      else if (safe(target + delta, 'sci-fi')) { entry.at = target + delta; break; }
  }
  if (!scheduled.some((junction) => junction.branch === 'real')) {
    const sciFi = JUNCTIONS.find((junction) => junction.branch === 'sci-fi');
    const real = JUNCTIONS.find((junction) => junction.branch === 'real');
    if (sciFi && real) {
      let best: { sciFi: number; real: number; score: number } | undefined;
      const sciFiCandidates: number[] = [];
      const realCandidates: number[] = [];
      for (let sciFiAt = 120; sciFiAt <= RACE_DISTANCE - 80; sciFiAt++) {
        if (safe(sciFiAt, 'sci-fi')) sciFiCandidates.push(sciFiAt);
        if (safe(sciFiAt, 'real')) realCandidates.push(sciFiAt);
      }
      for (const sciFiAt of sciFiCandidates) {
        for (const realAt of realCandidates) {
          if (realAt < sciFiAt + 120) continue;
          const score =
            Math.abs(sciFiAt - sciFi.at) + Math.abs(realAt - real.at);
          if (!best || score < best.score)
            best = { sciFi: sciFiAt, real: realAt, score };
        }
      }
      if (best) {
        scheduled.length = 0;
        scheduled.push(
          { ...sciFi, at: best.sciFi },
          { ...real, at: best.real },
        );
      }
    }
  }
  junctionSchedules.set(level, scheduled);
  return scheduled;
}

export function junctionRoute(
  junction: { at: number; side: number },
  playerX: number,
): 'branch' | 'main' {
  return Math.sign(playerX) === junction.side &&
    Math.abs(playerX) >= roadWidth(junction.at) / 2 - 0.8
    ? 'branch'
    : 'main';
}

export function junctionTransition(
  junction: { side: number; branch: Environment; main: Environment },
  environment: Environment,
  route?: 'branch' | 'main',
):
  | { target: Environment; direction: 'straight' | 'left' | 'right' }
  | undefined {
  if (route !== 'main' && junction.branch !== environment)
    return {
      target: junction.branch,
      direction: junction.side < 0 ? 'left' : 'right',
    };
  if (route !== 'branch' && junction.main !== environment)
    return { target: junction.main, direction: 'straight' };
  return undefined;
}

export function worldSwitchBoundary(
  level: number,
  world: number,
  environment: Environment,
  playerX: number,
  featureExit?: Environment,
): { at: number; target: Environment } | undefined {
  const boundaries: { at: number; target: Environment }[] = [];
  for (const junction of junctionSchedule(level)) {
    const transition = junctionTransition(
      junction,
      environment,
      junctionRoute(junction, playerX),
    );
    if (transition)
      boundaries.push({ at: junction.at, target: transition.target });
  }
  for (const zone of splitSchedule(level)) {
    const target = featureWorld(level, zone.id);
    if (!target) continue;
    const entry = zone.at - SPLIT_TRANSITION;
    const exit = zone.at + zone.length + SPLIT_TRANSITION;
    if (target !== environment) boundaries.push({ at: entry, target });
    if (
      featureExit &&
      featureExit !== target &&
      scheduledFeature(world, level)?.zone.id === zone.id
    )
      boundaries.push({ at: exit, target: featureExit });
  }
  return boundaries
    .filter((boundary) => boundary.at > world && boundary.at - world < 160)
    .sort((a, b) => a.at - b.at)[0];
}

export function obstacleSchedule(level: number): RoadObstacle[] {
  const kinds: ObstacleKind[] = ['hay', 'signal', 'sign'];
  return [0.18, 0.38, 0.62, 0.82]
    .map((fraction, index) => ({
      id: index + 1,
      at: RACE_DISTANCE * (fraction + ((level - 1) % 3) * 0.015),
      side: (index + level) % 2 === 0 ? -1 : 1,
      kind: kinds[(index + level) % kinds.length] ?? 'hay',
    }))
    .filter(
      (obstacle) =>
        !splitProfile(obstacle.at, level, 1).active &&
        !junctionSchedule(level).some(
          (junction) => Math.abs(junction.at - obstacle.at) < 35,
        ) &&
        !(
          obstacle.side === 1 &&
          splitSchedule(level).some(
            (zone) => Math.abs(zone.at - 120 - obstacle.at) < 12,
          )
        ) &&
        !(LEVELS[level - 1]?.jumps ?? []).some(
          (jump) =>
            (obstacle.at >= jump.time * RACE_PACE - 30 &&
              obstacle.at <= jump.time * RACE_PACE + jump.length + 30) ||
            (obstacle.side === 1 &&
              Math.abs(jump.time * RACE_PACE - 150 - obstacle.at) < 12),
        ),
    );
}

export function splitClearance(world: number, level: number): number {
  const track = splitProfile(world, level, 1);
  if (!track.active) return 0;
  return (
    Math.max(0, track.lanes * 4 + 2 - roadWidth(world) / 2 + 4) * track.blend
  );
}

export function groundHeight(world: number, level: number): number {
  return hillElevation(world, level) - 0.12 - 6.38 * splitProfile(world, level, 1).blend;
}

export function flatLevel(level: number): boolean {
  return (level >= 4 && level <= 6) || (level >= 18 && level <= 20);
}

export function hillElevation(world: number, level: number): number {
  if (flatLevel(level)) return 0;
  const p = Math.min(1, Math.max(0, world / RACE_DISTANCE));
  if (level === 10) return 20 + Math.sin(p * Math.PI * 6) * 18 + Math.sin(p * Math.PI * 2) * 24;
  if (level === 11) return p * 135 + Math.sin(p * Math.PI * 8) * 28;
  if (level === 12) return 75 + p * 65 + Math.sin(p * Math.PI * 8) * 32;
  if (level === 13) return 145 * (1 - p) + Math.sin(p * Math.PI * 8) * 30;
  if (level >= 14 && level <= 17) {
    const base = level === 14 ? 25 : level === 15 ? 45 : level === 16 ? 95 : 125;
    const climb = level === 14 ? 95 : level === 15 ? 115 : level === 16 ? 30 : -105;
    return base + p * climb + Math.sin(p * Math.PI * 8) * (level === 17 ? 35 : 28);
  }
  if (level <= 3) return 0;
  return 10 + Math.sin(p * Math.PI * 6) * 12 + Math.sin(p * Math.PI * 12) * 2.64;
}

export function hillGrade(world: number, level: number): number {
  return (hillElevation(world + 1, level) - hillElevation(world - 1, level)) / 2;
}

export function mainRoadBlend(blend: number): number {
  const fade = Math.min(1, Math.max(0, blend / 0.05));
  return 1 - fade * fade * (3 - 2 * fade);
}

export function shoreProfile(
  world: number,
  level: number,
): { water: number; beach: number } {
  const period = 420 + (level % 3) * 60;
  const cycle = Math.floor((world + level * 31) / period);
  const phase = (((world + level * 31) % period) + period) % period;
  const start = 80 + ((((cycle * 37 + level * 11) % 45) + 45) % 45);
  const length = 90 + ((((cycle * 23 + level * 7) % 55) + 55) % 55);
  const fade = 24;
  const water = Math.min(
    1,
    Math.max(0, (phase - start) / fade),
    Math.max(0, (start + length - phase) / fade),
  );
  return {
    water: water * water * (3 - 2 * water),
    beach: water * water * (3 - 2 * water),
  };
}

export function sceneryOffset(
  world: number,
  level: number,
  side: number,
  variant: number,
): number {
  const base =
    roadWidth(world) / 2 + 7 + (variant === 1 ? 4 : variant === 0 ? 2 : 0);
  const shore = side < 0 ? shoreProfile(world, level).water : 0;
  return (
    base * (1 - shore) +
    (roadWidth(world) / 2 + 6 + variant) * shore +
    splitClearance(world, level)
  );
}

export function splitRibbonGeometry(
  world: number,
  level: number,
  side: number,
  fullWidth: number,
): { width: number; offset: number } {
  const track = splitProfile(world, level, side);
  const base = roadWidth(world) / 2;
  const width = base * (1 - track.blend) + fullWidth * track.blend;
  const zone = splitSchedule(level).find(
    (item) =>
      world >= item.at - SPLIT_TRANSITION &&
      world <= item.at + item.length + SPLIT_TRANSITION,
  );
  if (zone && featureWorld(level, zone.id))
    return {
      width: base * 2 * (1 - track.blend) + fullWidth * track.blend,
      offset: 0,
    };
  const direction = track.offset === 0 ? side : Math.sign(track.offset);
  const offset =
    track.offset + direction * (base - width / 2) * (1 - track.blend);
  return {
    width,
    offset:
      track.blend < 1
        ? direction * Math.max(Math.abs(offset), width / 2)
        : track.offset,
  };
}

export function roadsideClear(
  world: number,
  side: number,
  level: number,
  obstacles: readonly RoadObstacle[],
  jumps: readonly Jump[],
): boolean {
  if (
    obstacles.some(
      (obstacle) => obstacle.side === side && Math.abs(obstacle.at - world) < 8,
    )
  )
    return false;
  if (side === 1 && jumps.some((jump) => Math.abs(jump.at - 150 - world) < 8))
    return false;
  if (
    side === 1 &&
    splitSchedule(level).some((zone) => Math.abs(zone.at - 120 - world) < 8)
  )
    return false;
  return !junctionSchedule(level).some(
    (junction) => junction.side === side && Math.abs(junction.at - world) < 18,
  );
}

const enemyPressureSchedules = new Map<
  number,
  { start: number; peak: number; end: number }[]
>();

export function enemyPressureSchedule(
  level: number,
): { start: number; peak: number; end: number }[] {
  const cached = enemyPressureSchedules.get(level);
  if (cached) return cached;
  const targets = (level >= 6 ? [42, 94, 142] : [42, 112]).map((time) => time * COURSE_STRETCH);
  const hazards = [
    ...levelJumpSchedule(level).map((jump) => jump.time ?? 0),
    ...junctionSchedule(level).map((junction) => junction.at / RACE_PACE),
  ];
  const windows = targets.map((target) => {
    const candidates = Array.from(
      { length: 13 },
      (_, index) => target - 12 + index * 2,
    );
    const peak = candidates.sort((a, b) => {
      const score = (time: number) =>
        hazards.reduce(
          (total, hazard) =>
            total + Math.max(0, 9 - Math.abs(hazard - time)) ** 2,
          0,
        ) +
        Math.abs(time - target) * 0.15;
      return score(a) - score(b);
    })[0]!;
    return { start: peak - 8, peak, end: peak + 8 };
  });
  enemyPressureSchedules.set(level, windows);
  return windows;
}

export function enemyPressureAt(level: number, elapsed: number): number {
  return enemyPressureSchedule(level).reduce(
    (pressure, window) =>
      Math.max(pressure, Math.max(0, 1 - Math.abs(elapsed - window.peak) / 8)),
    0,
  );
}

export function pickupSchedule(
  level: LevelDefinition,
  random: () => number = () => 0.5,
): { time: number; kind: PickupKind }[] {
  const schedule: { time: number; kind: PickupKind }[] = [];
  const required = Math.max(1, ...level.jumps.map((jump) => jump.required));
  const needed =
    required <= 1 ? 0 : Math.ceil((required - 1) / CONFIG.speedStep);
  const count = level.id <= 2 ? 2 : needed + 2;
  const firstJump = level.jumps[0]?.time ?? CONFIG.duration;
  const jitter = (range: number) => (random() - 0.5) * range * 2;
  if (level.id <= 2) {
    schedule.push(
      { time: 8 * LEVEL_TIME_SCALE + jitter(4), kind: 'speed' },
      { time: 24 * LEVEL_TIME_SCALE + jitter(4), kind: 'speed' },
    );
  } else {
    const spacing = Math.min(
      4 * LEVEL_TIME_SCALE,
      Math.max(
        1.5 * LEVEL_TIME_SCALE,
        (firstJump - 5 * LEVEL_TIME_SCALE) / (count - 1),
      ),
    );
    const start = Math.max(
      1,
      firstJump - 5 * LEVEL_TIME_SCALE - (count - 1) * spacing,
    );
    const minimumGap = Math.min(2, spacing * 0.65);
    for (let i = 0; i < count; i++)
      schedule.push({
        time: Math.max(
          i === 0 ? 1 : schedule[i - 1]!.time + minimumGap,
          Math.min(
            firstJump - 3,
            start + i * spacing + jitter(Math.min(2.5, spacing * 0.3)),
          ),
        ),
        kind: 'speed',
      });
  }
  for (const window of enemyPressureSchedule(level.id)) {
    const desired = window.peak - 5.5;
    const candidates = [2, 1.5, 1, 0.5, 0, -0.5, -1, -1.5, -2]
      .map((offset) => desired + offset)
      .filter(
        (candidate) =>
          candidate >= window.peak - 7.5 && candidate <= window.peak - 3.5,
      );
    const time =
      candidates.find(
        (candidate) =>
          !schedule.some((item) => Math.abs(item.time - candidate) < 1.5),
      ) ?? desired;
    schedule.push({ time, kind: 'shield' });
  }
  const extras: [number, PickupKind][] = [[14 * LEVEL_TIME_SCALE, 'fire']];
  if (level.id % 3 === 1) extras.push([55 * LEVEL_TIME_SCALE, 'fire']);
  for (const [time, kind] of extras) {
    let slot = Math.max(1, time + jitter(8));
    while (schedule.some((item) => Math.abs(item.time - slot) < 1.5))
      slot += 1.5;
    schedule.push({ time: Math.min(CONFIG.duration - 5, slot), kind });
  }
  const healthTargets = (
    healthPickupCount(level.id) === 1
      ? [75]
      : healthPickupCount(level.id) === 2
        ? [65, 130]
        : [55, 105, 155]
  ).map((time) => time * COURSE_STRETCH);
  const hazards = [
    ...level.jumps.map((jump) => jump.time),
    ...junctionSchedule(level.id).map((junction) => junction.at / RACE_PACE),
  ];
  for (const target of healthTargets) {
    const desired = target + jitter(4);
    const candidates = Array.from(
      { length: 15 },
      (_, index) => target - 14 + index * 2,
    );
    candidates.sort((a, b) => {
      const score = (time: number) =>
        hazards.reduce(
          (total, hazard) =>
            total + Math.max(0, 8 - Math.abs(hazard - time)) ** 2,
          0,
        ) +
        schedule.reduce(
          (total, item) =>
            total + Math.max(0, 3 - Math.abs(item.time - time)) ** 2,
          0,
        ) +
        Math.abs(time - desired) * 0.15;
      return score(a) - score(b);
    });
    const time =
      candidates.find(
        (candidate) =>
          !schedule.some((item) => Math.abs(item.time - candidate) < 2) &&
          !hazards.some((hazard) => Math.abs(hazard - candidate) < 4),
      ) ?? desired;
    schedule.push({ time, kind: 'health' });
  }
  return schedule.sort((a, b) => a.time - b.time);
}

export function turboSchedule(
  level: number,
  random: () => number = () => 0.5,
): { at: number; end: number; time: number }[] {
  const travel =
    CONFIG.baseSpeed *
    CONFIG.turboMultiplier *
    RACE_WORLD_PACE *
    CONFIG.turboDuration;
  const hazards = [
    ...junctionSchedule(level).map((junction) => ({
      at: junction.at,
      weight: 1,
    })),
    ...levelJumpSchedule(level).map((jump) => ({ at: jump.at, weight: 3 })),
  ];
  const clear = (at: number, end: number): boolean =>
    hazards.every(
      (hazard) =>
        Math.abs(hazard.at - at) >= CONFIG.turboHazardClearance &&
        Math.abs(hazard.at - end) >= CONFIG.turboEndClearance,
    );
  const splitPenalty = (at: number, end: number): number =>
    splitSchedule(level).reduce((penalty, zone) => {
      const before = Math.max(
        0,
        Math.min(end, zone.at) - Math.max(at, zone.at - SPLIT_TRANSITION),
      );
      const after = Math.max(
        0,
        Math.min(end, zone.at + zone.length + SPLIT_TRANSITION) -
          Math.max(at, zone.at + zone.length),
      );
      return penalty + before + after;
    }, 0);
  const candidates = turboCorridors(level)
    .flatMap((section) => {
      const candidates: {
        at: number;
        end: number;
        time: number;
        penalty: number;
      }[] = [];
      const latest = section.end - travel - CONFIG.turboMargin;
      for (
        let at = Math.max(
          section.start + CONFIG.turboMargin,
          CONFIG.pickupSpawnLead,
        );
        at <= latest;
        at += 8
      ) {
        const end = at + travel;
        if (clear(at, end))
          candidates.push({
            at,
            end: section.end,
            time: (at - CONFIG.pickupSpawnLead) / RACE_PACE,
            penalty:
              splitPenalty(at, end) +
              hazards.reduce(
                (total, hazard) =>
                  total +
                  (hazard.at > at + CONFIG.turboHazardClearance &&
                  hazard.at < end - CONFIG.turboEndClearance
                    ? hazard.weight * 8
                    : 0),
                0,
              ) +
              turboCurvatureSamples(level)
                .filter((sample) => sample.world >= at && sample.world <= end)
                .reduce(
                  (total, sample) =>
                    total + Math.max(0, sample.curvature - 0.015) * 100,
                  0,
                ),
          });
      }
      return candidates;
    })
    .sort((a, b) => a.at - b.at);
  const early = candidates.filter(
    (candidate) => candidate.at <= RACE_DISTANCE / 2,
  );
  const choices = early.length ? early : candidates;
  choices.sort((a, b) => a.penalty - b.penalty || a.at - b.at);
  const best = choices[0]?.penalty;
  const preferred = choices
    .filter((candidate) => candidate.penalty <= (best ?? Infinity) + 8)
    .slice(0, 24);
  const pickup =
    preferred[
      Math.min(preferred.length - 1, Math.floor(random() * preferred.length))
    ];
  return pickup ? [{ at: pickup.at, end: pickup.end, time: pickup.time }] : [];
}

const turboCurvatureCache = new Map<
  number,
  { world: number; curvature: number }[]
>();

function turboCurvatureSamples(
  level: number,
): { world: number; curvature: number }[] {
  const cached = turboCurvatureCache.get(level);
  if (cached) return cached;
  const samples: { world: number; curvature: number }[] = [];
  for (let world = 0; world <= RACE_DISTANCE; world += 8)
    samples.push({ world, curvature: Math.abs(roadCurvature(world, level)) });
  turboCurvatureCache.set(level, samples);
  return samples;
}

export function turboCorridors(
  level: number,
): { start: number; end: number }[] {
  const samples = turboCurvatureSamples(level);
  const corridors: { start: number; end: number }[] = [];
  let start = 0;
  for (let index = 0; index < samples.length;) {
    if (samples[index]!.curvature <= CONFIG.turboSafeCurvature) {
      index++;
      continue;
    }
    const first = index;
    let maximum = 0;
    while (
      index < samples.length &&
      samples[index]!.curvature > CONFIG.turboSafeCurvature
    ) {
      maximum = Math.max(maximum, samples[index]!.curvature);
      index++;
    }
    const length = (index - first) * 8;
    if (length <= 24 && maximum <= CONFIG.turboBriefCurvature) continue;
    const end = samples[first]!.world;
    if (end - start >= 120) corridors.push({ start, end });
    start = samples[index]?.world ?? RACE_DISTANCE;
  }
  if (RACE_DISTANCE - start >= 120)
    corridors.push({ start, end: RACE_DISTANCE });
  return corridors;
}
export type GameEvent =
  | 'shoot'
  | 'enemy-shoot'
  | 'enemy'
  | 'ammo-drop'
  | 'pickup'
  | 'collision'
  | 'obstacle'
  | 'crash'
  | 'landing'
  | 'world'
  | 'cyclone'
  | 'space-start'
  | 'space-miss'
  | 'space-collision'
  | 'space-hit'
  | 'space-enemy-shoot'
  | 'space-repair'
  | 'space-bonus'
  | 'space-return'
  | 'breaker-start'
  | 'breaker-car'
  | 'breaker-row'
  | 'breaker-miss'
  | 'breaker-release'
  | 'breaker-hit'
  | 'breaker-end'
  | 'breaker-reward'
  | 'over'
  | 'complete';

export function roadCenter(distance: number, bend = 1, level = 1): number {
  return trackCenter(distance, level, RACE_DISTANCE) * (0.8 + bend * 0.2);
}

export function roadPoint(
  distance: number,
  reference: number,
  bend = 1,
  level = 1,
  offset = 0,
): { x: number; z: number; heading: number } {
  const frame = trackFrame(distance, reference, level, RACE_DISTANCE);
  const heading = frame.heading;
  return {
    x:
      roadCenter(reference, bend, level) + frame.x + Math.cos(heading) * offset,
    z: CONFIG.playerZ - frame.forward - Math.sin(heading) * offset,
    heading,
  };
}

export function roadCurvature(world: number, level: number): number {
  return trackFrame(world + 6, world - 6, level, RACE_DISTANCE).heading / 12;
}

export function roadHeading(distance: number, bend = 1, level = 1): number {
  return -Math.atan(
    (roadCenter(distance + 1, bend, level) -
      roadCenter(distance - 1, bend, level)) /
      2,
  );
}

export function roadWidth(distance: number): number {
  let width =
    CONFIG.roadWidth +
    Math.sin(distance * CONFIG.roadWidthFrequency) * CONFIG.roadVariation;
  for (const zone of WIDE_ZONES) {
    const wide = Math.exp(-Math.pow((distance - zone.at) / 42, 2));
    const narrow = Math.exp(-Math.pow((distance - zone.at - 100) / 28, 2));
    width += (21 - width) * wide + (12 - width) * narrow;
  }
  return width;
}

export function roadEdge(distance: number): number {
  return roadWidth(distance) / 2 - 1.2;
}

export function junctionAt(distance: number, level = 1): Junction | undefined {
  return junctionSchedule(level).find(
    (junction) => Math.abs(distance - junction.at) <= 18,
  );
}

export function jumpAt(
  distance: number,
  jumps: readonly Jump[] = JUMPS,
): Jump | undefined {
  return jumps.find(
    (jump) => distance >= jump.at && distance <= jump.at + jump.length,
  );
}

export function wideZoneAt(
  distance: number,
): (typeof WIDE_ZONES)[number] | undefined {
  return WIDE_ZONES.find((zone) => Math.abs(distance - zone.at) <= 42);
}

export function playerBoundary(distance: number, x: number, level = 1): number {
  const junction = junctionAt(distance, level);
  const extra = junction && Math.sign(x) === junction.side ? 4.5 : 0;
  return roadWidth(distance) / 2 + extra;
}
