import {
  CONFIG,
  JUMPS,
  JUNCTIONS,
  WIDE_ZONES,
  junctionAt,
  playerBoundary,
  roadCenter,
  roadEdge,
  roadWidth,
  wideZoneAt,
  type Environment,
  type GameEvent,
  type GameStatus,
  type PickupKind,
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
}

export interface Bullet {
  active: boolean;
  x: number;
  z: number;
  vx: number;
}

export interface Pickup {
  active: boolean;
  kind: PickupKind;
  x: number;
  z: number;
  encountered: boolean;
}

export interface Burst {
  x: number;
  z: number;
  kind: 'enemy' | 'pickup' | 'collision' | 'finish';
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
  elapsed = 0;
  distance = 0;
  speed: number = CONFIG.baseSpeed;
  playerX = 0;
  steering = 0;
  damage = 0;
  bonusScore = 0;
  distancePoints = 0;
  accelerationTime = 0;
  speedMultiplier = 1;
  fireMultiplier = 1;
  fireCollected = 0;
  fireEncountered = 0;
  firePowerLocked = false;
  fireBoosts: number[] = [];
  private fireTracked = false;
  shield = 0;
  collisionCooldown = 0;
  fireCooldown = 0;
  enemyTimer = 0.7;
  pickupNext: number = CONFIG.pickupDistance;
  spawnIndex = 0;
  pickupIndex = 0;
  offRoad = false;
  respawnTimer = 0;
  crashes = 0;
  crashReason: 'road' | 'jump' | undefined;
  fallTimer = 0;
  fallStartHeight = 0;
  jump:
    { id: number; at: number; length: number; progress: number } | undefined;
  environment: Environment = 'real';
  bonusTimer = 0;
  private readonly passedJumps = new Set<number>();
  private readonly passedJunctions = new Set<number>();
  private readonly bonusSpawned = new Set<number>();
  events: GameEvent[] = [];
  bursts: Burst[] = [];
  enemies: Enemy[] = Array.from({ length: 10 }, () => ({
    active: false,
    x: 0,
    z: 0,
    speed: 0,
    variant: 0,
    target: 0,
    timer: 0,
  }));
  bullets: Bullet[] = Array.from({ length: 48 }, () => ({
    active: false,
    x: 0,
    z: 0,
    vx: 0,
  }));
  pickups: Pickup[] = Array.from({ length: 8 }, () => ({
    active: false,
    kind: 'speed',
    x: 0,
    z: 0,
    encountered: false,
  }));
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  get score(): number {
    return this.bonusScore + Math.floor(this.distancePoints);
  }

  get firePickupRate(): number {
    return this.fireEncountered ? this.fireCollected / this.fireEncountered : 0;
  }

  get fireBoostRemaining(): number {
    return this.fireBoosts[Math.max(0, this.fireBoosts.length - 3)] ?? 0;
  }

  get finishZ(): number {
    return this.elapsed >= CONFIG.duration - 4
      ? CONFIG.playerZ -
          Math.min(
            75,
            (CONFIG.duration - this.elapsed) *
              this.speed *
              this.speedMultiplier,
          )
      : -130;
  }

  get upcomingJump(): (typeof JUMPS)[number] | undefined {
    const world = this.distance - CONFIG.playerZ;
    return JUMPS.find(
      (jump) => jump.at > world && jump.at - world < CONFIG.jumpWarningDistance,
    );
  }

  get jumpTimeScale(): number {
    if (this.jump) return CONFIG.jumpAirFactor;
    const jump = this.upcomingJump;
    if (!jump) return 1;
    const remaining = jump.at - (this.distance - CONFIG.playerZ);
    if (remaining >= CONFIG.jumpSlowDistance) return 1;
    return Math.min(
      0.75,
      CONFIG.jumpSlowFactor + (remaining / CONFIG.jumpSlowDistance) * 0.4,
    );
  }

