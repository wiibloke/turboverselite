export const CONFIG = {
  duration: 60,
  roadWidth: 13,
  roadVariation: 1.25,
  roadBend: 2.8,
  roadBendFrequency: 0.009,
  roadWidthFrequency: 0.014,
  playerZ: 10,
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
  enemySpawn: 1.7,
  enemyMinSpeed: 15,
  enemyMaxSpeed: 25,
  enemyWidth: 1.7,
  enemyLength: 3.4,
  collisionDamage: [1, 10],
  collisionCooldown: 1.1,
  fireCooldown: 0.2,
  projectileSpeed: 72,
  pickupSpawn: 4.5,
  shieldDuration: 10,
  distanceScore: 2,
  enemyScore: 10,
  pickupScore: 50,
} as const;

export type Environment = 'real' | 'sci-fi';
export type Layout = 'arrows' | 'qaop';
export type GameStatus = 'ready' | 'playing' | 'over' | 'complete';
export type PickupKind = 'speed' | 'fire' | 'shield';
export type GameEvent =
  'shoot' | 'enemy' | 'pickup' | 'collision' | 'over' | 'complete';

export function roadCenter(distance: number): number {
  return Math.sin(distance * CONFIG.roadBendFrequency) * CONFIG.roadBend;
}

export function roadWidth(distance: number): number {
  return (
    CONFIG.roadWidth +
    Math.sin(distance * CONFIG.roadWidthFrequency) * CONFIG.roadVariation
  );
}

export function roadEdge(distance: number): number {
  return roadWidth(distance) / 2 - 1.2;
}
