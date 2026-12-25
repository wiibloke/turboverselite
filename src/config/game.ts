export const CONFIG = {
  duration: 90,
  roadWidth: 16,
  roadVariation: 1.5,
  roadBend: 4.6,
  roadBendFrequency: 0.014,
  roadSecondaryBend: 0.9,
  roadSecondaryFrequency: 0.029,
  roadWidthFrequency: 0.014,
  roadDrift: 0.78,
  playerZ: 8,
  playerWidth: 1.75,
  playerLength: 3.5,
  baseSpeed: 25,
  maxSpeed: 43,
  worldPace: 0.65,
  speedStep: 0.5,
  maxSpeedMultiplier: 5,
  brakingSpeed: 13,
  acceleration: 16,
  deceleration: 26,
  coastSpeed: 25,
  steerSpeed: 11,
  steerResponse: 10,
  enemySpawn: 1.65,
  enemyMinSpeed: 18,
  enemyMaxSpeed: 30,
  enemyLateralSpeed: 2.8,
  enemyFireCooldown: 3,
  enemyProjectileSpeed: 34,
  enemyShotDamage: 6,
  enemyRearSpeed: 10,
  enemyWidth: 1.7,
  enemyLength: 3.4,
  collisionDamage: [1, 10],
  collisionCooldown: 1.1,
  fireCooldown: 0.2,
  fireBoostDuration: 10,
  fireLockRate: 0.8,
  projectileSpeed: 72,
  pickupDistance: 60,
  offRoadMargin: 0.8,
  crashMargin: 1,
  offRoadSteering: 0.42,
  offRoadDrift: 2.4,
  respawnDuration: 0.8,
  jumpLength: 36,
  jumpTakeoffSpeed: 34,
  jumpWarningSeconds: 4,
  jumpSlowSeconds: 2,
  jumpSlowFactor: 0.35,
  jumpAirFactor: 0.75,
  jumpFallDuration: 1.2,
  shieldDuration: 10,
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
  landingMinLength: 20,
  landingMaxLength: 60,
  landingTargetDuration: 1,
} as const;

export const RACE_PACE = CONFIG.baseSpeed * CONFIG.worldPace;
export const RACE_DISTANCE = RACE_PACE * CONFIG.duration;