  get slowMotion(): boolean {
    const jump = this.upcomingJump;
    return (
      !!jump &&
      jump.at - (this.distance - CONFIG.playerZ) < CONFIG.jumpSlowDistance
    );
  }

  get fallProgress(): number {
    return this.crashReason === 'jump'
      ? clamp(1 - this.fallTimer / CONFIG.jumpFallDuration, 0, 1)
      : 0;
  }

  get showGameOver(): boolean {
    return this.status === 'over' && this.fallTimer <= 0;
  }

  get upcomingJunction(): (typeof JUNCTIONS)[number] | undefined {
    const world = this.distance - CONFIG.playerZ;
    return (
      junctionAt(world) ??
      JUNCTIONS.find(
        (junction) => junction.at > world && junction.at - world < 90,
      )
    );
  }

  get roadHint(): string {
    const world = this.distance - CONFIG.playerZ;
    const wide = wideZoneAt(world);
    if (wide) return `WIDE ROAD • OUTER BONUS +${CONFIG.bonusPickupScore}`;
    const narrow = WIDE_ZONES.find(
      (zone) => world > zone.at + 42 && world < zone.at + 100,
    );
    return narrow ? 'ROAD NARROWS • MOVE IN!' : '';
  }

  start(): void {
    this.status = 'playing';
    this.elapsed = 0;
    this.distance = 0;
    this.speed = CONFIG.baseSpeed;
    this.playerX = 0;
    this.steering = 0;
    this.damage = 0;
    this.bonusScore = 0;
    this.distancePoints = 0;
    this.accelerationTime = 0;
    this.speedMultiplier = 1;
    this.fireMultiplier = 1;
    this.fireCollected = 0;
    this.fireEncountered = 0;
    this.firePowerLocked = false;
    this.fireBoosts = [];
    this.fireTracked = false;
    this.shield = 0;
    this.collisionCooldown = 0;
    this.fireCooldown = 0;
    this.enemyTimer = 0.7;
    this.pickupNext = CONFIG.pickupDistance;
    this.spawnIndex = 0;
    this.pickupIndex = 0;
    this.offRoad = false;
    this.respawnTimer = 0;
    this.crashes = 0;
    this.crashReason = undefined;
    this.fallTimer = 0;
    this.fallStartHeight = 0;
    this.jump = undefined;
    this.environment = 'real';
    this.bonusTimer = 0;
    this.passedJumps.clear();
    this.passedJunctions.clear();
    this.bonusSpawned.clear();
    this.events = [];
    this.bursts = [];
    for (const enemy of this.enemies) enemy.active = false;
    for (const bullet of this.bullets) bullet.active = false;
    for (const pickup of this.pickups) {
      pickup.active = false;
      pickup.encountered = false;
    }
  }

