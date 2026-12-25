export const CONFIG = {
  duration: 180,
  roadWidth: 12,
  roadVariation: 1.3,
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
  brakingSpeed: 13,
  acceleration: 21,
  deceleration: 26,
  coastSpeed: 25,
  steerSpeed: 11,
  steerResponse: 10,
  enemySpawn: 1.15,
  enemyMinSpeed: 18,
  enemyMaxSpeed: 30,
  enemyLateralSpeed: 3.8,
  enemyWidth: 1.7,
  enemyLength: 3.4,
  collisionDamage: [1, 10],
  collisionCooldown: 1.1,
  fireCooldown: 0.2,
  fireBoostDuration: 10,
  fireLockRate: 0.8,
  projectileSpeed: 72,
  pickupDistance: 150,
  offRoadMargin: 0.8,
  crashMargin: 1,
  offRoadSteering: 0.42,
  offRoadDrift: 2.4,
  respawnDuration: 0.8,
  jumpLength: 36,
  jumpTakeoffSpeed: 34,
  jumpWarningDistance: 320,
  jumpSlowDistance: 180,
  jumpSlowFactor: 0.35,
  jumpAirFactor: 0.75,
  jumpFallDuration: 1.2,
  shieldDuration: 10,
  distanceScore: 2,
  accelerationScoreRate: 0.18,
  accelerationScoreCap: 1.2,
  brakingScoreRate: 0.35,
  enemyScore: 10,
  pickupScore: 50,
  bonusPickupScore: 150,
} as const;

export const JUMPS = [
  { id: 1, at: 1250, required: 3, length: 36 },
  { id: 2, at: 2550, required: 4, length: 48 },
  { id: 3, at: 3600, required: 4, length: 56 },
] as const;

export const JUNCTIONS = [
  { at: 650, side: -1, branch: 'sci-fi', main: 'real' },
  { at: 1800, side: 1, branch: 'real', main: 'sci-fi' },
  { at: 3200, side: -1, branch: 'sci-fi', main: 'real' },
  { at: 4050, side: 1, branch: 'real', main: 'sci-fi' },
] as const;

export const WIDE_ZONES = [
  { at: 420, side: -1 },
  { at: 950, side: 1 },
  { at: 1550, side: -1 },
  { at: 2200, side: 1 },
  { at: 2900, side: -1 },
  { at: 3450, side: 1 },
  { at: 3850, side: -1 },
] as const;

export type Environment = 'real' | 'sci-fi';
export type Layout = 'arrows' | 'qaop';
export type GameStatus = 'ready' | 'playing' | 'over' | 'complete';
export type PickupKind = 'speed' | 'fire' | 'shield' | 'bonus';
export type GameEvent =
  | 'shoot'
  | 'enemy'
  | 'pickup'
  | 'collision'
  | 'crash'
  | 'world'
  | 'over'
  | 'complete';

export function roadCenter(distance: number): number {
  return (
    Math.sin(distance * CONFIG.roadBendFrequency) * CONFIG.roadBend +
    Math.sin(distance * CONFIG.roadSecondaryFrequency) *
      CONFIG.roadSecondaryBend
  );
}

export function roadWidth(distance: number): number {
  let width =
    CONFIG.roadWidth +
    Math.sin(distance * CONFIG.roadWidthFrequency) * CONFIG.roadVariation;
  for (const zone of WIDE_ZONES) {
    const wide = Math.exp(-Math.pow((distance - zone.at) / 42, 2));
    const narrow = Math.exp(-Math.pow((distance - zone.at - 100) / 28, 2));
    width += (17 - width) * wide + (8.5 - width) * narrow;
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

export function jumpAt(distance: number): (typeof JUMPS)[number] | undefined {
  return JUMPS.find(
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
