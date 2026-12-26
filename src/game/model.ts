import {
  CONFIG,
  LEVELS,
  LANDING_SURFACES,
  RACE_DISTANCE,
  RACE_PACE,
  obstacleSchedule,
  enemyAmmoKind,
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
  turboSchedule,
  junctionSchedule,
  junctionTransition,
  junctionRoute,
  playerBoundary,
  roadCurvature,
  roadCenter,
  roadPoint,
  roadEdge,
  roadWidth,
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

export interface Controls {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  shoot: boolean;
}

export interface Enemy {
  active: boolean;
  x: number;
  z: number;
  speed: number;
  variant: number;
  target: number;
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
  const cosine = Math.cos(enemyEnd.heading);
  const sine = Math.sin(enemyEnd.heading);
  const local = (
    point: { x: number; z: number },
    enemy: { x: number; z: number },
  ) => {
    const x = point.x - enemy.x;
    const z = point.z - enemy.z;
    return { x: x * cosine - z * sine, z: x * sine + z * cosine };
  };
  const a = local(start, enemyStart);
  const b = local(end, enemyEnd);
  let enter = 0;
  let exit = 1;
  for (const [axis, half] of [
    ['x', CONFIG.enemyWidth / 2 + 0.45],
    ['z', CONFIG.enemyLength / 2 + 0.65],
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
}

export interface Burst {
  x: number;
  z: number;
  kind: 'enemy' | 'pickup' | 'collision' | 'finish' | 'explosion';
  age: number;
  color: number;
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

export class GameModel {
  status: GameStatus = 'ready';
  level = 1;
  bankedScore = 0;
  elapsed = 0;
  realElapsed = 0;
  distance = 0;
  speed: number = CONFIG.baseSpeed;
  playerX = 0;
  steering = 0;
  damage = 0;
  bonusScore = 0;
  distancePoints = 0;
  accelerationTime = 0;
  speedMultiplier = 1;
  turboRemaining = 0;
  lastPickup: { kind: PickupKind; ammoKind?: EnemyAmmoKind } | undefined;
  pickupNotice = 0;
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
  crashReason: 'road' | 'jump' | undefined;
  fallTimer = 0;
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
  afterburner = false;
  private readonly snowTriggered = new Set<number>();
  private readonly passedJumps = new Set<number>();
  private readonly jumpLengths = new Map<number, number>();
  private readonly passedJunctions = new Set<number>();
  private readonly bonusSpawned = new Set<number>();
  private readonly hitObstacles = new Set<number>();
  splitBranch: number = 1;
  private splitChoice = 0;
  events: GameEvent[] = [];
  lastEnemyFire: EnemyAmmoKind | undefined;
  bursts: Burst[] = [];
  enemies: Enemy[] = Array.from({ length: 10 }, () => ({
    active: false,
    x: 0,
    z: 0,
    speed: 0,
    variant: 0,
    target: 0,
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
  enemyBullets: EnemyBullet[] = Array.from({ length: 32 }, () => ({
    active: false,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    kind: 'bullet',
    age: 0,
  }));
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

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  get score(): number {
    return this.bankedScore + this.levelScore;
  }

  get levelScore(): number {
    return this.bonusScore + Math.floor(this.distancePoints);
  }

  get afterburnerLength(): number {
    if (this.turboActive) return CONFIG.turboAfterburnerLength;
    return (
      CONFIG.afterburnerBaseLength +
      (this.speedMultiplier - 1) * CONFIG.afterburnerLengthStep
    );
  }

  get afterburnerWidth(): number {
    if (this.turboActive) return CONFIG.turboAfterburnerWidth;
    return (
      CONFIG.afterburnerBaseWidth +
      (this.speedMultiplier - 1) * CONFIG.afterburnerWidthStep
    );
  }

  get levelConfig(): LevelDefinition {
    return LEVELS[this.level - 1] ?? LEVELS[0]!;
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
    );
  }

  get upcomingSplit(): ReturnType<typeof splitSchedule>[number] | undefined {
    const world = this.distance - CONFIG.playerZ;
    return splitSchedule(this.level).find(
      (zone) =>
        zone.at > world && zone.at - world < Math.max(120, this.raceSpeed * 5),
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

  get spinAngle(): number {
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
    if (this.turboActive)
      return CONFIG.baseSpeed * CONFIG.turboMultiplier * CONFIG.worldPace;
    return Math.max(10, this.speed * this.speedMultiplier * CONFIG.worldPace);
  }

  get turboActive(): boolean {
    return this.turboRemaining > 0;
  }

  get effectiveSpeedMultiplier(): number {
    return this.turboActive ? CONFIG.turboMultiplier : this.speedMultiplier;
  }

  get cornerDrift(): number {
    const track = this.track;
    return (
      roadCurvature(this.distance - CONFIG.playerZ, this.level) *
      this.raceSpeed *
      CONFIG.cornerDrift *
      (1 - track.blend)
    );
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
    return this.crashReason === 'jump'
      ? clamp(1 - this.fallTimer / CONFIG.jumpFallDuration, 0, 1)
      : 0;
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
    this.bankedScore = 0;
    this.resetRun();
  }

  exit(): void {
    this.level = 1;
    this.bankedScore = 0;
    this.resetRun();
    this.status = 'ready';
  }

  startLevel(level: number): void {
    if (!Number.isInteger(level) || level < 1 || level > LEVELS.length) return;
    this.level = level;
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
    this.playerX = 0;
    this.steering = 0;
    this.damage = 0;
    this.bonusScore = 0;
    this.distancePoints = 0;
    this.accelerationTime = 0;
    this.speedMultiplier = 1;
    this.turboRemaining = 0;
    this.turboIndex = 0;
    this.turbo = turboSchedule(this.level, this.random);
    this.turboNext = this.turbo[0]?.time ?? Infinity;
    this.scheduledPickups = pickupSchedule(this.levelConfig, this.random);
    this.lastPickupLane = 0;
    this.enemyVariants = [];
    this.lastEnemyLane = -1;
    this.lastRearSpawn = -1;
    this.lastPickup = undefined;
    this.pickupNotice = 0;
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
    this.explosionTimer = 0;
    this.fallStartHeight = 0;
    this.jump = undefined;
    this.landing = undefined;
    this.environment = 'real';
    this.bonusTimer = 0;
    this.spinTimer = 0;
    this.afterburner = false;
    this.snowTriggered.clear();
    this.passedJumps.clear();
    this.jumpLengths.clear();
    this.passedJunctions.clear();
    this.bonusSpawned.clear();
    this.hitObstacles.clear();
    this.splitBranch = 1;
    this.splitChoice = 0;
    this.events = [];
    this.lastEnemyFire = undefined;
    this.bursts = [];
    for (const enemy of this.enemies) {
      enemy.active = false;
      enemy.hitFlash = 0;
    }
    for (const bullet of this.bullets) {
      bullet.active = false;
      delete bullet.launch;
    }
    for (const bullet of this.enemyBullets) {
      bullet.active = false;
      bullet.age = 0;
      delete bullet.launch;
    }
    for (const pickup of this.pickups) {
      pickup.active = false;
      pickup.encountered = false;
    }
  }

  step(dt: number, controls: Controls): void {
    dt = Math.min(dt, 0.05);
    if (this.status !== 'playing') {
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
    this.realElapsed += dt;
    this.turboRemaining = Math.max(0, this.turboRemaining - dt);
    this.pickupNotice = Math.max(0, this.pickupNotice - dt);
    this.spinTimer = Math.max(0, this.spinTimer - dt);
    this.shield = Math.max(0, this.shield - dt);
    this.updateFirePower(dt);
    if (this.respawnTimer > 0) {
      this.afterburner = false;
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      this.bonusTimer = Math.max(0, this.bonusTimer - dt);
      this.updateBursts(dt);
      if (this.elapsed >= CONFIG.duration) {
        this.status = 'complete';
        this.events.push('complete');
      }
      return;
    }
    const targetSpeed = controls.brake
      ? CONFIG.brakingSpeed
      : controls.accelerate
        ? CONFIG.maxSpeed
        : CONFIG.coastSpeed;
    this.speed = approach(
      this.speed,
      targetSpeed,
      (targetSpeed > this.speed ? CONFIG.acceleration : CONFIG.deceleration) *
        dt,
    );
    this.afterburner =
      this.turboActive || (controls.accelerate && !controls.brake);
    const timeScale = this.turboActive ? 1 : this.jumpTimeScale;
    const surface = splitProfile(
      this.distance - CONFIG.playerZ,
      this.level,
      this.splitBranch,
    ).active
      ? undefined
      : this.landing?.surface;
    const surfaceFactor = surface ? LANDING_SURFACES[surface].speed : 1;
    const travel = this.turboActive
      ? CONFIG.baseSpeed * CONFIG.turboMultiplier * CONFIG.worldPace * dt
      : this.speed *
        this.speedMultiplier *
        dt *
        timeScale *
        surfaceFactor *
        CONFIG.worldPace;
    this.elapsed = Math.min(CONFIG.duration, this.elapsed + travel / RACE_PACE);
    const previousDistance = this.distance;
    this.distance += travel;
    if (controls.brake) this.accelerationTime = 0;
    else if (controls.accelerate) this.accelerationTime += dt;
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
    const world = this.distance - CONFIG.playerZ;
    const previousWorld = previousDistance - CONFIG.playerZ;
    const split = splitSchedule(this.level).find(
      (zone) =>
        world >= zone.at - SPLIT_TRANSITION &&
        world <= zone.at + zone.length + SPLIT_TRANSITION,
    );
    if (split && this.splitChoice !== split.id) {
      this.splitBranch = this.playerX < 0 ? -1 : 1;
      this.splitChoice = split.id;
    } else if (!split) this.splitChoice = 0;
    if (this.landing) {
      this.landing.age += dt;
      if (world >= this.landing.start + this.landing.length)
        this.landing = undefined;
    }
    const track = splitProfile(world, this.level, this.splitBranch);
    if (track.active && this.landing) this.landing = undefined;
    const boundary = track.active
      ? playerBoundary(world, this.playerX, this.level) * (1 - track.blend) +
        (splitRibbonGeometry(
          world,
          this.level,
          this.splitBranch,
          track.lanes * 4,
        ).width /
          2 -
          0.8) *
          track.blend
      : playerBoundary(world, this.playerX, this.level);
    this.offRoad = Math.abs(this.playerX) > boundary - CONFIG.offRoadMargin;
    const steering = this.offRoad
      ? CONFIG.offRoadSteering
      : this.landing && !track.active
        ? LANDING_SURFACES[this.landing.surface].steering
        : this.snowActive
          ? 0.45
          : this.gravelActive
            ? 0.72
            : 1;
    this.playerX += this.steering * CONFIG.steerSpeed * steering * dt;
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
    if (this.spinTimer > 0)
      this.playerX +=
        Math.sign(this.playerX || 1) * (this.offRoad ? 4 : 1.5) * dt;
    if (this.offRoad && direction === 0) {
      this.playerX += Math.sign(this.playerX) * CONFIG.offRoadDrift * dt;
    }
    if (track.active && track.blend > 0.5) {
      const limit =
        splitRibbonGeometry(
          world,
          this.level,
          this.splitBranch,
          track.lanes * 4,
        ).width /
          2 -
        1.1;
      if (Math.abs(this.playerX) > limit) {
        this.playerX = Math.sign(this.playerX) * limit;
        this.offRoad = false;
        if (this.collisionCooldown <= 0) {
          this.collisionCooldown = CONFIG.collisionCooldown;
          this.speed *= 0.85;
          if (this.shield <= 0) {
            this.damage = Math.min(100, this.damage + 8);
            this.burst(this.playerX, CONFIG.playerZ, 'collision', 0xff627d);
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
    this.checkJunction(previousWorld, world);
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.shotCooldown = Math.max(0, this.shotCooldown - dt);
    this.rearWarning = Math.max(0, this.rearWarning - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.bonusTimer = Math.max(0, this.bonusTimer - dt);
    this.enemyTimer -= dt;
    if (this.enemyTimer <= 0) {
      this.spawnEnemy();
      this.enemyTimer =
        CONFIG.enemySpawn / this.levelConfig.enemyFactor +
        (this.random() - 0.5) * 1.2;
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
      enemy.z += travel - enemy.speed * dt * timeScale * CONFIG.worldPace;
      enemy.timer -= dt;
      enemy.fireTimer -= dt;
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.timer <= 0) {
        enemy.target =
          (this.random() - 0.5) * roadWidth(this.distance - enemy.z);
        enemy.timer = 1.5 + this.random() * 2;
      }
      const enemyTrack = splitProfile(
        this.distance - enemy.z,
        this.level,
        this.splitBranch,
      );
      const enemyEdge = enemyTrack.active
        ? enemyTrack.lanes * 2 - 1
        : roadEdge(this.distance - enemy.z);
      enemy.target = clamp(enemy.target, -enemyEdge, enemyEdge);
      enemy.x = approach(enemy.x, enemy.target, CONFIG.enemyLateralSpeed * dt);
      if (enemy.fromBehind ? enemy.z < 0 || enemy.z > 32 : enemy.z > 22)
        enemy.active = false;
      if (
        enemy.active &&
        enemy.fireTimer <= 0 &&
        !this.jump &&
        (enemy.fromBehind
          ? enemy.z > CONFIG.playerZ + 3 && enemy.z < 22
          : enemy.z < CONFIG.playerZ - 5 &&
            enemy.z > -CONFIG.enemyFrontFireRange)
      ) {
        this.fireEnemy(enemy);
      }
      if (
        enemy.active &&
        this.afterburner &&
        Math.abs(enemy.x - this.playerX) <
          this.afterburnerWidth + CONFIG.enemyWidth / 2 &&
        Math.min(previousZ, enemy.z) <=
          CONFIG.playerZ + this.afterburnerLength + 1.5 &&
        Math.max(previousZ, enemy.z) >= CONFIG.playerZ + 1.2
      ) {
        this.destroyEnemy(enemy);
      }
      if (
        enemy.active &&
        Math.abs(enemy.x - this.playerX) < CONFIG.playerWidth + 0.05 &&
        Math.min(previousZ, enemy.z) <= CONFIG.playerZ + CONFIG.playerLength &&
        Math.max(previousZ, enemy.z) >= CONFIG.playerZ - CONFIG.playerLength
      ) {
        this.collide(enemy);
      }
    }
    if (this.status !== 'playing') return;
    for (const bullet of this.enemyBullets) {
      if (!bullet.active) continue;
      const previousZ = bullet.z;
      bullet.age += dt;
      if (bullet.kind === 'mine') {
        bullet.z += travel;
        bullet.vx = 0;
        bullet.vz = 0;
      } else {
        if (bullet.kind === 'missile') {
          const target = clamp(
            (this.playerX - bullet.x) * 0.8,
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
      if (
        bullet.active &&
        Math.abs(bullet.x - this.playerX) <
          (bullet.kind === 'mine' ? 1.3 : 1.05) &&
        Math.min(previousZ, bullet.z) <= CONFIG.playerZ + 1.2 &&
        Math.max(previousZ, bullet.z) >= CONFIG.playerZ - 1.2
      ) {
        bullet.active = false;
        this.hitByEnemyShot(bullet.kind);
      }
    }
    if (this.status !== 'playing') return;
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      const previousZ = bullet.z;
      const previousX = bullet.x;
      bullet.z -= CONFIG.projectileSpeed * CONFIG.worldPace * dt;
      bullet.x += bullet.vx * CONFIG.worldPace * dt;
      if (bullet.z < -85) bullet.active = false;
      for (const enemy of this.enemies) {
        if (!bullet.active || !enemy.active) continue;
        const reference = this.distance - CONFIG.playerZ;
        const world = this.distance - enemy.z;
        const track = splitProfile(world, this.level, this.splitBranch);
        const enemyPoint = roadPoint(
          world,
          reference,
          this.levelConfig.bend,
          this.level,
          enemy.x + track.offset,
        );
        const previousWorld =
          world - enemy.speed * dt * timeScale * CONFIG.worldPace;
        const previousTrack = splitProfile(
          previousWorld,
          this.level,
          this.splitBranch,
        );
        const previousEnemy = roadPoint(
          previousWorld,
          reference,
          this.levelConfig.bend,
          this.level,
          enemy.x + previousTrack.offset,
        );
        const center = roadCenter(reference, this.levelConfig.bend, this.level);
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
                splitHeading(world, this.level, this.splitBranch),
            },
          )
        ) {
          bullet.active = false;
          this.hitEnemy(enemy);
        }
      }
    }
    for (const pickup of this.pickups) {
      if (!pickup.active) continue;
      const previousZ = pickup.z;
      pickup.z += travel;
      if (
        pickup.active &&
        Math.abs(pickup.x - this.playerX) < 1.8 &&
        previousZ <= CONFIG.playerZ + CONFIG.pickupCollectionWindow &&
        pickup.z >= CONFIG.playerZ - CONFIG.pickupCollectionWindow
      ) {
        pickup.active = false;
        if (
          (pickup.kind === 'fire' || pickup.kind === 'ammo') &&
          !pickup.encountered
        ) {
          this.fireEncountered++;
          pickup.encountered = true;
        }
        this.collect(pickup.kind, pickup.ammoKind);
        pickup.encountered = false;
      } else if (
        pickup.active &&
        pickup.kind === 'fire' &&
        !pickup.encountered &&
        pickup.z > CONFIG.playerZ + CONFIG.pickupCollectionWindow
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
      this.status = 'complete';
      this.events.push('complete');
    }
  }

  private spawnEnemy(): void {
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
    enemy.fireTimer = fromBehind ? 0.2 : 1.1 + this.random() * 0.8;
    enemy.flash = 0;
    this.spawnIndex++;
  }

  private fireEnemy(enemy: Enemy): void {
    const bullet = this.enemyBullets.find((item) => !item.active);
    if (!bullet) return;
    const direction = enemy.z > CONFIG.playerZ ? -1 : 1;
    const distance = Math.max(6, Math.abs(CONFIG.playerZ - enemy.z));
    bullet.active = true;
    bullet.kind = enemyAmmoKind(enemy.variant);
    this.lastEnemyFire = bullet.kind;
    bullet.age = 0;
    bullet.x = enemy.x;
    bullet.z = enemy.z + (bullet.kind === 'mine' ? 1.8 : direction * 1.8);
    if (bullet.kind === 'mine') {
      delete bullet.launch;
      bullet.vx = 0;
      bullet.vz = 0;
    } else {
      bullet.launch = this.launchProjectile(bullet.x, bullet.z);
      const relative =
        bullet.kind === 'bullet'
          ? (this.speed * this.effectiveSpeedMultiplier - enemy.speed) *
            CONFIG.worldPace
          : 0;
      const speed =
        bullet.kind === 'missile'
          ? CONFIG.enemyMissileSpeed
          : CONFIG.enemyProjectileSpeed;
      bullet.vz = direction * speed * CONFIG.worldPace + relative;
      bullet.vx = clamp(
        ((this.playerX - enemy.x) / distance) * Math.abs(bullet.vz),
        -9,
        9,
      );
    }
    enemy.fireTimer =
      CONFIG.enemyFireCooldown / this.levelConfig.enemyFactor +
      this.random() * 0.8;
    enemy.flash = 0.15;
    if (enemy.fromBehind) this.rearWarning = 0.8;
    this.events.push('enemy-shoot');
  }

  private hitByEnemyShot(kind: EnemyAmmoKind): void {
    if (this.shotCooldown > 0 || this.shield > 0) return;
    this.shotCooldown = 0.4;
    this.damage = Math.min(100, this.damage + CONFIG.enemyAmmoDamage[kind]);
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

  private spawnPickup(kind?: PickupKind): void {
    const pickup = this.pickups.find((item) => !item.active);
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
      const lanes = pickup.kind === 'speed' ? [-2, 2] : [-5, -2, 2, 5];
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
    this.burst(enemy.x, enemy.z, 'enemy', 0xffa437);
    this.events.push('enemy');
    if (this.enemyKills !== 1) {
      if (this.enemyKills % 3 !== 0) return;
      const opportunity = this.enemyKills / 3;
      if (Math.floor(opportunity * 0.7) === Math.floor((opportunity - 1) * 0.7))
        return;
    }
    const pickup = this.pickups.find((item) => !item.active);
    if (!pickup) return;
    pickup.active = true;
    pickup.kind = 'ammo';
    pickup.ammoKind = enemyAmmoKind(enemy.variant);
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

  private checkJunction(previousWorld: number, world: number): void {
    const junction = junctionSchedule(this.level).find(
      (item) =>
        previousWorld < item.at &&
        world >= item.at &&
        !this.passedJunctions.has(item.at),
    );
    if (!junction) return;
    this.passedJunctions.add(junction.at);
    const branch = junctionRoute(junction, this.playerX) === 'branch';
    const environment = branch ? junction.branch : junction.main;
    if (environment !== this.environment) {
      this.environment = environment;
      this.events.push('world');
    }
  }

  private collide(enemy: Enemy): void {
    if (this.collisionCooldown > 0) return;
    enemy.target = enemy.x < this.playerX ? -4.8 : 4.8;
    enemy.timer = 1.5;
    enemy.z -= 2;
    this.collisionCooldown = CONFIG.collisionCooldown;
    if (this.shield > 0) return;
    const amount = Math.floor(
      CONFIG.collisionDamage[0] +
        this.random() *
          (CONFIG.collisionDamage[1] - CONFIG.collisionDamage[0] + 1),
    );
    this.damage = Math.min(100, this.damage + amount);
    this.burst(this.playerX, CONFIG.playerZ, 'collision', 0xff627d);
    this.events.push('collision');
    if (this.damage >= 100) {
      this.explode();
    }
  }

  private checkObstacles(previousWorld: number, world: number): void {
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
      this.damage = Math.min(
        100,
        this.damage +
          (obstacle.kind === 'hay' ? 12 : obstacle.kind === 'signal' ? 18 : 16),
      );
      this.burst(this.playerX, CONFIG.playerZ, 'collision', 0xffb84d);
      this.events.push('obstacle');
      if (this.damage >= 100) this.explode();
      return;
    }
  }

  private explode(): void {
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
    if (
      this.speedMultiplier < jump.required ||
      this.speed < CONFIG.jumpTakeoffSpeed ||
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
    this.crashes++;
    this.crashReason = 'road';
    this.turboRemaining = 0;
    this.damage = Math.min(100, this.damage + 20);
    this.burst(this.playerX, CONFIG.playerZ, 'explosion', 0xff7439);
    this.events.push('crash');
    if (this.damage >= 100) {
      this.explode();
      return;
    }
    if (this.speedMultiplier > 1)
      this.speedMultiplier = Math.max(
        1,
        Math.round(this.speedMultiplier / 2 / CONFIG.speedStep) *
          CONFIG.speedStep,
      );
    else this.speed /= 2;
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
    this.accelerationTime = 0;
    this.offRoad = false;
    this.respawnTimer = CONFIG.respawnDuration;
    this.collisionCooldown = 1.5;
    this.jump = undefined;
    this.landing = undefined;
  }

  private updateBursts(dt: number): void {
    for (const burst of this.bursts) burst.age += dt;
    this.bursts = this.bursts.filter(
      (burst) => burst.age < (burst.kind === 'explosion' ? 2.2 : 1.6),
    );
  }

  private collect(kind: PickupKind, ammoKind?: EnemyAmmoKind): void {
    this.lastPickup = ammoKind ? { kind, ammoKind } : { kind };
    this.pickupNotice = 2;
    if (kind === 'speed')
      this.speedMultiplier = Math.min(
        CONFIG.maxSpeedMultiplier,
        this.speedMultiplier + CONFIG.speedStep,
      );
    if (kind === 'fire' || kind === 'ammo') {
      this.fireCollected++;
      this.fireTracked = true;
      this.fireBoosts.push(CONFIG.fireBoostDuration);
      this.updateFirePower();
    }
    if (kind === 'shield') this.shield = CONFIG.shieldDuration;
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

  private shoot(): void {
    const count = this.fireMultiplier;
    const offsets =
      count === 1
        ? [0]
        : count === 2
          ? [-0.5, 0.5]
          : count === 4
            ? [-1.2, -0.4, 0.4, 1.2]
            : [-1.8, -1.25, -0.7, -0.2, 0.2, 0.7, 1.25, 1.8];
    for (const offset of offsets) {
      const bullet = this.bullets.find((item) => !item.active);
      if (!bullet) break;
      bullet.active = true;
      bullet.x = this.playerX + offset;
      bullet.z = CONFIG.playerZ - 2;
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
  ): void {
    this.bursts.push({ x, z, kind, age: 0, color });
  }

  private launchProjectile(x: number, z: number): ProjectileLaunch {
    const reference = this.distance - CONFIG.playerZ;
    const world = this.distance - z;
    const track = splitProfile(world, this.level, this.splitBranch);
    const point = roadPoint(
      world,
      reference,
      this.levelConfig.bend,
      this.level,
      x + track.offset,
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
}