  step(dt: number, controls: Controls): void {
    dt = Math.min(dt, 0.05);
    if (this.status !== 'playing') {
      if (this.fallTimer > 0) {
        this.fallTimer = Math.max(0, this.fallTimer - dt);
        if (this.fallTimer === 0) this.events.push('over');
      }
      for (const burst of this.bursts) burst.age += dt;
      this.bursts = this.bursts.filter((burst) => burst.age < 1.6);
      return;
    }
    this.elapsed = Math.min(CONFIG.duration, this.elapsed + dt);
    this.updateFirePower(dt);
    if (this.respawnTimer > 0) {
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
    const timeScale = this.jumpTimeScale;
    const travel = this.speed * this.speedMultiplier * dt * timeScale;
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
    this.steering = approach(
      this.steering,
      direction,
      CONFIG.steerResponse * dt,
    );
    const world = this.distance - CONFIG.playerZ;
    const previousWorld = previousDistance - CONFIG.playerZ;
    const boundary = playerBoundary(world, this.playerX);
    this.playerX -=
      (roadCenter(world) - roadCenter(previousWorld)) * CONFIG.roadDrift;
    this.offRoad = Math.abs(this.playerX) > boundary - CONFIG.offRoadMargin;
    const steering = this.offRoad ? CONFIG.offRoadSteering : 1;
    this.playerX += this.steering * CONFIG.steerSpeed * steering * dt;
    if (this.offRoad && direction === 0) {
      this.playerX += Math.sign(this.playerX) * CONFIG.offRoadDrift * dt;
    }
    if (Math.abs(this.playerX) > boundary + CONFIG.crashMargin) {
      if (this.jump) {
        this.failJump();
        return;
      }
      this.crashRoad();
      return;
    }
    this.checkJump(previousWorld, world, controls);
    if (this.status !== 'playing') return;
    this.checkJunction(previousWorld, world);
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.shield = Math.max(0, this.shield - dt);
    this.bonusTimer = Math.max(0, this.bonusTimer - dt);
    this.enemyTimer -= dt;
    if (this.enemyTimer <= 0) {
      this.spawnEnemy();
      this.enemyTimer = CONFIG.enemySpawn + this.random() * 0.6;
    }
    if (this.distance >= this.pickupNext) {
      this.spawnPickup();
      this.pickupNext += CONFIG.pickupDistance;
    }
    this.spawnBonuses();
    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      const previousZ = enemy.z;
      enemy.z += travel - enemy.speed * dt * timeScale;
      enemy.timer -= dt;
      if (enemy.timer <= 0) {
        enemy.target = (this.random() - 0.5) * 8;
        enemy.timer = 1.5 + this.random() * 2;
      }
      const enemyEdge = roadEdge(this.distance - enemy.z);
      enemy.target = clamp(enemy.target, -enemyEdge, enemyEdge);
      enemy.x = approach(enemy.x, enemy.target, CONFIG.enemyLateralSpeed * dt);
      if (enemy.z > 22) enemy.active = false;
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
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      const previousZ = bullet.z;
      bullet.z -= CONFIG.projectileSpeed * dt;
      bullet.x += bullet.vx * dt;
      if (bullet.z < -85) bullet.active = false;
      for (const enemy of this.enemies) {
        if (
          bullet.active &&
          enemy.active &&
          Math.abs(bullet.x - enemy.x) < CONFIG.enemyWidth / 2 + 0.3 &&
          bullet.z <= enemy.z + CONFIG.enemyLength / 2 + 0.5 &&
          previousZ >= enemy.z - CONFIG.enemyLength / 2 - 0.5
        ) {
          bullet.active = false;
          enemy.active = false;
          this.bonusScore += CONFIG.enemyScore;
          this.burst(enemy.x, enemy.z, 'enemy', 0xffa437);
          this.events.push('enemy');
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
        previousZ <= CONFIG.playerZ + 2.3 &&
        pickup.z >= CONFIG.playerZ - 2.3
      ) {
        pickup.active = false;
        if (pickup.kind === 'fire' && !pickup.encountered) {
          this.fireEncountered++;
          pickup.encountered = true;
        }
        this.collect(pickup.kind);
        pickup.encountered = false;
      } else if (
        pickup.active &&
        pickup.kind === 'fire' &&
        !pickup.encountered &&
        pickup.z > CONFIG.playerZ + 2.3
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
    const lane = [-3.3, 0, 3.3][this.spawnIndex % 3] ?? 0;
    const offset = (this.random() - 0.5) * 1.3;
    enemy.active = true;
    enemy.x = lane + offset;
    enemy.target = lane + offset;
    enemy.z = -67 - this.random() * 8;
    enemy.speed =
      CONFIG.enemyMinSpeed +
      this.random() * (CONFIG.enemyMaxSpeed - CONFIG.enemyMinSpeed);
    enemy.variant = this.spawnIndex % 3;
    enemy.timer = 1 + this.random() * 2;
    this.spawnIndex++;
  }

  private spawnPickup(): void {
    const pickup = this.pickups.find((item) => !item.active);
    if (!pickup) return;
    const kinds: PickupKind[] = [
      'fire',
      'speed',
      'speed',
      'shield',
      'fire',
      'speed',
      'speed',
      'shield',
    ];
    pickup.active = true;
    pickup.encountered = false;
    pickup.kind = kinds[this.pickupIndex % kinds.length] ?? 'fire';
    pickup.x =
      pickup.kind === 'speed'
        ? ([-2.5, 0, 2.5, 0][Math.floor(this.pickupIndex / 2) % 4] ?? 0)
        : ([-3, 0, 3][this.pickupIndex % 3] ?? 0);
    pickup.z = -64;
    this.pickupIndex++;
  }

  private spawnBonuses(): void {
    for (const zone of WIDE_ZONES) {
      if (this.bonusSpawned.has(zone.at) || this.distance < zone.at - 64)
        continue;
      if (this.distance > zone.at + 20) continue;
      const pickup = this.pickups.find((item) => !item.active);
      if (!pickup) continue;
      this.bonusSpawned.add(zone.at);
      pickup.active = true;
      pickup.encountered = false;
      pickup.kind = 'bonus';
      pickup.x = zone.side * (roadWidth(zone.at) / 2 - 1.2);
      pickup.z = -64;
    }
  }

  private checkJunction(previousWorld: number, world: number): void {
    const junction = JUNCTIONS.find(
      (item) =>
        previousWorld < item.at &&
        world >= item.at &&
        !this.passedJunctions.has(item.at),
    );
    if (!junction) return;
    this.passedJunctions.add(junction.at);
    const branch =
      Math.sign(this.playerX) === junction.side &&
      Math.abs(this.playerX) >= roadWidth(world) / 2 - 0.8;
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
      this.status = 'over';
      this.burst(this.playerX, CONFIG.playerZ, 'enemy', 0xff793e);
      this.events.push('over');
    }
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
      if (world >= this.jump.at + this.jump.length) this.jump = undefined;
      else if (!controls.accelerate || controls.brake) this.failJump();
      return;
    }
    const jump = JUMPS.find(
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
      this.failJump();
      return;
    }
    this.jump = { id: jump.id, at: jump.at, length: jump.length, progress: 0 };
  }

  private failJump(): void {
    if (this.status === 'over') return;
    this.crashReason = 'jump';
    this.damage = 100;
    this.status = 'over';
    this.fallStartHeight = this.jump
      ? Math.sin(this.jump.progress * Math.PI) * 3.8
      : 0.15;
    this.fallTimer = CONFIG.jumpFallDuration;
    this.jump = undefined;
    this.burst(this.playerX, CONFIG.playerZ, 'enemy', 0xff7439);
    this.burst(this.playerX, CONFIG.playerZ, 'enemy', 0xffd14c);
    this.events.push('crash');
  }

  private crashRoad(): void {
    this.crashes++;
    this.crashReason = 'road';
    this.burst(this.playerX, CONFIG.playerZ, 'enemy', 0xff7439);
    this.events.push('crash');
    if (this.speedMultiplier > 1) this.speedMultiplier /= 2;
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
  }

  private updateBursts(dt: number): void {
    for (const burst of this.bursts) burst.age += dt;
    this.bursts = this.bursts.filter((burst) => burst.age < 1.6);
  }

  private collect(kind: PickupKind): void {
    if (kind === 'speed')
      this.speedMultiplier = Math.min(4, this.speedMultiplier * 2);
    if (kind === 'fire') {
      this.fireCollected++;
      this.fireTracked = true;
      this.fireBoosts.push(CONFIG.fireBoostDuration);
      this.updateFirePower();
    }
    if (kind === 'shield') this.shield = CONFIG.shieldDuration;
    if (kind === 'bonus') this.bonusTimer = 1.5;
    this.bonusScore +=
      kind === 'bonus' ? CONFIG.bonusPickupScore : CONFIG.pickupScore;
    const color =
      kind === 'speed'
        ? 0xffd54a
        : kind === 'fire'
          ? 0xff638d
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
}
