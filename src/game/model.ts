import {
  CONFIG,
  LEVELS,
  LANDING_SURFACES,
  RACE_DISTANCE,
  RACE_PACE,
  RACE_WORLD_PACE,
  speedGear,
  gearMultiplier,
  impactGearLoss,
  SPEED_GEARS,
  obstacleSchedule,
  enemyAmmoKind,
  enemyLimit,
  featureCameraBlend,
  roadFeature,
  featureWorld,
  featureWindow,
  breakerEntry,
  breakerPickupAt,
  breakerPickupLane,
  breakerLevel,
  scheduledFeature,
  splitSchedule,
  splitProfile,
  splitHeading,
  splitRibbonGeometry,
  SPLIT_TRANSITION,
  WIDE_ZONES,
  landingLength,
  levelJumpSchedule,
  levelRoadPatches,
  pickupSchedule,
  enemyPressureAt,
  turboSchedule,
  junctionSchedule,
  junctionTransition,
  junctionRoute,
  worldSwitchBoundary,
  cycloneSchedule,
  cycloneX,
  playerBoundary,
  roadCurvature,
  roadCenter,
  roadPoint,
  roadWidth,
  hillGrade,
  type Environment,
  type Jump,
  type LandingSurface,
  type LevelDefinition,
  type RoadPatch,
  type GameEvent,
  type GameStatus,
  type PickupKind,
  type RoadObstacle,
  type EnemyAmmoKind,
} from '../config/game.ts';
import {
  DEFAULT_STEER_ASSIST,
  steerAssistCorrection,
  steerAssistDrift,
  type SteerAssist,
} from './assist.ts';
import { timeBonusAnimation, timeBonusSeconds } from './time-bonus.ts';
import {
  SpaceBattle,
  SPACE,
  spaceRamp,
  spaceRampHeight,
  spaceFlightHeight,
} from './space.ts';
import { BREAKER, TunnelBreaker, breakerTravelMotion } from './breaker.ts';

export interface Controls {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  shoot: boolean;
  vertical?: number;
}

export interface Enemy {
  active: boolean;
  x: number;
  z: number;
  speed: number;
  variant: number;
  target: number;
  steering: number;
  branch?: number | undefined;
  timer: number;
  fromBehind: boolean;
  fireTimer: number;
  flash: number;
  health: number;
  maxHealth: number;
  hitFlash: number;
}

export interface Bullet {
  active: boolean;
  x: number;
  z: number;
  vx: number;
  launch?: ProjectileLaunch;
}

export interface EnemyBullet {
  active: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  kind: EnemyAmmoKind;
  age: number;
  launch?: ProjectileLaunch;
  branch?: number;
}

export interface ProjectileLaunch {
  x: number;
  z: number;
  lane: number;
  distance: number;
  height: number;
  center?: number;
}

export function projectilePosition(
  bullet: { x: number; z: number; launch?: ProjectileLaunch },
  center: number,
): { x: number; z: number; height: number } {
  const launch = bullet.launch;
  return launch
    ? {
        x: (launch.center ?? center) + launch.x + bullet.x - launch.lane,
        z: launch.z + bullet.z - launch.distance,
        height: launch.height,
      }
    : { x: center + bullet.x, z: bullet.z, height: 0 };
}

export function projectileHitsEnemy(
  start: { x: number; z: number },
  end: { x: number; z: number },
  enemyStart: { x: number; z: number },
  enemyEnd: { x: number; z: number; heading: number },
): boolean {
  return projectileHitsBox(
    start,
    end,
    enemyStart,
    enemyEnd,
    enemyEnd.heading,
    CONFIG.enemyWidth / 2 + 0.45,
    CONFIG.enemyLength / 2 + 0.65,
  );
}

function projectileHitsBox(
  start: { x: number; z: number },
  end: { x: number; z: number },
  targetStart: { x: number; z: number },
  targetEnd: { x: number; z: number },
  heading: number,
  halfX: number,
  halfZ: number,
): boolean {
  const cosine = Math.cos(heading);
  const sine = Math.sin(heading);
  const local = (
    point: { x: number; z: number },
    enemy: { x: number; z: number },
  ) => {
    const x = point.x - enemy.x;
    const z = point.z - enemy.z;
    return { x: x * cosine - z * sine, z: x * sine + z * cosine };
  };
  const a = local(start, targetStart);
  const b = local(end, targetEnd);
  let enter = 0;
  let exit = 1;
  for (const [axis, half] of [
    ['x', halfX],
    ['z', halfZ],
  ] as const) {
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) < 0.0001) {
      if (a[axis] < -half || a[axis] > half) return false;
      continue;
    }
    const first = (-half - a[axis]) / delta;
    const second = (half - a[axis]) / delta;
    enter = Math.max(enter, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (enter > exit) return false;
  }
  return true;
}

export interface Pickup {
  active: boolean;
  kind: PickupKind;
  x: number;
  z: number;
  encountered: boolean;
  ammoKind?: EnemyAmmoKind;
  breaker?: boolean;
}

export interface Burst {
  x: number;
  z: number;
  kind: 'enemy' | 'pickup' | 'collision' | 'finish' | 'explosion';
  age: number;
  color: number;
  branch?: number;
}

export const emptyControls = (): Controls => ({
  left: false,
  right: false,
  accelerate: false,
  brake: false,
  shoot: false,
});

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const approach = (value: number, target: number, rate: number): number =>
  value < target
    ? Math.min(target, value + rate)
    : Math.max(target, value - rate);

export function fireOffsets(multiplier: number): readonly number[] {
  if (multiplier >= 8) return [-1.8, -1.25, -0.7, -0.2, 0.2, 0.7, 1.25, 1.8];
  if (multiplier >= 4) return [-1.2, -0.4, 0.4, 1.2];
  if (multiplier >= 2) return [-0.5, 0.5];
  return [0];
}

export class GameModel {
  status: GameStatus = 'ready';
  demo = false;
  level = 1;
  levelsPlayed = 0;
  bankedScore = 0;
  elapsed = 0;
  realElapsed = 0;
  distance = 0;
  speed: number = CONFIG.baseSpeed;
  playerX = 0;
  playerDepth = 0;
  private gearTime = 0;
  private gearDirection = 0;
  private offRoadTime = 0;
  steering = 0;
  steeringVelocity = 0;
  assistVelocity = 0;
  steerAssist: SteerAssist = DEFAULT_STEER_ASSIST;
  damage = 0;
  bonusScore = 0;
  distancePoints = 0;
  timeBonusSeconds = 0;
  private timeBonusElapsed = 0;
  accelerationTime = 0;
  speedMultiplier = 1;
  turboRemaining = 0;
  turboPower = 0;
  lastPickup: { kind: PickupKind; ammoKind?: EnemyAmmoKind } | undefined;
  fireMultiplier = 1;
  fireCollected = 0;
  fireEncountered = 0;
  firePowerLocked = false;
  fireBoosts: number[] = [];
  private fireTracked = false;
  shield = 0;
  collisionCooldown = 0;
  shotCooldown = 0;
  rearWarning = 0;
  fireCooldown = 0;
  enemyTimer = 0.7;
  pickupNext: number = 0;
  turboNext: number = Infinity;
  spawnIndex = 0;
  pickupIndex = 0;
  enemyKills = 0;
  offRoad = false;
  respawnTimer = 0;
  crashes = 0;
  crashReason: 'road' | 'jump' | 'flyover' | undefined;
  fallTimer = 0;
  fallSide: -1 | 0 | 1 = 0;
  wallCooldown = 0;
  explosionTimer = 0;
  fallStartHeight = 0;
  jump:
    | {
        id: number;
        at: number;
        length: number;
        progress: number;
        surface: LandingSurface;
      }
    | undefined;
  landing:
    | { surface: LandingSurface; start: number; length: number; age: number }
    | undefined;
  environment: Environment = 'real';
  bonusTimer = 0;
  spinTimer = 0;
  cycloneHitTimer = 0;
  afterburner = false;
  private readonly snowTriggered = new Set<number>();
  private readonly cycloneTriggered = new Set<number>();
  private readonly passedJumps = new Set<number>();
  private readonly jumpLengths = new Map<number, number>();
  private readonly passedJunctions = new Set<number>();
  private readonly bonusSpawned = new Set<number>();
  private readonly hitObstacles = new Set<number>();
  splitBranch: number = 1;
  private splitChoice = 0;
  private ribbonWidth: number | undefined;
  private readonly enemyRibbonWidth = new WeakMap<Enemy, number>();
  private featureZone = 0;
  private featurePreviousEnvironment: Environment = 'real';
  private featureJunctionOverride = false;
  events: GameEvent[] = [];
  lastEnemyFire: EnemyAmmoKind | undefined;
  bursts: Burst[] = [];
  enemies: Enemy[] = Array.from({ length: CONFIG.enemyPool }, () => ({
    active: false,
    x: 0,
    z: 0,
    speed: 0,
    variant: 0,
    target: 0,
    steering: 0,
    timer: 0,
    fromBehind: false,
    fireTimer: 0,
    flash: 0,
    health: 1,
    maxHealth: 1,
    hitFlash: 0,
  }));
  bullets: Bullet[] = Array.from({ length: 48 }, () => ({
    active: false,
    x: 0,
    z: 0,
    vx: 0,
  }));
  enemyBullets: EnemyBullet[] = Array.from(
    { length: CONFIG.enemyProjectilePool },
    () => ({
      active: false,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      kind: 'bullet',
      age: 0,
    }),
  );
  pickups: Pickup[] = Array.from({ length: 16 }, () => ({
    active: false,
    kind: 'speed',
    x: 0,
    z: 0,
    encountered: false,
  }));
  private readonly random: () => number;
  private turboIndex = 0;
  private turbo: ReturnType<typeof turboSchedule> = [];
  private scheduledPickups: ReturnType<typeof pickupSchedule> = [];
  private lastPickupLane = 0;
  private enemyVariants: number[] = [];
  private lastEnemyLane = -1;
  private lastRearSpawn = -1;
  readonly space: SpaceBattle;
  readonly breaker = new TunnelBreaker();
  breakerEntry: number | undefined;
  breakerPickupSpawned = false;
  breakerAttempted = false;
  breakerReward: 'fire' | 'repair' | undefined;
  breakerReturn = 0;
  breakerTravel: 'entry' | 'return' | undefined;
  breakerTravelTime = 0;
  breakerOutcome: 'won' | 'lost' | undefined;
  private breakerOrigin:
    | {
        distance: number;
        elapsed: number;
        realElapsed: number;
        distancePoints: number;
        playerX: number;
      }
    | undefined;
  private spaceAttempted = false;
  private spaceFlight = false;
  private spaceRampSide: -1 | 1 = -1;
  private spaceRepairAwarded = false;
  spaceReturn = 0;
  spaceLaunch: 'pending' | 'hit' | 'missed' = 'pending';

  get spaceRamp() {
    return spaceRamp(this.level, splitSchedule(this.level), this.spaceRampSide);
  }

  get spaceHeight(): number {
    const ramp = this.spaceRamp;
    if (!ramp) return 0;
    const world = this.distance - CONFIG.playerZ;
    if (this.spaceFlight && world >= ramp.end)
      return spaceFlightHeight(world, ramp.end);
    return (
      spaceRampHeight(world, ramp.at) +
      (this.spaceFlight ? spaceFlightHeight(world, ramp.end) : 0)
    );
  }

  constructor(random: () => number = Math.random) {
    this.random = random;
    this.space = new SpaceBattle(random);
  }

  get score(): number {
    return this.bankedScore + this.levelScore;
  }

  get levelScore(): number {
    return this.levelBaseScore + this.timeBonusPoints;
  }