export const JUMPS = [
  { id: 1, at: 1250, required: 3, length: 36, surface: 'water' },
  { id: 2, at: 2550, required: 4, length: 48, surface: 'sand' },
  { id: 3, at: 3600, required: 4, length: 56, surface: 'gravel' },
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

export const LEVELS: LevelDefinition[] = [
  {
    id: 1,
    name: 'OPEN ROAD',
    bend: 0.7,
    enemyFactor: 1,
    jumps: [],
    gravel: [],
    snow: [],
  },
  {
    id: 2,
    name: 'FIRST FLIGHT',
    bend: 0.9,
    enemyFactor: 1,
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
    bend: 1,
    enemyFactor: 1.05,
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
    bend: 1.1,
    enemyFactor: 1.1,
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
    bend: 1.4,
    enemyFactor: 1.15,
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
    bend: 1.4,
    enemyFactor: 1.2,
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
    bend: 1.55,
    enemyFactor: 1.25,
    jumps: [
      { time: 22, required: 4, length: 60 },
      { time: 48, required: 4, length: 64 },
      { time: 74, required: 4, length: 64 },
    ],
    gravel: [15, 40, 68],
    snow: [28, 58, 82],
  },
  {
    id: 8,
    name: 'NIGHT RUN',
    bend: 1.65,
    enemyFactor: 1.3,
    jumps: [
      { time: 20, required: 4, length: 64 },
      { time: 45, required: 4, length: 68 },
      { time: 70, required: 4, length: 68 },
    ],
    gravel: [15, 38, 62],
    snow: [26, 52, 78],
  },
  {
    id: 9,
    name: 'FINAL APPROACH',
    bend: 1.75,
    enemyFactor: 1.35,
    jumps: [
      { time: 18, required: 4, length: 68 },
      { time: 40, required: 4, length: 72 },
      { time: 62, required: 4, length: 72 },
      { time: 80, required: 4, length: 72 },
    ],
    gravel: [12, 34, 56, 76],
    snow: [24, 48, 70],
  },
  {
    id: 10,
    name: 'TURBO FINISH',
    bend: 1.85,
    enemyFactor: 1.4,
    jumps: [
      { time: 16, required: 4, length: 72 },
      { time: 36, required: 4, length: 76 },
      { time: 56, required: 4, length: 76 },
      { time: 76, required: 4, length: 80 },
    ],
    gravel: [12, 32, 52, 72],
    snow: [22, 44, 66, 84],
  },
];

export const JUNCTIONS = [
  { at: 650, side: -1, branch: 'sci-fi', main: 'real' },
  { at: 850, side: 1, branch: 'real', main: 'sci-fi' },
  { at: 1100, side: -1, branch: 'sci-fi', main: 'real' },
  { at: 1350, side: 1, branch: 'real', main: 'sci-fi' },
] as const;

export const WIDE_ZONES = [
  { at: 420, side: -1 },
  { at: 950, side: 1 },
  { at: 1150, side: -1 },
  { at: 1300, side: 1 },
] as const;

export type Environment = 'real' | 'sci-fi';
export type Layout = 'arrows' | 'qaop';
export type GameStatus = 'ready' | 'playing' | 'over' | 'complete';
export type PickupKind = 'speed' | 'fire' | 'shield' | 'bonus' | 'ammo';

export function pickupSchedule(
  level: LevelDefinition,
): { time: number; kind: PickupKind }[] {
  const schedule: { time: number; kind: PickupKind }[] = [];
  const required = Math.max(1, ...level.jumps.map((jump) => jump.required));
  const needed =
    required <= 1 ? 0 : Math.ceil((required - 1) / CONFIG.speedStep);
  const count = level.id <= 2 ? 2 : needed + 2;
  const firstJump = level.jumps[0]?.time ?? 90;
  if (level.id <= 2) {
    schedule.push({ time: 8, kind: 'speed' }, { time: 24, kind: 'speed' });
  } else {
    const spacing = Math.min(4, Math.max(1.5, (firstJump - 5) / (count - 1)));
    const start = Math.max(1, firstJump - 5 - (count - 1) * spacing);
    for (let i = 0; i < count; i++)
      schedule.push({ time: start + i * spacing, kind: 'speed' });
  }
  const extras: [number, PickupKind][] = [
    [14, 'fire'],
    [42, 'shield'],
  ];
  if (level.id % 3 === 1) extras.push([55, 'fire']);
  for (const [time, kind] of extras) {
    let slot = time;
    while (schedule.some((item) => Math.abs(item.time - slot) < 1.5))
      slot += 1.5;
    schedule.push({ time: slot, kind });
  }
  return schedule.sort((a, b) => a.time - b.time);
}
export type GameEvent =
  | 'shoot'
  | 'enemy-shoot'
  | 'enemy'
  | 'ammo-drop'
  | 'pickup'
  | 'collision'
  | 'crash'
  | 'landing'
  | 'world'
  | 'over'
  | 'complete';

export function roadCenter(distance: number, bend = 1): number {
  return (
    Math.sin(distance * CONFIG.roadBendFrequency) * CONFIG.roadBend * bend +
    Math.sin(distance * CONFIG.roadSecondaryFrequency) *
      CONFIG.roadSecondaryBend *
      bend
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

export function junctionAt(
  distance: number,
): (typeof JUNCTIONS)[number] | undefined {
  return JUNCTIONS.find((junction) => Math.abs(distance - junction.at) <= 18);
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

export function playerBoundary(distance: number, x: number): number {
  const junction = junctionAt(distance);
  const extra = junction && Math.sign(x) === junction.side ? 4.5 : 0;
  return roadWidth(distance) / 2 + extra;
}