  get levelBaseScore(): number {
    return (
      this.bonusScore +
      Math.floor(this.distancePoints) +
      this.space.score +
      this.breaker.score
    );
  }

  get breakerPickup(): Pickup | undefined {
    const pickup = this.pickups[15];
    return pickup?.active && pickup.kind === 'turbo' && pickup.breaker
      ? pickup
      : undefined;
  }

  get breakerPickupAvailable(): boolean {
    return !!this.breakerPickup && this.breakerEntry !== undefined;
  }

  get breakerTravelProgress(): number {
    if (!this.breakerTravel) return 0;
    return Math.min(
      1,
      this.breakerTravelTime /
        (this.breakerTravel === 'entry'
          ? BREAKER.entryDuration
          : BREAKER.travelDuration),
    );
  }

  get breakerTravelDistance(): number {
    if (!this.breakerTravel) return 0;
    const travel =
      breakerTravelMotion(this.breakerTravelProgress) * BREAKER.travelDistance;
    return this.breakerTravel === 'return'
      ? BREAKER.travelDistance + travel
      : travel;
  }

  get breakerArenaWorld(): number {
    return this.breakerOrigin
      ? this.breakerOrigin.distance - CONFIG.playerZ + BREAKER.travelDistance
      : this.distance - CONFIG.playerZ;
  }

  get breakerTravelHeight(): number {
    const origin = this.breakerOrigin;
    const world = origin
      ? origin.distance - CONFIG.playerZ + this.breakerTravelDistance
      : this.distance - CONFIG.playerZ;
    return splitProfile(world, this.level, this.splitBranch, this.environment)
      .height;
  }

  get timeBonusPoints(): number {
    return this.timeBonusSeconds * CONFIG.timeBonusPerSecond;
  }

  get timeBonusDisplay() {
    return timeBonusAnimation(this.timeBonusSeconds, this.timeBonusElapsed);
  }

  get displayedScore(): number {
    return this.status === 'complete'
      ? this.bankedScore + this.levelBaseScore + this.timeBonusDisplay.points
      : this.score;
  }

  get displayedLevelScore(): number {
    return this.status === 'complete'
      ? this.levelBaseScore + this.timeBonusDisplay.points
      : this.levelScore;
  }

  get afterburnerLength(): number {
    const normal =
      CONFIG.afterburnerBaseLength +
      (this.speedMultiplier - 1) * CONFIG.afterburnerLengthStep;
    return (
      normal +
      (CONFIG.turboAfterburnerLength - normal) *
        (this.breakerTravel ? 1 : this.turboPower)
    );
  }

  get afterburnerWidth(): number {
    const normal =
      CONFIG.afterburnerBaseWidth +
      (this.speedMultiplier - 1) * CONFIG.afterburnerWidthStep;
    return (
      normal +
      (CONFIG.turboAfterburnerWidth - normal) *
        (this.breakerTravel ? 1 : this.turboPower)
    );
  }

  get levelConfig(): LevelDefinition {
    return LEVELS[this.level - 1] ?? LEVELS[0]!;
  }

  get nextLevelConfig(): LevelDefinition | undefined {
    return LEVELS[this.level];
  }

  get levelJumps(): Jump[] {
    return levelJumpSchedule(this.level).map((jump) => ({
      ...jump,
      length: this.jumpLengths.get(jump.id) ?? jump.length,
    }));
  }

  get levelPatches(): RoadPatch[] {
    return levelRoadPatches(this.level, this.levelJumps);
  }

  get levelObstacles(): RoadObstacle[] {
    return obstacleSchedule(this.level);
  }

  get track(): ReturnType<typeof splitProfile> {
    return splitProfile(
      this.distance - CONFIG.playerZ,
      this.level,
      this.splitBranch,
      this.environment,
    );
  }

  get playerRoadZ(): number {
    return this.breaker.active || this.breakerTravel || this.space.active
      ? CONFIG.playerZ
      : CONFIG.playerZ + this.playerDepth;
  }

  enemyShotPosition(bullet: {
    x: number;
    z: number;
    branch?: number;
    kind?: EnemyAmmoKind;
  }) {
    const world = this.distance - bullet.z;
    const branch = bullet.branch ?? this.splitBranch;
    const track = splitProfile(world, this.level, branch, this.environment);
    const offset = track.active
      ? splitRibbonGeometry(world, this.level, branch, track.lanes * 4).offset
      : 0;
    const point = roadPoint(
      world,
      this.distance - CONFIG.playerZ,
      this.levelConfig.bend,
      this.level,
      bullet.x + offset,
    );
    return { ...point, height: track.height };
  }

  get roadFeature(): ReturnType<typeof roadFeature> {
    return roadFeature(
      this.distance - CONFIG.playerZ,
      this.level,
      this.environment,
    );
  }

  get featureExitEnvironment(): Environment | undefined {
    return this.featureZone && !this.featureJunctionOverride
      ? this.featurePreviousEnvironment
      : undefined;
  }

  get worldBoundary(): ReturnType<typeof worldSwitchBoundary> {
    return worldSwitchBoundary(
      this.level,
      this.distance - CONFIG.playerZ,
      this.environment,
      this.playerX,
      this.featureExitEnvironment,
    );
  }

  get featureCamera(): number {
    return featureCameraBlend(
      this.distance - CONFIG.playerZ,
      this.level,
      this.environment,
    );
  }

  get playerOffset(): number {
    const world = this.distance - CONFIG.playerZ;
    const track = this.track;
    return track.active
      ? splitRibbonGeometry(
          world,
          this.level,
          this.splitBranch,
          track.lanes * 4,
        ).offset
      : 0;
  }

  get upcomingSplit(): ReturnType<typeof splitSchedule>[number] | undefined {
    const world = this.distance - CONFIG.playerZ;
    const lead = Math.min(240, Math.max(100, this.raceSpeed * 3));
    return splitSchedule(this.level).find(
      (zone) =>
        !featureWorld(this.level, zone.id) &&
        zone.at - SPLIT_TRANSITION > world &&
        zone.at - SPLIT_TRANSITION - world <= lead,
    );
  }

  get landingSurface(): LandingSurface | undefined {
    return this.landing?.surface;
  }

  get gravelActive(): boolean {
    const world = this.distance - CONFIG.playerZ;
    if (splitProfile(world, this.level, 1).active) return false;
    return this.levelConfig.gravel.some(
      (time) =>
        world >= time * RACE_PACE &&
        world < (time + CONFIG.roadPatchDuration) * RACE_PACE,
    );
  }

  get snowActive(): boolean {
    const world = this.distance - CONFIG.playerZ;
    if (splitProfile(world, this.level, 1).active) return false;
    return this.levelConfig.snow.some(
      (time) =>
        world >= time * RACE_PACE &&
        world < (time + CONFIG.roadPatchDuration) * RACE_PACE,
    );
  }

  get cyclones(): ReturnType<typeof cycloneSchedule> {
    return cycloneSchedule(this.level);
  }

  get upcomingCyclone():
    ReturnType<typeof cycloneSchedule>[number] | undefined {
    if (this.environment !== 'real') return undefined;
    const world = this.distance - CONFIG.playerZ;
    return this.cyclones.find(
      (cyclone) =>
        cyclone.at > world && cyclone.at - world < CONFIG.cycloneLead,
    );
  }

  get spinAngle(): number {
    if (this.breakerReturn > 0)
      return (1 - this.breakerReturn / BREAKER.returnDuration) * Math.PI * 2;
    return this.spinTimer > 0 ? (1 - this.spinTimer / 1.1) * Math.PI * 2 : 0;
  }

  get firePickupRate(): number {
    return this.fireEncountered ? this.fireCollected / this.fireEncountered : 0;
  }

  get fireBoostRemaining(): number {
    return this.fireBoosts[Math.max(0, this.fireBoosts.length - 3)] ?? 0;
  }

  get finishZ(): number {
    return RACE_DISTANCE - this.distance <= RACE_PACE * 4
      ? Math.min(
          CONFIG.playerZ,
          CONFIG.playerZ - (RACE_DISTANCE - this.distance),
        )
      : -130;
  }

  get raceSpeed(): number {
    const normal = Math.max(
      10 * CONFIG.raceSpeedScale,
      Math.min(this.speed, CONFIG.baseSpeed) *
        this.speedMultiplier *
        RACE_WORLD_PACE,
    );
    const peak = CONFIG.baseSpeed * CONFIG.turboMultiplier * RACE_WORLD_PACE;
    return normal + (peak - normal) * this.turboPower;
  }

  get turboActive(): boolean {
    return this.turboRemaining > 0;
  }

  get enemyPressure(): number {
    return enemyPressureAt(this.level, this.elapsed);
  }

  get effectiveSpeedMultiplier(): number {
    return (
      this.speedMultiplier +
      (CONFIG.turboMultiplier - this.speedMultiplier) * this.turboPower
    );
  }

  get cornerDrift(): number {
    if (this.speed <= 0 && this.turboPower <= 0) return 0;
    const track = this.track;
    const drift =
      roadCurvature(this.distance - CONFIG.playerZ, this.level) *
      this.raceSpeed *
      CONFIG.cornerDrift *
      steerAssistDrift(this.steerAssist) *
      (1 - track.blend);
    return this.turboPower > 0
      ? clamp(drift, -CONFIG.turboCornerDrift, CONFIG.turboCornerDrift)
      : drift;
  }

  enemyTrack(enemy: Enemy): ReturnType<typeof splitProfile> {
    return splitProfile(
      this.distance - enemy.z,
      this.level,
      enemy.branch ?? this.splitBranch,
      this.environment,
    );
  }

  enemyOnPlayerRoad(enemy: Enemy): boolean {
    return !enemy.branch || enemy.branch === this.splitBranch;
  }

  private enemyAtPlayerHeight(
    enemy: Enemy,
    height = this.track.height,
  ): boolean {
    if (this.enemyOnPlayerRoad(enemy)) return true;
    return Math.abs(this.enemyTrack(enemy).height - height) <= 1.5;
  }

  enemyPoint(enemy: Enemy, reference = this.distance - CONFIG.playerZ) {
    const world = this.distance - enemy.z;
    const branch = enemy.branch ?? this.splitBranch;
    const track = splitProfile(world, this.level, branch, this.environment);
    const offset = track.active
      ? splitRibbonGeometry(world, this.level, branch, track.lanes * 4).offset
      : 0;
    return roadPoint(
      world,
      reference,
      this.levelConfig.bend,
      this.level,
      enemy.x + offset,
    );
  }

  private enemyLaneLimit(enemy: Enemy): number {
    const world = this.distance - enemy.z;
    const branch = enemy.branch ?? this.splitBranch;
    const track = splitProfile(world, this.level, branch, this.environment);
    const width = track.active
      ? splitRibbonGeometry(world, this.level, branch, track.lanes * 4).width
      : roadWidth(world);
    return Math.max(0, width / 2 - CONFIG.enemyRoadMargin);
  }

  private enemyRoadPosition(enemy: Enemy): void {
    const world = this.distance - enemy.z;
    const track = splitProfile(world, this.level, 1, this.environment);
    const special = splitSchedule(this.level).some(
      (zone) =>
        world >= zone.at - SPLIT_TRANSITION &&
        world <= zone.at + zone.length + SPLIT_TRANSITION &&
        !!featureWorld(this.level, zone.id),
    );
    if (special) {
      enemy.branch = 0;
    } else if (track.active && enemy.branch === undefined) {
      enemy.branch =
        enemy.x < 0
          ? -1
          : enemy.x > 0
            ? 1
            : enemy.target < 0
              ? -1
              : this.splitBranch;
      enemy.x -= (enemy.branch * roadWidth(world)) / 4;
      enemy.target -= (enemy.branch * roadWidth(world)) / 4;
    } else if (!track.active && enemy.branch !== undefined) {
      if (enemy.branch !== 0) {
        enemy.x += (enemy.branch * roadWidth(world)) / 4;
        enemy.target += (enemy.branch * roadWidth(world)) / 4;
      }
      enemy.branch = undefined;
    }
    // Keep the enemy in the same lane while the split ribbon widens or narrows.
    if (track.active && enemy.branch) {
      const width = splitRibbonGeometry(
        world,
        this.level,
        enemy.branch,
        track.lanes * 4,
      ).width;
      const previous = this.enemyRibbonWidth.get(enemy);
      if (previous && width > 0) {
        enemy.x *= width / previous;
        enemy.target *= width / previous;
      }
      this.enemyRibbonWidth.set(enemy, width);
    } else {
      this.enemyRibbonWidth.delete(enemy);
    }
    const limit = this.enemyLaneLimit(enemy);
    enemy.x = clamp(enemy.x, -limit, limit);
    enemy.target = clamp(enemy.target, -limit, limit);
  }

  private enemyLaneDifference(enemy: Enemy): number {
    const enemyTrack = this.enemyTrack(enemy);
    const enemyOffset = enemyTrack.active
      ? splitRibbonGeometry(
          this.distance - enemy.z,
          this.level,
          enemy.branch ?? this.splitBranch,
          enemyTrack.lanes * 4,
        ).offset
      : 0;
    const playerOffset = this.playerOffset;
    return enemy.x + enemyOffset - this.playerX - playerOffset;
  }

  get upcomingJump(): Jump | undefined {
    const world = this.distance - CONFIG.playerZ;
    return this.levelJumps.find(
      (jump) =>
        jump.at > world &&
        jump.at - world < CONFIG.jumpWarningSeconds * this.raceSpeed,
    );
  }

  get jumpTimeScale(): number {
    if (this.jump) return CONFIG.jumpAirFactor;
    const jump = this.upcomingJump;
    if (!jump) return 1;
    const remaining =
      (jump.at - (this.distance - CONFIG.playerZ)) / this.raceSpeed;
    if (remaining >= CONFIG.jumpSlowSeconds) return 1;
    return (
      CONFIG.jumpSlowFactor +
      (1 - CONFIG.jumpSlowFactor) * (remaining / CONFIG.jumpSlowSeconds) ** 2
    );
  }

  get slowMotion(): boolean {
    const jump = this.upcomingJump;
    return (
      !!jump &&
      (jump.at - (this.distance - CONFIG.playerZ)) / this.raceSpeed <
        CONFIG.jumpSlowSeconds
    );
  }

  get fallProgress(): number {
    return this.crashReason === 'jump' || this.crashReason === 'flyover'
      ? clamp(
          1 -
            this.fallTimer /
              (this.crashReason === 'flyover'
                ? CONFIG.flyoverFallDuration
                : CONFIG.jumpFallDuration),
          0,
          1,
        )
      : 0;
  }

  get flyoverFallMotion(): { x: number; roll: number } {
    if (this.crashReason !== 'flyover' || this.fallTimer <= 0)
      return { x: 0, roll: 0 };
    const progress = this.fallProgress;
    if (progress === 0) return { x: 0, roll: 0 };
    return {
      x: this.fallSide * progress * progress * CONFIG.flyoverFallDrift,
      roll: -this.fallSide * progress * 0.9,
    };
  }

  get showGameOver(): boolean {
    return (
      this.status === 'over' && this.fallTimer <= 0 && this.explosionTimer <= 0
    );
  }

  get upcomingJunction():
    ReturnType<typeof junctionSchedule>[number] | undefined {
    const world = this.distance - CONFIG.playerZ;
    return junctionSchedule(this.level).find(
      (junction) =>
        junction.at > world &&
        junction.at - world < 90 &&
        !!junctionTransition(
          junction,
          this.environment,
          junctionRoute(junction, this.playerX),
        ),
    );
  }

  get junctionAhead(): ReturnType<typeof junctionSchedule>[number] | undefined {
    const world = this.distance - CONFIG.playerZ;
    return junctionSchedule(this.level).find(
      (junction) =>
        junction.at > world &&
        junction.at - world < 120 &&
        !!junctionTransition(junction, this.environment),
    );
  }

  start(): void {
    this.level = 1;
    this.levelsPlayed = 1;
    this.bankedScore = 0;
    this.resetRun();
  }

  exit(): void {
    this.demo = false;
    this.level = 1;
    this.levelsPlayed = 0;
    this.bankedScore = 0;
    this.resetRun();
    this.status = 'ready';
  }

  startLevel(level: number): void {
    if (!Number.isInteger(level) || level < 1 || level > LEVELS.length) return;
    this.level = level;
    this.levelsPlayed = 1;
    this.bankedScore = 0;
    this.resetRun();
  }

  nextLevel(): void {
    if (this.status !== 'complete' || this.level >= LEVELS.length) return;
    const carried = {
      damage: this.damage,
      speedMultiplier: this.speedMultiplier,
      fireMultiplier: this.fireMultiplier,
      fireCollected: this.fireCollected,
      fireEncountered: this.fireEncountered,
      firePowerLocked: this.firePowerLocked,
      fireBoosts: [...this.fireBoosts],
      fireTracked: this.fireTracked,
      shield: this.shield,
    };
    this.bankedScore = this.score;
    this.level++;
    this.levelsPlayed = Math.min(LEVELS.length, this.levelsPlayed + 1);
    this.resetRun();
    this.damage = carried.damage;
    this.speedMultiplier = carried.speedMultiplier;
    this.fireMultiplier = carried.fireMultiplier;
    this.fireCollected = carried.fireCollected;
    this.fireEncountered = carried.fireEncountered;
    this.firePowerLocked = carried.firePowerLocked;
    this.fireBoosts = carried.fireBoosts;
    this.fireTracked = carried.fireTracked;
    this.shield = carried.shield;
  }

  retryLevel(): void {
    this.resetRun();
  }

  private resetRun(): void {
    this.status = 'playing';
    this.elapsed = 0;
    this.realElapsed = 0;
    this.distance = 0;
    this.speed = CONFIG.baseSpeed;
    this.playerDepth = 0;
    this.gearTime = 0;
    this.gearDirection = 0;
    this.offRoadTime = 0;
    this.steering = 0;
    this.steeringVelocity = 0;
    this.assistVelocity = 0;
    this.damage = 0;
    this.bonusScore = 0;
    this.distancePoints = 0;
    this.timeBonusSeconds = 0;
    this.timeBonusElapsed = 0;
    this.accelerationTime = 0;
    this.speedMultiplier = 1;
    this.turboRemaining = 0;
    this.turboPower = 0;
    this.turboIndex = 0;
    this.turbo = turboSchedule(this.level, this.random);
    this.turboNext = this.turbo[0]?.time ?? Infinity;
    this.scheduledPickups = pickupSchedule(this.levelConfig, this.random);
    this.lastPickupLane = 0;
    this.enemyVariants = [];
    this.lastEnemyLane = -1;
    this.lastRearSpawn = -1;
    this.lastPickup = undefined;
    this.fireMultiplier = 1;
    this.fireCollected = 0;
    this.fireEncountered = 0;
    this.firePowerLocked = false;
    this.fireBoosts = [];
    this.fireTracked = false;
    this.shield = 0;
    this.collisionCooldown = 0;
    this.shotCooldown = 0;
    this.rearWarning = 0;
    this.fireCooldown = 0;
    this.enemyTimer = 0.4 + this.random() * 0.6;
    this.pickupNext = this.scheduledPickups[0]?.time ?? Infinity;
    this.spawnIndex = 0;
    this.pickupIndex = 0;
    this.enemyKills = 0;
    this.offRoad = false;
    this.respawnTimer = 0;
    this.crashes = 0;
    this.crashReason = undefined;
    this.fallTimer = 0;
    this.fallSide = 0;
    this.wallCooldown = 0;
    this.explosionTimer = 0;
    this.fallStartHeight = 0;
    this.jump = undefined;
    this.landing = undefined;
    this.environment = 'real';
    this.bonusTimer = 0;
    this.spinTimer = 0;
    this.cycloneHitTimer = 0;
    this.afterburner = false;
    this.snowTriggered.clear();
    this.cycloneTriggered.clear();
    this.passedJumps.clear();
    this.jumpLengths.clear();
    this.passedJunctions.clear();
    this.bonusSpawned.clear();
    this.hitObstacles.clear();
    this.splitBranch = 1;
    this.splitChoice = 0;
    this.ribbonWidth = undefined;
    this.featureZone = 0;
    this.featurePreviousEnvironment = 'real';
    this.featureJunctionOverride = false;
    this.events = [];
    this.lastEnemyFire = undefined;
    this.bursts = [];
    this.space.active = false;
    this.space.demo = this.demo;
    this.spaceAttempted = false;
    this.spaceFlight = false;
    this.spaceReturn = 0;
    this.spaceLaunch = 'pending';
    this.spaceRampSide = this.random() < 0.5 ? -1 : 1;
    this.space.score = 0;
    this.space.completed = false;
    this.spaceRepairAwarded = false;
    this.breaker.reset();
    this.breakerEntry = undefined;
    this.breakerPickupSpawned = false;
    this.breakerAttempted = false;
    this.breakerReward = undefined;
    this.breakerReturn = 0;
    this.breakerTravel = undefined;
    this.breakerTravelTime = 0;
    this.breakerOutcome = undefined;
    this.breakerOrigin = undefined;
    for (const enemy of this.enemies) {
      enemy.active = false;
      enemy.hitFlash = 0;
      enemy.steering = 0;
      enemy.branch = undefined;
    }
    for (const bullet of this.bullets) {
      bullet.active = false;
      delete bullet.launch;
    }
    for (const bullet of this.enemyBullets) {
      bullet.active = false;
      bullet.age = 0;
      delete bullet.launch;
      delete bullet.branch;
    }
    for (const pickup of this.pickups) {
      pickup.active = false;
      pickup.encountered = false;
      delete pickup.breaker;
    }
  }

  advanceTimeBonus(dt: number): void {
    if (this.status === 'complete') this.timeBonusElapsed += Math.max(0, dt);
  }

  private completeLevel(): void {
    if (this.status !== 'playing') return;
    this.status = 'complete';
    this.timeBonusSeconds = timeBonusSeconds(
      CONFIG.duration,
      this.realElapsed > 0 ? this.realElapsed : this.elapsed,
    );
    this.timeBonusElapsed = 0;
    this.events.push('complete');
  }

  step(dt: number, controls: Controls, wallDt = dt): void {
    dt = Math.min(dt, 0.05);
    if (this.status !== 'playing') {
      this.advanceTimeBonus(wallDt);
      this.afterburner = false;
      this.explosionTimer = Math.max(0, this.explosionTimer - dt);
      if (this.fallTimer > 0) {
        this.fallTimer = Math.max(0, this.fallTimer - dt);
        if (this.fallTimer === 0) this.events.push('over');
      }
      for (const burst of this.bursts) burst.age += dt;
      this.bursts = this.bursts.filter(
        (burst) => burst.age < (burst.kind === 'explosion' ? 2.2 : 1.6),
      );
      return;
    }
    if (this.demo) this.damage = 0;
    if (this.breakerTravel) {
      this.breakerTravelTime += Math.max(0, wallDt);
      if (this.breakerTravelProgress < 1) return;
      if (this.breakerTravel === 'entry') {
        this.breakerTravel = undefined;
        this.breakerTravelTime = 0;
        this.breaker.start(this.level);
        this.afterburner = false;
        this.events.push('breaker-start');
      } else {
        const origin = this.breakerOrigin;
        if (origin) {
          this.distance = origin.distance;
          this.elapsed = origin.elapsed;
          this.realElapsed = origin.realElapsed;
          this.distancePoints = origin.distancePoints;
          this.playerX = this.breakerOutcome === 'won' ? origin.playerX : 0;
        } else this.playerX = 0;
        this.breakerReturn =
          this.breakerOutcome === 'lost' ? BREAKER.returnDuration : 0;
        this.breakerTravel = undefined;
        this.breakerTravelTime = 0;
        this.breakerOrigin = undefined;
        this.afterburner = false;
        this.syncFeatureWorld(this.distance - CONFIG.playerZ);
        this.events.push('breaker-end');
      }
      return;
    }
    if (this.breaker.active) {
      const event = this.breaker.step(
        dt,
        controls.left,
        controls.right,
        controls.shoot,
        wallDt,
        this.demo,
      );
      if (event.shot) {
        this.lastEnemyFire = 'bullet';
        this.events.push('enemy-shoot');
      }
      if (event.car) this.events.push('breaker-car');
      if (event.row) this.events.push('breaker-row');
      if (event.miss) this.events.push('breaker-miss');
      if (event.release) this.events.push('breaker-release');
      if (event.hit) this.events.push('breaker-hit');
      if (event.done) {
        this.steering = 0;
        this.steeringVelocity = 0;
        this.assistVelocity = 0;
        if (this.breaker.phase === 'won') {
          if (this.damage > 0) {
            this.damage = 0;
            this.breakerReward = 'repair';
          } else {
            this.fireCollected++;
            this.fireTracked = true;
            this.fireBoosts.push(CONFIG.fireBoostDuration);
            this.updateFirePower();
            this.breakerReward = 'fire';
          }
          this.events.push('breaker-reward');
        }
        this.breakerOutcome = this.breaker.phase === 'won' ? 'won' : 'lost';
        this.breakerTravel = 'return';
        this.breakerTravelTime = 0;
        this.afterburner = true;
      }
      return;
    }
    if (this.space.active) {
      const event = this.space.step(
        dt,
        controls.left,
        controls.right,
        controls.shoot,
      );
      if (event.shot) this.events.push('shoot');
      if (event.pickup) {
        this.fireMultiplier = this.space.fire;
        this.fireCollected += event.pickupPower;
        this.fireEncountered += event.pickupPower;
        this.fireTracked = true;
        for (let index = 0; index < event.pickupPower; index++)
          this.fireBoosts.push(CONFIG.fireBoostDuration);
        this.updateFirePower();
        this.fireMultiplier = Math.max(this.fireMultiplier, this.space.fire);
        this.events.push('pickup');
      }
      if (event.kill) this.events.push('enemy');
      if (event.bonus) this.events.push('space-bonus');
      if (event.collision) this.events.push('space-collision');
      if (event.hit) this.events.push('space-hit');
      if (event.enemyShot) this.events.push('space-enemy-shoot');
      if (this.space.completed && !this.spaceRepairAwarded) {
        this.damage = 0;
        this.spaceRepairAwarded = true;
        this.events.push('space-repair');
      }
      if (event.done) {
        const ramp = this.spaceRamp;
        if (ramp) {
          const distance = ramp.end + 24 + CONFIG.playerZ;
          const travel = Math.max(0, distance - this.distance);
          this.elapsed = Math.min(
            CONFIG.duration,
            this.elapsed + travel / RACE_PACE,
          );
          this.distancePoints += travel * CONFIG.distanceScore;
          this.distance = distance;
        }
        this.spaceReturn = 1;
        this.spaceFlight = false;
        this.playerX = clamp(this.space.playerX, -2.4, 2.4);
        this.steering = 0;
        this.steeringVelocity = 0;
        this.assistVelocity = 0;
        this.turboRemaining = 0;
        this.turboPower = 0;
        this.afterburner = false;
        for (const enemy of this.enemies) enemy.active = false;
        for (const bullet of this.enemyBullets) bullet.active = false;
        for (const bullet of this.bullets) bullet.active = false;
        for (const pickup of this.pickups) pickup.active = false;
        this.events.push('space-return');
      }
      return;
    }
    this.realElapsed += Math.max(0, wallDt);
    this.breakerReturn = Math.max(0, this.breakerReturn - dt);
    this.spaceReturn = Math.max(0, this.spaceReturn - dt);
    this.updateTurbo(wallDt);
    this.spinTimer = Math.max(0, this.spinTimer - dt);
    this.cycloneHitTimer = Math.max(0, this.cycloneHitTimer - dt);
    this.shield = Math.max(0, this.shield - Math.max(0, wallDt));
    this.wallCooldown = Math.max(0, this.wallCooldown - dt);
    this.updateFirePower(dt);
    if (this.respawnTimer > 0) {
      this.afterburner = false;
      this.steeringVelocity = 0;
      this.assistVelocity = 0;
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      if (this.fallTimer > 0) {
        this.fallTimer = Math.max(0, this.fallTimer - dt);
        if (this.fallTimer === 0 && this.crashReason === 'flyover') {
          this.playerX = 0;
          this.fallSide = 0;
          this.steering = 0;
          this.steeringVelocity = 0;
          this.assistVelocity = 0;
          this.offRoad = false;
        }
      }
      this.bonusTimer = Math.max(0, this.bonusTimer - dt);
      this.updateBursts(dt);
      if (this.elapsed >= CONFIG.duration) {
        this.completeLevel();
      }
      return;
    }
    const accelerating = controls.accelerate && !controls.brake;
    const targetSpeed = controls.brake
      ? CONFIG.brakingSpeed
      : accelerating
        ? CONFIG.maxSpeed
        : 0;
    this.speed = approach(
      this.speed,
      targetSpeed,
      (targetSpeed > this.speed ? CONFIG.acceleration : CONFIG.deceleration) *
        dt,
    );
    this.afterburner =
      this.spaceReturn <= 0 &&
      (this.turboPower > 0.01 || (accelerating && !controls.brake));
    const timeScale =
      this.turboPower > 0
        ? Math.max(0.75, this.jumpTimeScale)
        : this.jumpTimeScale;
    const surface = splitProfile(
      this.distance - CONFIG.playerZ,
      this.level,
      this.splitBranch,
    ).active
      ? undefined
      : this.landing?.surface;
    const surfaceFactor = surface ? LANDING_SURFACES[surface].speed : 1;
    const normalTravel =
      Math.min(this.speed, CONFIG.baseSpeed) *
      this.speedMultiplier *
      RACE_WORLD_PACE;
    const travel =
      (this.turboPower > 0 ? this.raceSpeed : normalTravel) *
      dt *
      timeScale *
      surfaceFactor;
    this.elapsed = Math.min(CONFIG.duration, this.elapsed + travel / RACE_PACE);
    const previousDistance = this.distance;
    this.distance += travel;
    const vertical = controls.vertical;
    const depthTarget = controls.brake
      ? 1.5
      : Math.max(
          CONFIG.playerDepthMin,
          -(this.speedMultiplier - 1) * 0.25 - (accelerating ? 0.4 : 0),
        );
    this.playerDepth = clamp(
      vertical === undefined
        ? approach(this.playerDepth, depthTarget, CONFIG.playerDepthSpeed * dt)
        : this.playerDepth + vertical * CONFIG.playerDepthSpeed * dt,
      CONFIG.playerDepthMin,
      CONFIG.playerDepthMax,
    );
    const gearDirection = controls.brake ? -1 : accelerating ? 1 : 0;
    if (gearDirection !== this.gearDirection) {
      this.gearDirection = gearDirection;
      this.gearTime = 0;
    }
    if (gearDirection) {
      this.gearTime += dt;
      const shift =
        gearDirection > 0 ? CONFIG.gearShiftTime : CONFIG.gearBrakeTime;
      if (this.gearTime >= shift) {
        this.gearTime -= shift;
        this.shiftGear(gearDirection);
      }
    } else this.gearTime = 0;
    if (controls.brake) this.accelerationTime = 0;
    else if (accelerating) this.accelerationTime += dt;
    else this.accelerationTime = Math.max(0, this.accelerationTime - dt * 1.5);
    const scoreRate = controls.brake
      ? CONFIG.brakingScoreRate
      : 1 +
        Math.min(
          CONFIG.accelerationScoreCap,
          this.accelerationTime * CONFIG.accelerationScoreRate,
        );
    this.distancePoints += travel * CONFIG.distanceScore * scoreRate;
    const direction = Number(controls.right) - Number(controls.left);
    const reversing =
      this.environment === 'sci-fi' &&
      direction !== 0 &&
      this.steering * direction < -0.05;
    this.steering = approach(
      this.steering,
      direction,
      (reversing ? CONFIG.sciFiSteerReversal : CONFIG.steerResponse) * dt,
    );
    const speedGrip = 0.95 + 0.05 * Math.min(1, this.speed / CONFIG.maxSpeed);
    const targetVelocity = this.steering * CONFIG.steerSpeed * speedGrip;
    this.steeringVelocity = approach(
      this.steeringVelocity,
      targetVelocity,
      (Math.abs(targetVelocity) > Math.abs(this.steeringVelocity)
        ? CONFIG.steerAcceleration
        : CONFIG.steerRelease) * dt,
    );
    const world = this.distance - CONFIG.playerZ;
    const previousWorld = previousDistance - CONFIG.playerZ;
    const ramp = this.spaceRamp;
    const crossingJunction = junctionSchedule(this.level).find(
      (junction) =>
        previousWorld < junction.at &&
        world >= junction.at &&
        !this.passedJunctions.has(junction.at),
    );
    const crossingRoute = crossingJunction
      ? junctionRoute(crossingJunction, this.playerX)
      : undefined;
    this.syncFeatureWorld(world);
    this.updateBreakerPickup(previousWorld, world);
    if (this.breaker.active || this.breakerTravel) return;
    if (
      ramp &&
      !this.spaceAttempted &&
      world >= ramp.pickup &&
      previousWorld < ramp.pickup
    ) {
      if (
        this.demo ||
        (this.environment === 'sci-fi' &&
          Math.abs(this.playerX - ramp.lane) < SPACE.rampCollectionRadius)
      ) {
        if (this.demo) this.playerX = ramp.lane;
        this.spaceAttempted = true;
        this.spaceLaunch = 'hit';
        this.space.start(this.fireMultiplier, this.level);
        this.space.demo = this.demo;
        this.space.playerX = this.playerX;
        this.turboRemaining = 0;
        this.turboPower = 0;
        this.afterburner = false;
        this.events.push('space-start');
        return;
      }
      this.spaceAttempted = true;
      this.spaceLaunch = 'missed';
      this.events.push('space-miss');
    }
    if (ramp && world >= ramp.end && previousWorld < ramp.end) {
      this.spaceAttempted = true;
      this.spaceFlight = true;
    }
    if (ramp && world >= ramp.end + 24) this.spaceFlight = false;
    const split = splitSchedule(this.level).find(
      (zone) =>
        world >= zone.at - SPLIT_TRANSITION &&
        world <= zone.at + zone.length + SPLIT_TRANSITION,
    );
    if (split && this.splitChoice !== split.id) {
      const special = !!featureWorld(this.level, split.id);
      this.splitBranch = special ? 1 : this.playerX < 0 ? -1 : 1;
      if (
        !special &&
        splitProfile(world, this.level, this.splitBranch).blend < 0.2
      )
        this.playerX -= (this.splitBranch * roadWidth(world)) / 4;
      this.splitChoice = split.id;
    } else if (!split && this.splitChoice !== 0) {
      const left = splitSchedule(this.level).find(
        (zone) => zone.id === this.splitChoice,
      );
      if (left && !featureWorld(this.level, left.id))
        // Wrapped branches end on the opposite side, so follow the ribbon's own exit offset.
        this.playerX += splitRibbonGeometry(
          left.at + left.length + SPLIT_TRANSITION - 0.01,
          this.level,
          this.splitBranch,
          left.lanes * 4,
        ).offset;
      this.splitChoice = 0;
    }
    if (this.landing) {
      this.landing.age += dt;
      if (world >= this.landing.start + this.landing.length)
        this.landing = undefined;
    }
    const track = splitProfile(
      world,
      this.level,
      this.splitBranch,
      this.environment,
    );
    if (track.active && this.landing) this.landing = undefined;
    const ribbon = track.active
      ? splitRibbonGeometry(
          world,
          this.level,
          this.splitBranch,
          track.lanes * 4,
        ).width
      : undefined;
    // Keep the car in the same lane while the split ribbon widens or narrows.
    if (ribbon && this.ribbonWidth && !this.roadFeature)
      this.playerX *= ribbon / this.ribbonWidth;
    this.ribbonWidth = ribbon;
    const boundary = ribbon
      ? ribbon / 2
      : playerBoundary(world, this.playerX, this.level);
    if (this.demo && Math.abs(this.playerX) > boundary - 1.8)
      this.playerX = Math.sign(this.playerX) * Math.max(0, boundary - 1.8);
    this.offRoad = Math.abs(this.playerX) > boundary - CONFIG.offRoadMargin;
    if (this.offRoad && !this.demo) {
      this.offRoadTime += dt;
      if (this.offRoadTime >= 0.75) {
        this.offRoadTime = 0;
        this.loseGears(1);
      }
    } else this.offRoadTime = 0;
    const steering = this.offRoad
      ? CONFIG.offRoadSteering
      : this.landing && !track.active
        ? LANDING_SURFACES[this.landing.surface].steering
        : this.snowActive
          ? 0.45
          : this.gravelActive
            ? 0.72
            : 1;
    const junction = junctionSchedule(this.level).find(
      (item) => item.at > world && item.at - world < 65,
    );
    const choosingBranch =
      !!junction &&
      Math.sign(this.playerX) === junction.side &&
      Math.abs(this.playerX) >= roadWidth(junction.at) / 2 - 2.5;
    const assistEnabled =
      !this.offRoad &&
      !this.jump &&
      !this.landing &&
      !(split && track.blend < 0.2) &&
      !choosingBranch;
    const correction = steerAssistCorrection(
      this.steerAssist,
      this.playerX,
      boundary - 0.6,
      direction,
      assistEnabled,
    );
    this.assistVelocity =
      this.steerAssist === 'off'
        ? 0
        : approach(
            this.assistVelocity,
            correction,
            CONFIG.steerAssistResponse * dt,
          );
    this.playerX +=
      (this.steeringVelocity * steering + this.assistVelocity) * dt;
    this.playerX += this.cornerDrift * dt;
    this.offRoad = Math.abs(this.playerX) > boundary - CONFIG.offRoadMargin;
    if (this.landing)
      this.playerX +=
        Math.sin(this.elapsed * 5) *
        LANDING_SURFACES[this.landing.surface].drift *
        dt;
    if (this.gravelActive)
      this.playerX += Math.sin(this.elapsed * 4) * 2.8 * dt;
    if (this.snowActive) {
      this.playerX += Math.sin(this.elapsed * 5) * 4 * dt;
      const patch = this.levelConfig.snow.find(
        (time) =>
          world >= time * RACE_PACE &&
          world < (time + CONFIG.roadPatchDuration) * RACE_PACE,
      );
      if (patch !== undefined && !this.snowTriggered.has(patch)) {
        this.snowTriggered.add(patch);
        if (this.random() < 0.6) this.spinTimer = 1.1;
      }
    }
    if (
      this.environment === 'real' &&
      !this.jump &&
      !this.landing &&
      this.respawnTimer <= 0 &&
      !track.active
    ) {
      for (const cyclone of this.cyclones) {
        if (
          this.cycloneTriggered.has(cyclone.id) ||
          previousWorld > cyclone.at + 3 ||
          world < cyclone.at - 3 ||
          Math.abs(this.playerX - cycloneX(cyclone, cyclone.at)) >
            CONFIG.cycloneRadius
        )
          continue;
        this.cycloneTriggered.add(cyclone.id);
        this.spinTimer = CONFIG.cycloneSpin;
        this.cycloneHitTimer = CONFIG.cycloneSpin;
        this.events.push('cyclone');
      }
    }
    if (this.spinTimer > 0)
      this.playerX +=
        Math.sign(this.playerX || 1) * (this.offRoad ? 4 : 1.5) * dt;
    if (this.offRoad && direction === 0) {
      this.playerX += Math.sign(this.playerX) * CONFIG.offRoadDrift * dt;
    }
    if (track.active && track.blend > 0.5) {
      const width = splitRibbonGeometry(
        world,
        this.level,
        this.splitBranch,
        track.lanes * 4,
      ).width;
      const limit = width / 2 - 1.6;
      const feature = this.roadFeature;
      if (
        feature?.kind === 'flyover' &&
        Math.abs(this.playerX) > width / 2 - CONFIG.playerWidth / 2
      ) {
        this.crashFlyover();
        return;
      }
      if (feature?.kind === 'tunnel' && Math.abs(this.playerX) > limit) {
        this.playerX = Math.sign(this.playerX) * limit;
        this.offRoad = false;
        if (this.wallCooldown <= 0) {
          this.wallCooldown = CONFIG.tunnelWallCooldown;
          if (!this.demo) this.speed *= 0.96;
          if (!this.demo && this.shield <= 0) {
            this.damage = Math.min(100, this.damage + CONFIG.tunnelWallDamage);
            this.burst(this.playerX, CONFIG.playerZ, 'collision', 0xffa75d);
            this.events.push('collision');
            if (this.damage >= 100) this.explode();
          }
        }
      } else if (
        feature?.kind !== 'flyover' &&
        Math.abs(this.playerX) > limit
      ) {
        this.playerX = Math.sign(this.playerX) * limit;
        this.offRoad = false;
        if (this.collisionCooldown <= 0) {
          this.collisionCooldown = CONFIG.collisionCooldown;
          if (!this.demo) this.speed *= 0.85;
          if (!this.demo && this.shield <= 0) {
            this.damage = Math.min(100, this.damage + 8);
            this.burst(this.playerX, this.playerRoadZ, 'collision', 0xff627d);
            if (this.damage >= 100) this.explode();
          }
        }
      }
    }
    this.checkObstacles(previousWorld, world);
    if (this.status !== 'playing') return;
    if (Math.abs(this.playerX) > boundary + CONFIG.crashMargin) {
      if (this.jump) {
        this.crashRoad();
        return;
      }
      this.crashRoad();
      return;
    }
    this.checkJump(previousWorld, world, controls);
    if (this.status !== 'playing') return;
    this.checkJunction(previousWorld, world, crossingRoute);
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.shotCooldown = Math.max(0, this.shotCooldown - dt);
    this.rearWarning = Math.max(0, this.rearWarning - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.bonusTimer = Math.max(0, this.bonusTimer - dt);
    this.enemyTimer -= dt;
    if (this.enemyTimer <= 0) {
      this.spawnEnemy();
      this.enemyTimer =
        (CONFIG.enemySpawn / this.levelConfig.enemyFactor +
          (this.random() - 0.5) * 1.2) /
        (1 + this.enemyPressure * 0.65);
    }
    if (this.pickupNext !== Infinity && this.elapsed >= this.pickupNext) {
      const schedule = this.scheduledPickups;
      const item = schedule[this.pickupIndex];
      if (item) this.spawnPickup(item.kind);
      this.pickupNext = schedule[this.pickupIndex]?.time ?? Infinity;
    }
    const turbo = this.turbo?.[this.turboIndex];
    if (turbo && this.elapsed >= this.turboNext) {
      const missed = this.elapsed > this.turboNext + 2;
      this.turboIndex++;
      this.turboNext = this.turbo?.[this.turboIndex]?.time ?? Infinity;
      if (!missed) this.spawnPickup('turbo');
    }
    this.checkBonuses();
    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      const previousZ = enemy.z;
      enemy.z += travel - enemy.speed * dt * timeScale * RACE_WORLD_PACE;
      this.enemyRoadPosition(enemy);
      enemy.timer -= dt;
      enemy.fireTimer -= dt;
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.timer <= 0) {
        enemy.target =
          enemy.x +
          (this.random() - 0.5) * roadWidth(this.distance - enemy.z) * 0.6;
        enemy.timer = 1.5 + this.random() * 2;
      }
      const enemyEdge = this.enemyLaneLimit(enemy);
      enemy.target = clamp(enemy.target, -enemyEdge, enemyEdge);
      const enemyDirection = clamp((enemy.target - enemy.x) / 2, -1, 1);
      enemy.steering = approach(
        enemy.steering,
        enemyDirection,
        CONFIG.enemySteerResponse * dt,
      );
      enemy.x = approach(
        enemy.x,
        enemy.target,
        CONFIG.enemyLateralSpeed * Math.abs(enemy.steering) * dt,
      );
      enemy.x = clamp(enemy.x, -enemyEdge, enemyEdge);
      if (enemy.fromBehind ? enemy.z < 0 || enemy.z > 32 : enemy.z > 22)
        enemy.active = false;
      if (
        enemy.active &&
        enemy.fireTimer <= 0 &&
        !this.jump &&
        (enemy.fromBehind
          ? enemy.z > this.playerRoadZ + 3 && enemy.z < 22
          : enemy.z < this.playerRoadZ - 5 &&
            enemy.z > -CONFIG.enemyFrontFireRange) &&
        (this.enemyTrack(enemy).blend < 0.5 || this.enemyOnPlayerRoad(enemy))
      ) {
        this.fireEnemy(enemy);
      }
      if (
        enemy.active &&
        this.afterburner &&
        this.enemyAtPlayerHeight(enemy) &&
        Math.abs(this.enemyLaneDifference(enemy)) <
          this.afterburnerWidth + CONFIG.enemyWidth / 2 &&
        Math.min(previousZ, enemy.z) <=
          this.playerRoadZ + this.afterburnerLength + 1.5 &&
        Math.max(previousZ, enemy.z) >= this.playerRoadZ + 1.2
      ) {
        this.destroyEnemy(enemy);
      }
      if (
        enemy.active &&
        this.enemyAtPlayerHeight(enemy) &&
        Math.abs(this.enemyLaneDifference(enemy)) < CONFIG.playerWidth + 0.05 &&
        Math.min(previousZ, enemy.z) <=
          this.playerRoadZ + CONFIG.playerLength &&
        Math.max(previousZ, enemy.z) >= this.playerRoadZ - CONFIG.playerLength
      ) {
        this.collide(enemy);
      }
    }
    if (this.status !== 'playing') return;
    const enemyShotStarts = new Map<EnemyBullet, { x: number; z: number }>();
    for (const bullet of this.enemyBullets) {
      if (!bullet.active) continue;
      enemyShotStarts.set(bullet, { x: bullet.x, z: bullet.z });
      bullet.age += dt;
      if (bullet.kind === 'mine') {
        bullet.z += travel;
        bullet.vx = 0;
        bullet.vz = 0;
      } else {
        if (bullet.kind === 'missile') {
          const position = this.enemyShotPosition(bullet);
          const player = roadPoint(
            this.distance - this.playerRoadZ,
            this.distance - CONFIG.playerZ,
            this.levelConfig.bend,
            this.level,
            this.playerX + this.playerOffset,
          );
          const target = clamp(
            (player.x - position.x) * 0.8,
            -CONFIG.enemyMissileLateralSpeed,
            CONFIG.enemyMissileLateralSpeed,
          );
          bullet.vx = approach(
            bullet.vx,
            target,
            CONFIG.enemyMissileTurnRate * dt,
          );
        }
        bullet.x += bullet.vx * dt;
        bullet.z += bullet.vz * dt;
      }
      if (bullet.z < -85 || bullet.z > 28) bullet.active = false;
      if (bullet.kind === 'missile' && bullet.age > CONFIG.enemyMissileLifetime)
        bullet.active = false;
    }
    if (this.status !== 'playing') return;
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      const previousZ = bullet.z;
      const previousX = bullet.x;
      bullet.z -= CONFIG.projectileSpeed * RACE_WORLD_PACE * dt;
      bullet.x += bullet.vx * RACE_WORLD_PACE * dt;
      if (bullet.z < -85) bullet.active = false;
      const reference = this.distance - CONFIG.playerZ;
      const center = roadCenter(reference, this.levelConfig.bend, this.level);
      const shotStart = projectilePosition(
        { ...bullet, x: previousX, z: previousZ },
        center,
      );
      const shotEnd = projectilePosition(bullet, center);
      for (const enemyShot of this.enemyBullets) {
        if (!bullet.active || !enemyShot.active) continue;
        const previous = enemyShotStarts.get(enemyShot);
        if (!previous) continue;
        if (
          bullet.launch &&
          enemyShot.kind !== 'mine' &&
          enemyShot.launch &&
          Math.abs(bullet.launch.height - enemyShot.launch.height) > 1.5
        )
          continue;
        if (
          enemyShot.branch !== undefined &&
          enemyShot.branch !== 0 &&
          enemyShot.branch !== this.splitBranch
        ) {
          const world = this.distance - enemyShot.z;
          const track = splitProfile(
            world,
            this.level,
            enemyShot.branch,
            this.environment,
          );
          if (Math.abs(track.height - this.track.height) > 1.5) continue;
        }
        const position = (x: number, z: number) => {
          if (enemyShot.kind !== 'mine')
            return this.enemyShotPosition({ ...enemyShot, x, z });
          const world = this.distance - z;
          const branch = enemyShot.branch ?? this.splitBranch;
          const track = splitProfile(
            world,
            this.level,
            branch,
            this.environment,
          );
          const offset = track.active
            ? splitRibbonGeometry(world, this.level, branch, track.lanes * 4)
                .offset
            : 0;
          return roadPoint(
            world,
            reference,
            this.levelConfig.bend,
            this.level,
            x + offset,
          );
        };
        const start = position(previous.x, previous.z);
        const end = position(enemyShot.x, enemyShot.z);
        if (
          bullet.launch &&
          enemyShot.kind === 'mine' &&
          Math.abs(
            bullet.launch.height -
              splitProfile(
                this.distance - enemyShot.z,
                this.level,
                enemyShot.branch ?? this.splitBranch,
                this.environment,
              ).height,
          ) > 1.5
        )
          continue;
        if (
          !projectileHitsBox(
            shotStart,
            shotEnd,
            start,
            end,
            0,
            enemyShot.kind === 'mine' ? 0.9 : 0.65,
            enemyShot.kind === 'mine' ? 0.9 : 0.8,
          )
        )
          continue;
        bullet.active = false;
        enemyShot.active = false;
        this.burst(
          enemyShot.x,
          enemyShot.z,
          enemyShot.kind === 'mine' ? 'explosion' : 'collision',
          enemyShot.kind === 'mine' ? 0xff9b3d : 0xffcf70,
          enemyShot.branch,
        );
      }
      for (const enemy of this.enemies) {
        if (!bullet.active || !enemy.active) continue;
        if (
          !this.enemyAtPlayerHeight(
            enemy,
            bullet.launch?.height ?? this.track.height,
          )
        )
          continue;
        const world = this.distance - enemy.z;
        const track = this.enemyTrack(enemy);
        const enemyPoint = roadPoint(
          world,
          reference,
          this.levelConfig.bend,
          this.level,
          enemy.x +
            (track.active
              ? splitRibbonGeometry(
                  world,
                  this.level,
                  enemy.branch ?? this.splitBranch,
                  track.lanes * 4,
                ).offset
              : 0),
        );
        const previousWorld =
          world - enemy.speed * dt * timeScale * RACE_WORLD_PACE;
        const previousTrack = splitProfile(
          previousWorld,
          this.level,
          enemy.branch ?? this.splitBranch,
        );
        const previousEnemy = roadPoint(
          previousWorld,
          reference,
          this.levelConfig.bend,
          this.level,
          enemy.x +
            (previousTrack.active
              ? splitRibbonGeometry(
                  previousWorld,
                  this.level,
                  enemy.branch ?? this.splitBranch,
                  previousTrack.lanes * 4,
                ).offset
              : 0),
        );
        if (
          projectileHitsEnemy(
            projectilePosition(
              { ...bullet, x: previousX, z: previousZ },
              center,
            ),
            projectilePosition(bullet, center),
            previousEnemy,
            {
              ...enemyPoint,
              heading:
                enemyPoint.heading +
                splitHeading(
                  world,
                  this.level,
                  enemy.branch ?? this.splitBranch,
                ),
            },
          )
        ) {
          bullet.active = false;
          this.hitEnemy(enemy);
        }
      }
    }
    for (const bullet of this.enemyBullets) {
      if (!bullet.active) continue;
      const previous = enemyShotStarts.get(bullet);
      if (
        !previous ||
        !this.enemyShotAtPlayerHeight(bullet) ||
        Math.abs(this.enemyBulletLaneDifference(bullet)) >=
          (bullet.kind === 'mine' ? 1.3 : 1.05) ||
        Math.min(previous.z, bullet.z) > this.playerRoadZ + 1.2 ||
        Math.max(previous.z, bullet.z) < this.playerRoadZ - 1.2
      )
        continue;
      bullet.active = false;
      this.hitByEnemyShot(bullet.kind);
    }
    if (this.status !== 'playing') return;
    for (const pickup of this.pickups) {
      if (!pickup.active) continue;
      const previousZ = pickup.z;
      pickup.z += travel;
      const pickupWorld = this.distance - pickup.z;
      const pickupTrack = splitProfile(
        pickupWorld,
        this.level,
        this.splitBranch,
        this.environment,
      );
      if (pickupTrack.active && pickup.kind !== 'turbo') {
        const width = splitRibbonGeometry(
          pickupWorld,
          this.level,
          this.splitBranch,
          pickupTrack.lanes * 4,
        ).width;
        const limit = Math.max(0, width / 2 - 1.3);
        pickup.x = clamp(pickup.x, -limit, limit);
      }
      if (
        this.demo &&
        pickup.breaker &&
        previousZ <= this.playerRoadZ + CONFIG.pickupCollectionWindow &&
        pickup.z >= this.playerRoadZ - CONFIG.pickupCollectionWindow
      )
        this.playerX = pickup.x;
      if (
        pickup.active &&
        Math.abs(pickup.x - this.playerX) < 1.8 &&
        previousZ <= this.playerRoadZ + CONFIG.pickupCollectionWindow &&
        pickup.z >= this.playerRoadZ - CONFIG.pickupCollectionWindow
      ) {
        pickup.active = false;
        if (
          (pickup.kind === 'fire' ||
            (pickup.kind === 'ammo' && pickup.ammoKind !== 'mine')) &&
          !pickup.encountered
        ) {
          this.fireEncountered++;
          pickup.encountered = true;
        }
        this.collect(pickup.kind, pickup.ammoKind, pickup.breaker);
        pickup.encountered = false;
      } else if (
        pickup.active &&
        pickup.kind === 'fire' &&
        !pickup.encountered &&
        pickup.z > this.playerRoadZ + CONFIG.pickupCollectionWindow
      ) {
        pickup.encountered = true;
        this.fireEncountered++;
        this.updateFirePower();
      }
      if (pickup.z > 22) {
        pickup.active = false;
        pickup.encountered = false;
      }
    }
    if (controls.shoot && this.fireCooldown <= 0) this.shoot();
    this.updateBursts(dt);
    if (this.status === 'playing' && this.elapsed >= CONFIG.duration) {
      this.completeLevel();
    }
  }

  private spawnEnemy(): void {
    if (
      this.enemies.filter((item) => item.active).length >=
      enemyLimit(this.level)
    )
      return;
    const enemy = this.enemies.find((item) => !item.active);
    if (!enemy) return;
    const fromBehind =
      this.spawnIndex >= 2 &&
      this.spawnIndex - this.lastRearSpawn >= 3 &&
      (this.random() < 0.3 ||
        (this.lastRearSpawn < 0 && this.spawnIndex >= 3) ||
        this.spawnIndex - this.lastRearSpawn >= 5);
    if (fromBehind) this.lastRearSpawn = this.spawnIndex;
    const z = fromBehind ? 28 : -67 - this.random() * 8;
    const width = roadWidth(this.distance - z);
    let laneIndex = Math.min(3, Math.floor(this.random() * 4));
    if (laneIndex === this.lastEnemyLane) laneIndex = (laneIndex + 1) % 4;
    this.lastEnemyLane = laneIndex;
    const lane = fromBehind
      ? clamp(
          Math.round(this.playerX / 4) * 4 + (this.random() > 0.5 ? 2 : -2),
          -width / 2 + 1.5,
          width / 2 - 1.5,
        )
      : ((laneIndex - 1.5) * width) / 4;
    const offset = (this.random() - 0.5) * 1.3;
    enemy.active = true;
    enemy.x = lane + offset;
    enemy.target = lane + offset;
    enemy.z = z;
    enemy.speed = fromBehind
      ? CONFIG.baseSpeed + CONFIG.enemyRearSpeed
      : CONFIG.enemyMinSpeed +
        this.random() * (CONFIG.enemyMaxSpeed - CONFIG.enemyMinSpeed);
    if (!this.enemyVariants.length) {
      this.enemyVariants = [0, 1, 2];
      for (let i = this.enemyVariants.length - 1; i > 0; i--) {
        const j = Math.min(i, Math.floor(this.random() * (i + 1)));
        [this.enemyVariants[i], this.enemyVariants[j]] = [
          this.enemyVariants[j]!,
          this.enemyVariants[i]!,
        ];
      }
    }
    enemy.variant = this.enemyVariants.pop()!;
    enemy.maxHealth = CONFIG.enemyHealth[enemy.variant] ?? 1;
    enemy.health = enemy.maxHealth;
    enemy.hitFlash = 0;
    enemy.timer = 1 + this.random() * 2;
    enemy.fromBehind = fromBehind;
    enemy.fireTimer = fromBehind
      ? 0.2
      : (1.1 + this.random() * 0.8) / (1 + this.enemyPressure * 0.75);
    enemy.flash = 0;
    enemy.steering = 0;
    enemy.branch = undefined;
    this.enemyRibbonWidth.delete(enemy);
    this.enemyRoadPosition(enemy);
    this.spawnIndex++;
  }

  private fireEnemy(enemy: Enemy): void {
    const bullet = this.enemyBullets.find((item) => !item.active);
    if (!bullet) return;
    const direction = enemy.z > this.playerRoadZ ? -1 : 1;
    const distance = Math.max(6, Math.abs(this.playerRoadZ - enemy.z));
    bullet.active = true;
    bullet.kind = enemyAmmoKind(enemy.variant);
    bullet.branch = enemy.branch ?? this.splitBranch;
    this.lastEnemyFire = bullet.kind;
    bullet.age = 0;
    bullet.x = enemy.x;
    bullet.z = enemy.z + (bullet.kind === 'mine' ? 1.8 : direction * 1.8);
    if (bullet.kind === 'mine') {
      delete bullet.launch;
      bullet.vx = 0;
      bullet.vz = 0;
    } else {
      bullet.launch = this.launchProjectile(
        bullet.x,
        bullet.z,
        enemy.branch ?? this.splitBranch,
      );
      const speed =
        bullet.kind === 'missile'
          ? CONFIG.enemyMissileSpeed
          : CONFIG.enemyProjectileSpeed;
      const relative =
        bullet.kind === 'bullet'
          ? clamp(
              (this.speed * this.effectiveSpeedMultiplier - enemy.speed) *
                RACE_WORLD_PACE,
              -speed * RACE_WORLD_PACE * CONFIG.enemyProjectileRelativeCap,
              speed * RACE_WORLD_PACE * CONFIG.enemyProjectileRelativeCap,
            )
          : 0;
      bullet.vz = direction * speed * RACE_WORLD_PACE + relative;
      bullet.vx =
        bullet.kind === 'missile'
          ? 0
          : clamp(
              ((this.playerX - enemy.x) / distance) * Math.abs(bullet.vz),
              -9,
              9,
            );
    }
    enemy.fireTimer =
      (CONFIG.enemyFireCooldown / this.levelConfig.enemyFactor +
        this.random() * 0.8) /
      (1 + this.enemyPressure * 0.75);
    enemy.flash = 0.15;
    if (enemy.fromBehind) this.rearWarning = 0.8;
    this.events.push('enemy-shoot');
  }

  private hitByEnemyShot(kind: EnemyAmmoKind): void {
    if (this.demo) return;
    if (this.shotCooldown > 0 || this.shield > 0) return;
    this.shotCooldown = 0.4;
    this.damage = Math.min(100, this.damage + CONFIG.enemyAmmoDamage[kind]);
    this.loseGears(impactGearLoss(CONFIG.enemyAmmoDamage[kind]));
    this.burst(
      this.playerX,
      CONFIG.playerZ,
      kind === 'mine' ? 'explosion' : 'collision',
      kind === 'mine' ? 0xff9b3d : 0xff627d,
    );
    this.events.push('collision');
    if (this.damage >= 100) {
      this.explode();
    }
  }

  private enemyBulletLaneDifference(bullet: EnemyBullet): number {
    if (bullet.kind === 'mine' && bullet.branch !== undefined) {
      const world = this.distance - bullet.z;
      const track = splitProfile(
        world,
        this.level,
        bullet.branch,
        this.environment,
      );
      const offset = track.active
        ? splitRibbonGeometry(world, this.level, bullet.branch, track.lanes * 4)
            .offset
        : 0;
      return bullet.x + offset - this.playerX - this.playerOffset;
    }
    const position = this.enemyShotPosition(bullet);
    const player = roadPoint(
      this.distance - bullet.z,
      this.distance - CONFIG.playerZ,
      this.levelConfig.bend,
      this.level,
      this.playerX + this.playerOffset,
    );
    return position.x - player.x;
  }

  private enemyShotAtPlayerHeight(bullet: EnemyBullet): boolean {
    if (!bullet.branch || bullet.branch === this.splitBranch) return true;
    const world = this.distance - bullet.z;
    const track = splitProfile(
      world,
      this.level,
      bullet.branch,
      this.environment,
    );
    const height = track.height;
    return Math.abs(height - this.track.height) <= 1.5;
  }

  private spawnPickup(kind?: PickupKind): void {
    const pickup = this.availablePickup();
    if (!pickup) return;
    const kinds: PickupKind[] = [
      'speed',
      'fire',
      'speed',
      'speed',
      'fire',
      'speed',
      'fire',
      'speed',
    ];
    pickup.active = true;
    pickup.encountered = false;
    pickup.kind = kind ?? kinds[this.pickupIndex % kinds.length] ?? 'fire';
    if (pickup.kind === 'turbo') pickup.x = 0;
    else {
      const lanes =
        pickup.kind === 'shield' || pickup.kind === 'health'
          ? [-2, 0, 2]
          : pickup.kind === 'speed'
            ? [-2, 2]
            : [-5, -2, 2, 5];
      let lane = Math.min(
        lanes.length - 1,
        Math.floor(this.random() * lanes.length),
      );
      if (lanes[lane] === this.lastPickupLane) lane = (lane + 1) % lanes.length;
      pickup.x = lanes[lane]!;
    }
    this.lastPickupLane = pickup.x;
    pickup.z =
      pickup.kind === 'turbo'
        ? -CONFIG.pickupSpawnLead - CONFIG.pickupCollectionWindow
        : -CONFIG.pickupSpawnLead;
    if (pickup.kind !== 'turbo') this.pickupIndex++;
  }

  private destroyEnemy(enemy: Enemy): void {
    if (!enemy.active) return;
    enemy.active = false;
    enemy.health = 0;
    enemy.hitFlash = 0;
    this.enemyKills++;
    this.bonusScore += CONFIG.enemyScore;
    this.burst(enemy.x, enemy.z, 'enemy', 0xffa437, enemy.branch);
    this.events.push('enemy');
    if (this.enemyKills !== 1) {
      if (this.enemyKills % 3 !== 0) return;
      const opportunity = this.enemyKills / 3;
      if (Math.floor(opportunity * 0.7) === Math.floor((opportunity - 1) * 0.7))
        return;
    }
    const ammoKind = enemyAmmoKind(enemy.variant);
    if (ammoKind === 'mine') return;
    const pickup = this.availablePickup();
    if (!pickup) return;
    pickup.active = true;
    pickup.kind = 'ammo';
    pickup.ammoKind = ammoKind;
    pickup.x = enemy.x;
    pickup.z = enemy.z;
    pickup.encountered = false;
    this.events.push('ammo-drop');
  }

  private hitEnemy(enemy: Enemy): void {
    if (!enemy.active) return;
    enemy.health = Math.max(0, enemy.health - 1);
    enemy.hitFlash = 0.18;
    if (enemy.health === 0) this.destroyEnemy(enemy);
  }

  private checkBonuses(): void {
    for (const zone of WIDE_ZONES.slice(0, 2)) {
      const world = this.distance - CONFIG.playerZ;
      if (this.bonusSpawned.has(zone.at) || Math.abs(world - zone.at) > 20)
        continue;
      if (
        Math.sign(this.playerX) !== zone.side ||
        Math.abs(this.playerX) < roadWidth(world) / 2 - 2
      )
        continue;
      this.bonusSpawned.add(zone.at);
      this.bonusScore += CONFIG.bonusPickupScore;
      this.bonusTimer = 1.5;
    }
  }

  private checkJunction(
    previousWorld: number,
    world: number,
    route?: 'branch' | 'main',
  ): void {
    const junction = junctionSchedule(this.level).find(
      (item) =>
        previousWorld < item.at &&
        world >= item.at &&
        !this.passedJunctions.has(item.at),
    );
    if (!junction) return;
    this.passedJunctions.add(junction.at);
    const feature = scheduledFeature(world, this.level);
    if (
      feature &&
      world >= feature.zone.at - SPLIT_TRANSITION &&
      world <= feature.zone.at + feature.zone.length + SPLIT_TRANSITION
    )
      return;
    const branch =
      (route ?? junctionRoute(junction, this.playerX)) === 'branch';
    const environment = branch ? junction.branch : junction.main;
    if (
      feature &&
      world < feature.zone.at - SPLIT_TRANSITION &&
      environment !== feature.environment &&
      this.environment === feature.environment
    )
      return;
    if (environment !== this.environment) {
      this.environment = environment;
      if (this.featureZone) this.featureJunctionOverride = true;
      this.events.push('world');
    }
  }

  private syncFeatureWorld(world: number): void {
    const feature = scheduledFeature(world, this.level);
    if (feature) {
      const window = featureWindow(this.level, feature.zone);
      if (this.featureZone !== feature.zone.id) {
        const previous = splitSchedule(this.level).find(
          (zone) => zone.id === this.featureZone,
        );
        const adjacent =
          previous &&
          featureWindow(this.level, previous).end >= window.start - 1;
        if (!this.featureZone || !adjacent)
          this.featurePreviousEnvironment = this.environment;
        this.featureZone = feature.zone.id;
        this.featureJunctionOverride = false;
      }
      if (
        world >= feature.zone.at - SPLIT_TRANSITION &&
        world <= feature.zone.at + feature.zone.length + SPLIT_TRANSITION &&
        this.environment !== feature.environment
      ) {
        this.environment = feature.environment;
        this.featureJunctionOverride = false;
        this.events.push('world');
      }
      if (
        world >= feature.zone.at + feature.zone.length + SPLIT_TRANSITION &&
        !this.featureJunctionOverride &&
        this.environment !== this.featurePreviousEnvironment
      ) {
        this.environment = this.featurePreviousEnvironment;
        this.events.push('world');
      }
    } else if (this.featureZone) {
      this.featureZone = 0;
      if (
        !this.featureJunctionOverride &&
        this.environment !== this.featurePreviousEnvironment
      ) {
        this.environment = this.featurePreviousEnvironment;
        this.events.push('world');
      }
      this.featureJunctionOverride = false;
    }
  }

  private collide(enemy: Enemy): void {
    if (this.demo) return;
    if (this.collisionCooldown > 0) return;
    enemy.target = enemy.x < this.playerX ? -4.8 : 4.8;
    enemy.timer = 1.5;
    enemy.z += enemy.fromBehind || enemy.z > CONFIG.playerZ ? 2 : -2;
    this.collisionCooldown = CONFIG.collisionCooldown;
    if (this.shield > 0) return;
    const amount = Math.floor(
      CONFIG.collisionDamage[0] +
        this.random() *
          (CONFIG.collisionDamage[1] - CONFIG.collisionDamage[0] + 1),
    );
    this.damage = Math.min(100, this.damage + amount);
    this.loseGears(impactGearLoss(amount));
    this.burst(this.playerX, CONFIG.playerZ, 'collision', 0xff627d);
    this.events.push('collision');
    if (this.damage >= 100) {
      this.explode();
    }
  }

  private checkObstacles(previousWorld: number, world: number): void {
    if (this.demo) return;
    if (this.jump || this.collisionCooldown > 0) return;
    for (const obstacle of this.levelObstacles) {
      if (
        this.hitObstacles.has(obstacle.id) ||
        previousWorld > obstacle.at + 1.5 ||
        world < obstacle.at - 1.5
      )
        continue;
      const offset = obstacle.kind === 'hay' ? 0.4 : 1;
      const x = obstacle.side * (roadWidth(obstacle.at) / 2 + offset);
      if (Math.abs(this.playerX - x) > (obstacle.kind === 'hay' ? 1.4 : 1.2))
        continue;
      this.hitObstacles.add(obstacle.id);
      this.collisionCooldown = CONFIG.collisionCooldown;
      this.playerX -= obstacle.side * 0.8;
      this.speed *= 0.8;
      if (this.shield > 0) continue;
      const impact =
        obstacle.kind === 'hay' ? 12 : obstacle.kind === 'signal' ? 18 : 16;
      this.loseGears(impactGearLoss(impact));
      this.damage = Math.min(100, this.damage + impact);
      this.burst(this.playerX, CONFIG.playerZ, 'collision', 0xffb84d);
      this.events.push('obstacle');
      if (this.damage >= 100) this.explode();
      return;
    }
  }

  private explode(): void {
    if (this.demo) return;
    if (this.status === 'over') return;
    this.status = 'over';
    this.explosionTimer = 1.2;
    this.burst(this.playerX, CONFIG.playerZ, 'explosion', 0xff793e);
    this.events.push('over');
  }

  private checkJump(
    previousWorld: number,
    world: number,
    controls: Controls,
  ): void {
    if (this.jump) {
      this.jump.progress = clamp(
        (world - this.jump.at) / this.jump.length,
        0,
        1,
      );
      if (world >= this.jump.at + this.jump.length) {
        this.land(this.jump.surface, world, landingLength(this.jump.surface));
        this.jump = undefined;
      } else if (!controls.accelerate || controls.brake) this.failJump();
      return;
    }
    const jump = this.levelJumps.find(
      (item) =>
        previousWorld < item.at &&
        world >= item.at &&
        !this.passedJumps.has(item.id),
    );
    if (!jump) return;
    this.passedJumps.add(jump.id);
    if (this.demo) {
      this.speedMultiplier = Math.max(this.speedMultiplier, jump.required);
      this.speed = Math.max(this.speed, CONFIG.jumpTakeoffSpeed);
    }
    if (
      (this.turboPower < 0.5 &&
        (this.speedMultiplier < jump.required ||
          this.speed < CONFIG.jumpTakeoffSpeed)) ||
      !controls.accelerate ||
      controls.brake
    ) {
      this.failJump(jump);
      return;
    }
    this.jump = {
      id: jump.id,
      at: world,
      length: jump.length,
      progress: 0,
      surface: jump.surface ?? 'gravel',
    };
  }

  private failJump(jump?: Jump): void {
    if (this.status === 'over') return;
    if (
      splitProfile(this.distance - CONFIG.playerZ, this.level, this.splitBranch)
        .active
    ) {
      this.landing = undefined;
      this.jump = undefined;
      this.speed *= 0.8;
      this.events.push('landing');
      return;
    }
    const surface = this.jump?.surface ?? jump?.surface ?? 'gravel';
    const world = this.distance - CONFIG.playerZ;
    const length = landingLength(surface);
    const id = this.jump?.id ?? jump?.id;
    if (id !== undefined) {
      const original = this.jump?.length ?? jump?.length ?? length;
      const progress = this.jump ? Math.max(0, world - this.jump.at) : 0;
      this.jumpLengths.set(id, Math.min(original, progress + length));
    }
    this.land(surface, world, length);
    this.jump = undefined;
  }

  private land(surface: LandingSurface, world: number, length: number): void {
    this.landing = { surface, start: world, length, age: 0 };
    this.crashReason = undefined;
    this.fallTimer = 0;
    this.events.push('landing');
  }

  private crashRoad(): void {
    if (this.demo) {
      this.playerX = 0;
      this.offRoad = false;
      return;
    }
    this.crashes++;
    this.crashReason = 'road';
    this.turboRemaining = 0;
    this.turboPower = 0;
    this.damage = Math.min(100, this.damage + 20);
    this.burst(this.playerX, CONFIG.playerZ, 'explosion', 0xff7439);
    this.events.push('crash');
    if (this.damage >= 100) {
      this.explode();
      return;
    }
    this.loseGears(impactGearLoss(20));
    if (!this.firePowerLocked) {
      this.fireMultiplier = Math.max(1, this.fireMultiplier / 2);
      if (this.fireTracked) {
        const keep = Math.max(0, Math.log2(this.fireMultiplier));
        this.fireBoosts = keep ? this.fireBoosts.slice(-keep) : [];
        this.updateFirePower();
      }
    }
    this.playerX = 0;
    this.steering = 0;
    this.steeringVelocity = 0;
    this.assistVelocity = 0;
    this.accelerationTime = 0;
    this.offRoad = false;
    this.respawnTimer = CONFIG.respawnDuration;
    this.collisionCooldown = 1.5;
    this.jump = undefined;
    this.landing = undefined;
  }

  private crashFlyover(): void {
    if (this.demo) {
      this.playerX = 0;
      this.offRoad = false;
      return;
    }
    this.crashes++;
    this.crashReason = 'flyover';
    this.fallSide =
      this.playerX < 0
        ? -1
        : this.playerX > 0
          ? 1
          : this.steeringVelocity < 0
            ? -1
            : 1;
    this.turboRemaining = 0;
    this.turboPower = 0;
    this.damage = Math.min(100, this.damage + CONFIG.flyoverDamage);
    this.fallTimer = CONFIG.flyoverFallDuration;
    this.fallStartHeight = 0;
    this.respawnTimer = CONFIG.flyoverFallDuration + 0.2;
    this.collisionCooldown = 1.5;
    this.wallCooldown = 0;
    this.jump = undefined;
    this.landing = undefined;
    this.events.push('crash');
    if (this.damage >= 100) {
      this.status = 'over';
      this.explosionTimer = 0;
      return;
    }
    this.loseGears(impactGearLoss(CONFIG.flyoverDamage));
    if (!this.firePowerLocked) {
      this.fireMultiplier = Math.max(1, this.fireMultiplier / 2);
      if (this.fireTracked) {
        const keep = Math.max(0, Math.log2(this.fireMultiplier));
        this.fireBoosts = keep ? this.fireBoosts.slice(-keep) : [];
        this.updateFirePower();
      }
    }
  }

  private updateBursts(dt: number): void {
    for (const burst of this.bursts) burst.age += dt;
    this.bursts = this.bursts.filter(
      (burst) => burst.age < (burst.kind === 'explosion' ? 2.2 : 1.6),
    );
  }

  private collect(
    kind: PickupKind,
    ammoKind?: EnemyAmmoKind,
    breaker = false,
  ): void {
    if (kind === 'ammo' && ammoKind === 'mine') {
      this.hitByEnemyShot('mine');
      return;
    }
    this.lastPickup = ammoKind ? { kind, ammoKind } : { kind };
    if (kind === 'turbo' && breaker) {
      if (
        this.breakerEntry !== undefined &&
        this.distance - CONFIG.playerZ >=
          (breakerEntry(this.level) ?? Infinity) &&
        !this.breakerAttempted
      ) {
        this.breakerAttempted = true;
        this.breakerOrigin = {
          distance: this.distance,
          elapsed: this.elapsed,
          realElapsed: this.realElapsed,
          distancePoints: this.distancePoints,
          playerX: this.playerX,
        };
        this.breaker.level = this.level;
        this.breakerTravel = 'entry';
        this.breakerTravelTime = 0;
        this.afterburner = true;
        for (const enemy of this.enemies) enemy.active = false;
        for (const bullet of this.enemyBullets) bullet.active = false;
        for (const bullet of this.bullets) bullet.active = false;
        this.burst(this.playerX, CONFIG.playerZ, 'pickup', 0xff9b36);
        this.events.push('pickup');
      }
      return;
    }
    if (kind === 'speed') this.shiftGear(1);
    if (kind === 'fire' || kind === 'ammo') {
      this.fireCollected++;
      this.fireTracked = true;
      this.fireBoosts.push(CONFIG.fireBoostDuration);
      this.updateFirePower();
    }
    if (kind === 'shield') this.shield = CONFIG.shieldDuration;
    if (kind === 'health')
      this.damage = Math.max(0, this.damage - CONFIG.healthRepair);
    if (kind === 'bonus') this.bonusTimer = 1.5;
    if (kind === 'turbo') this.turboRemaining = CONFIG.turboDuration;
    this.bonusScore +=
      kind === 'bonus' ? CONFIG.bonusPickupScore : CONFIG.pickupScore;
    const color =
      kind === 'speed'
        ? 0x58f5a1
        : kind === 'ammo'
          ? 0x55dfff
          : kind === 'turbo'
            ? 0xff8b3d
            : kind === 'fire'
              ? 0x5a8cff
              : kind === 'bonus'
                ? 0xffad36
                : kind === 'health'
                  ? 0x77ffb1
                  : 0x59dfff;
    this.burst(this.playerX, CONFIG.playerZ, 'pickup', color);
    this.events.push('pickup');
  }

  private updateFirePower(dt = 0): void {
    if (!this.fireTracked) return;
    if (dt > 0) {
      this.fireBoosts = this.fireBoosts
        .map((time) => time - dt)
        .filter((time) => time > 0);
    }
    const wasLocked = this.firePowerLocked;
    const qualified =
      this.fireCollected >= 3 && this.firePickupRate >= CONFIG.fireLockRate;
    this.firePowerLocked =
      qualified && (wasLocked || this.fireBoosts.length >= 3);
    if (wasLocked && !this.firePowerLocked && this.fireBoosts.length < 2) {
      this.fireBoosts = [CONFIG.fireBoostDuration, CONFIG.fireBoostDuration];
    }
    this.fireMultiplier = this.firePowerLocked
      ? 8
      : 2 ** Math.min(3, this.fireBoosts.length);
  }

  private availablePickup(): Pickup | undefined {
    return this.pickups.find(
      (pickup, index) =>
        !pickup.active && (!breakerLevel(this.level) || index !== 15),
    );
  }

  private updateTurbo(wallDt: number): void {
    const dt = Math.max(0, wallDt);
    const grade = hillGrade(this.distance - CONFIG.playerZ, this.level);
    this.turboRemaining = Math.max(0, this.turboRemaining - dt * (1 + 4 * Math.max(0, grade)));
    const target =
      this.turboRemaining > 0
        ? Math.min(1, this.turboRemaining / CONFIG.turboRelease)
        : 0;
    this.turboPower = approach(
      this.turboPower,
      target,
      dt / (target > this.turboPower ? CONFIG.turboRamp : CONFIG.turboRelease),
    );
  }

  private updateBreakerPickup(previous: number, world: number): void {
    const entry = breakerEntry(this.level);
    const at = breakerPickupAt(this.level);
    if (entry === undefined || at === undefined) return;
    if (this.breakerEntry === undefined && world >= entry) {
      const crossed = previous < entry;
      const sinceEntry = crossed ? (world - entry) / this.raceSpeed : 0;
      this.breakerEntry = Math.max(0, this.realElapsed - sinceEntry);
    }
    if (!this.breakerPickupSpawned && world >= entry && world < at + 8) {
      this.breakerPickupSpawned = true;
      const pickup = this.pickups[15]!;
      pickup.active = true;
      pickup.kind = 'turbo';
      pickup.breaker = true;
      pickup.x = breakerPickupLane(this.level);
      pickup.z = CONFIG.playerZ - (at - world);
      pickup.encountered = false;
    }
  }

  private shoot(): void {
    for (const offset of fireOffsets(this.fireMultiplier)) {
      const bullet = this.bullets.find((item) => !item.active);
      if (!bullet) break;
      bullet.active = true;
      bullet.x = this.playerX + offset;
      bullet.z = this.playerRoadZ - 2;
      bullet.vx = offset * 1.8;
      bullet.launch = this.launchProjectile(bullet.x, bullet.z);
    }
    this.fireCooldown = CONFIG.fireCooldown;
    this.events.push('shoot');
  }

  private burst(
    x: number,
    z: number,
    kind: Burst['kind'],
    color: number,
    branch?: number,
  ): void {
    this.bursts.push({
      x,
      z,
      kind,
      age: 0,
      color,
      ...(branch === undefined ? {} : { branch }),
    });
  }

  private launchProjectile(
    x: number,
    z: number,
    branch = this.splitBranch,
  ): ProjectileLaunch {
    const reference = this.distance - CONFIG.playerZ;
    const world = this.distance - z;
    const track = splitProfile(world, this.level, branch, this.environment);
    const offset = track.active
      ? splitRibbonGeometry(world, this.level, branch, track.lanes * 4).offset
      : 0;
    const point = roadPoint(
      world,
      reference,
      this.levelConfig.bend,
      this.level,
      x + offset,
    );
    const center = roadPoint(
      reference,
      reference,
      this.levelConfig.bend,
      this.level,
    );
    return {
      x: point.x - center.x,
      z: point.z,
      lane: x,
      distance: z,
      height: track.height,
      center: center.x,
    };
  }

  private shiftGear(direction: number): void {
    const current = speedGear(this.speedMultiplier);
    const next = Math.max(
      0,
      Math.min(SPEED_GEARS.length - 1, current + direction),
    );
    this.speedMultiplier = gearMultiplier(next);
    this.gearTime = 0;
  }

  private loseGears(amount: number): void {
    this.shiftGear(-amount);
    if (this.speedMultiplier === 1)
      this.speed = Math.max(CONFIG.brakingSpeed, this.speed * 0.8);
  }
}
