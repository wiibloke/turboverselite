import {
  BoxGeometry,
  AdditiveBlending,
  type BufferGeometry,
  CapsuleGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  RingGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  TorusGeometry,
} from 'three';
import {
  CONFIG,
  LEVELS,
  RACE_DISTANCE,
  RACE_PACE,
  roadCenter,
  roadPoint,
  roadWidth,
  splitProfile,
  type LandingSurface,
  type PickupKind,
  type EnemyAmmoKind,
  type Environment,
} from '../config/game.ts';
import { projectilePosition, type GameModel } from '../game/model.ts';
import { iconUrl } from '../ui/icons.ts';

const pickupColors: Record<PickupKind, number> = {
  speed: 0x58f5a1,
  fire: 0x5a8cff,
  shield: 0x59dfff,
  bonus: 0xffad36,
  ammo: 0x55dfff,
  turbo: 0xff8b3d,
};
const pickupLabels: Record<PickupKind, string> = {
  speed: 'SPEED',
  fire: 'FIRE',
  shield: 'SHIELD',
  bonus: 'BONUS',
  ammo: 'AMMO',
  turbo: 'TURBO',
};

export function pickupArtwork(kind: PickupKind) {
  return {
    speed: kind === 'speed',
    fire: kind === 'fire',
    ring: kind === 'shield' || kind === 'bonus',
    gem: kind === 'shield' || kind === 'bonus',
    halo: kind === 'shield' || kind === 'bonus',
    label: kind === 'shield' || kind === 'bonus',
    ammo: false,
  };
}

export function pickupFloatHeight(
  kind: PickupKind,
  elapsed: number,
  index: number,
  environment: Environment = 'real',
  ammoKind?: EnemyAmmoKind,
): number {
  return iconUrl(kind, environment, ammoKind)
    ? 1.25 + Math.sin(elapsed * 3 + index) * 0.15
    : 0.2 + Math.sin(elapsed * 4 + index) * 0.13;
}

export function pickupIconScale(kind: PickupKind): number {
  return kind === 'turbo' ? 6.2 : 3.1;
}

export function celebrationDuration(campaign: boolean): number {
  return campaign ? 5 : 2;
}

const FIREWORKS = [
  { x: -14, y: 25, z: -22, color: 0xff638d },
  { x: 12, y: 29, z: -30, color: 0xffd54a },
  { x: -5, y: 33, z: -38, color: 0x59dfff },
  { x: 17, y: 24, z: -20, color: 0x74f4a8 },
  { x: -18, y: 30, z: -36, color: 0x9b7bff },
  { x: 4, y: 26, z: -20, color: 0xff9b45 },
  { x: 0, y: 35, z: -44, color: 0x70f5ff },
  { x: 14, y: 32, z: -34, color: 0xfff1a1 },
] as const;

export function fireworkBurst(index: number, age: number) {
  const firework = FIREWORKS[index];
  if (!firework) return undefined;
  const progress = age - index * 0.42;
  return progress >= 0 && progress < 1.6
    ? { ...firework, progress }
    : undefined;
}

const artworkTextures = new Map<string, Texture>();
const artworkLoader = new TextureLoader();

function artworkTexture(url: string): Texture {
  let texture = artworkTextures.get(url);
  if (!texture) {
    texture = artworkLoader.load(url);
    texture.colorSpace = SRGBColorSpace;
    artworkTextures.set(url, texture);
  }
  return texture;
}

function setArtwork(
  material: MeshBasicMaterial | SpriteMaterial,
  url: string | undefined,
): void {
  if (!url) {
    if (material.map) {
      material.map = null;
      material.needsUpdate = true;
    }
    return;
  }
  const texture = artworkTexture(url);
  if (material.map !== texture) {
    material.map = texture;
    material.needsUpdate = true;
  }
}

function icon(kind: PickupKind | EnemyAmmoKind): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Cannot create pickup artwork.');
  context.fillStyle = '#ffffff';
  context.strokeStyle = '#101b32';
  context.lineWidth = 6;
  context.font = 'bold 34px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const text =
    kind === 'bullet'
      ? 'BULLETS'
      : kind === 'missile'
        ? 'MISSILES'
        : kind === 'mine'
          ? 'MINES'
          : pickupLabels[kind];
  context.strokeText(text, 128, 68);
  context.fillText(text, 128, 68);
  return new CanvasTexture(canvas);
}

function lightningGeometry(): ShapeGeometry {
  const shape = new Shape();
  shape.moveTo(-0.2, 0.65);
  shape.lineTo(0.3, 0.65);
  shape.lineTo(0.05, 0.1);
  shape.lineTo(0.35, 0.1);
  shape.lineTo(-0.2, -0.65);
  shape.lineTo(-0.05, -0.1);
  shape.lineTo(-0.35, -0.1);
  shape.closePath();
  return new ShapeGeometry(shape);
}

export class VisualEffects {
  readonly group = new Group();
  private readonly bullets: Mesh[] = [];
  private readonly trails: Mesh[] = [];
  private readonly enemyBullets: Mesh[] = [];
  private readonly enemyArtwork: Sprite[] = [];
  private readonly enemyMineArtwork: Mesh[] = [];
  private readonly enemyTrails: Mesh[] = [];
  private readonly enemyGlows: Mesh[] = [];
  private readonly enemyOuterGlows: Mesh[] = [];
  private readonly enemyMuzzles: Mesh[] = [];
  private readonly enemyMuzzleGlows: Mesh[] = [];
  private readonly pickups: {
    group: Group;
    ring: Mesh;
    gem: Mesh;
    label: Mesh;
    halo: Mesh;
    crate: Group;
    beacon: Mesh;
    ammoShapes: Record<EnemyAmmoKind, Group>;
    speedIcon: Mesh;
    fireIcon: Group;
    artwork: Sprite;
  }[] = [];
  private readonly sparks: Mesh[] = [];
  private readonly smoke: Mesh[] = [];
  private readonly explosionFlash = new Mesh(
    new SphereGeometry(1, 16, 10),
    new MeshBasicMaterial({
      color: 0xffe7a0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  private readonly explosionRing = new Mesh(
    new RingGeometry(1, 1.15, 48),
    new MeshBasicMaterial({
      color: 0xffa437,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  private readonly snow: Mesh[] = [];
  private readonly landingParticles: Mesh[] = [];
  private readonly landingMaterials: Record<LandingSurface, MeshBasicMaterial> =
    {
      water: new MeshBasicMaterial({
        color: 0x73dcff,
        transparent: true,
        opacity: 0.75,
      }),
      sand: new MeshBasicMaterial({
        color: 0xe8bb72,
        transparent: true,
        opacity: 0.75,
      }),
      gravel: new MeshBasicMaterial({
        color: 0xb49a7c,
        transparent: true,
        opacity: 0.75,
      }),
    };
  private readonly bubbles: Mesh[] = [];
  private readonly confetti: Mesh[] = [];
  private readonly fireworks: Mesh[] = [];
  private readonly fireworkRings: Mesh[] = [];
  private readonly pickupMaterials: Record<PickupKind, MeshBasicMaterial> = {
    speed: new MeshBasicMaterial({
      color: pickupColors.speed,
      toneMapped: false,
    }),
    fire: new MeshBasicMaterial({
      color: pickupColors.fire,
      toneMapped: false,
    }),
    shield: new MeshBasicMaterial({ color: pickupColors.shield }),
    bonus: new MeshBasicMaterial({ color: pickupColors.bonus }),
    ammo: new MeshBasicMaterial({ color: pickupColors.ammo }),
    turbo: new MeshBasicMaterial({ color: pickupColors.turbo }),
  };
  private readonly labels: Record<PickupKind, MeshBasicMaterial> = {
    speed: new MeshBasicMaterial({
      map: icon('speed'),
      transparent: true,
      depthWrite: false,
    }),
    fire: new MeshBasicMaterial({
      map: icon('fire'),
      transparent: true,
      depthWrite: false,
    }),
    shield: new MeshBasicMaterial({
      map: icon('shield'),
      transparent: true,
      depthWrite: false,
    }),
    bonus: new MeshBasicMaterial({
      map: icon('bonus'),
      transparent: true,
      depthWrite: false,
    }),
    ammo: new MeshBasicMaterial({
      map: icon('ammo'),
      transparent: true,
      depthWrite: false,
    }),
    turbo: new MeshBasicMaterial({
      map: icon('turbo'),
      transparent: true,
      depthWrite: false,
    }),
  };
  private readonly sparkMaterials = new Map<number, MeshBasicMaterial>();
  private readonly sparkGeometry = new OctahedronGeometry(0.22);
  private readonly bulletGeometry = new CapsuleGeometry(0.13, 0.65, 4, 8);
  private readonly trailGeometry = new ConeGeometry(0.16, 1.1, 8);
  private readonly bulletMaterial = new MeshBasicMaterial({ color: 0x9affff });
  private readonly trailMaterial = new MeshBasicMaterial({
    color: 0x53dfff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  private readonly enemyBulletMaterial = new MeshBasicMaterial({
    color: 0xff405f,
  });
  private readonly enemyAmmoMaterial: Record<EnemyAmmoKind, MeshBasicMaterial> =
    {
      bullet: this.enemyBulletMaterial,
      missile: new MeshBasicMaterial({ color: 0xff8b3d }),
      mine: new MeshBasicMaterial({ color: 0xffd54a }),
    };
  private readonly enemyTrailMaterial = new MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  private readonly enemyGlowGeometry = new SphereGeometry(0.65, 12, 8);
  private readonly enemyAmmoGeometry: Record<EnemyAmmoKind, BufferGeometry> = {
    bullet: this.bulletGeometry,
    missile: new ConeGeometry(0.24, 1.2, 8),
    mine: new IcosahedronGeometry(0.4, 1),
  };
  private readonly enemyGlowMaterial = new MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  private readonly enemyOuterGlowMaterial = new MeshBasicMaterial({
    color: 0xff294c,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  private readonly ringGeometry = new TorusGeometry(0.9, 0.1, 6, 20);
  private readonly haloGeometry = new TorusGeometry(1.13, 0.025, 6, 24);
  private readonly smokeGeometry = new SphereGeometry(0.6, 8, 6);
  private readonly gemGeometry = new OctahedronGeometry(0.65);
  private readonly labelGeometry = new PlaneGeometry(2.4, 1.2);
  private readonly speedIconGeometry = lightningGeometry();
  private readonly ammoCrateGeometry = new BoxGeometry(1.5, 0.5, 1.5);
  private readonly ammoStripeGeometry = new BoxGeometry(0.16, 0.52, 1.32);
  private readonly ammoBeaconGeometry = new ConeGeometry(0.25, 2.4, 8);
  private readonly ammoDark = new MeshBasicMaterial({ color: 0x263047 });
  private readonly ammoCartridgeMaterial = new MeshBasicMaterial({
    color: 0xffd54a,
  });
  private readonly ammoCasingMaterial = new MeshBasicMaterial({
    color: 0xff9b45,
  });
  private readonly ammoLabels: Record<EnemyAmmoKind, MeshBasicMaterial> = {
    bullet: new MeshBasicMaterial({
      map: icon('bullet'),
      transparent: true,
      depthWrite: false,
    }),
    missile: new MeshBasicMaterial({
      map: icon('missile'),
      transparent: true,
      depthWrite: false,
    }),
    mine: new MeshBasicMaterial({
      map: icon('mine'),
      transparent: true,
      depthWrite: false,
    }),
  };
  private readonly ammoBeaconMaterial = new MeshBasicMaterial({
    color: 0x55dfff,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  private readonly bubbleGeometry = new RingGeometry(1, 1.07, 48);
  private readonly confettiGeometry = new BoxGeometry(0.16, 0.08, 0.3);
  private readonly shield = new Mesh(
    new SphereGeometry(2.3, 20, 12),
    new MeshBasicMaterial({
      color: 0x52e8ff,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
  );
  private readonly muzzle = new Mesh(
    new OctahedronGeometry(0.45),
    new MeshBasicMaterial({ color: 0xfff27a }),
  );
  private readonly afterburnerOuter = new Mesh(
    new ConeGeometry(0.5, 1, 16),
    new MeshBasicMaterial({
      color: 0xff7437,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  private readonly afterburnerInner = new Mesh(
    new ConeGeometry(0.32, 1, 16),
    new MeshBasicMaterial({
      color: 0x8df6ff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  private readonly afterburnerCore = new Mesh(
    new SphereGeometry(0.32, 10, 8),
    new MeshBasicMaterial({ color: 0xfff2a0 }),
  );
  private readonly shieldRing = new Mesh(
    this.haloGeometry,
    new MeshBasicMaterial({
      color: 0x8af5ff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  private readonly finish = new Group();
  private readonly finishTiles: Mesh[] = [];
  private readonly finishDark = new MeshBasicMaterial({ color: 0x10213a });
  private readonly finishLight = new MeshBasicMaterial({ color: 0xf8f3dd });
  private readonly finishPost = new MeshBasicMaterial({ color: 0x58e3f5 });
  private readonly finishGeometry = new BoxGeometry(1, 1, 1);
  private readonly ripple = new Mesh(
    this.bubbleGeometry,
    new MeshBasicMaterial({
      color: 0x79eaff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  private rippleAge = 2;
  private confettiAge = 0;

  constructor() {
    this.explosionFlash.visible = false;
    this.explosionRing.visible = false;
    this.explosionRing.rotation.x = -Math.PI / 2;
    this.group.add(this.explosionFlash, this.explosionRing);
    for (let i = 0; i < 48; i++) {
      const bullet = new Mesh(this.bulletGeometry, this.bulletMaterial);
      bullet.name = `player-bullet-${i + 1}`;
      bullet.rotation.x = Math.PI / 2;
      bullet.visible = false;
      this.group.add(bullet);
      this.bullets.push(bullet);
      const trail = new Mesh(this.trailGeometry, this.trailMaterial);
      trail.rotation.x = -Math.PI / 2;
      trail.visible = false;
      this.group.add(trail);
      this.trails.push(trail);
    }
    for (let i = 0; i < 32; i++) {
      const bullet = new Mesh(this.bulletGeometry, this.enemyBulletMaterial);
      bullet.name = `enemy-bullet-${i + 1}`;
      bullet.rotation.x = Math.PI / 2;
      bullet.scale.setScalar(1.2);
      bullet.visible = false;
      this.group.add(bullet);
      this.enemyBullets.push(bullet);
      const artwork = new Sprite(
        new SpriteMaterial({
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      artwork.name = `enemy-bullet-artwork-${i + 1}`;
      artwork.visible = false;
      this.group.add(artwork);
      this.enemyArtwork.push(artwork);
      const mine = new Mesh(
        new PlaneGeometry(3, 3),
        new MeshBasicMaterial({
          transparent: true,
          alphaTest: 0.05,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mine.name = `enemy-mine-artwork-${i + 1}`;
      mine.rotation.x = -Math.PI / 2;
      mine.visible = false;
      this.group.add(mine);
      this.enemyMineArtwork.push(mine);
      const trail = new Mesh(this.trailGeometry, this.enemyTrailMaterial);
      trail.scale.setScalar(1.25);
      trail.visible = false;
      this.group.add(trail);
      this.enemyTrails.push(trail);
      const glow = new Mesh(this.enemyGlowGeometry, this.enemyGlowMaterial);
      glow.scale.set(0.85, 0.65, 1.25);
      glow.visible = false;
      this.group.add(glow);
      this.enemyGlows.push(glow);
      const outer = new Mesh(
        this.enemyGlowGeometry,
        this.enemyOuterGlowMaterial,
      );
      outer.scale.setScalar(1.5);
      outer.visible = false;
      this.group.add(outer);
      this.enemyOuterGlows.push(outer);
    }
    for (let i = 0; i < 10; i++) {
      const muzzle = new Mesh(
        new OctahedronGeometry(0.35),
        this.enemyBulletMaterial,
      );
      muzzle.visible = false;
      this.group.add(muzzle);
      this.enemyMuzzles.push(muzzle);
      const glow = new Mesh(this.enemyGlowGeometry, this.enemyGlowMaterial);
      glow.visible = false;
      this.group.add(glow);
      this.enemyMuzzleGlows.push(glow);
    }
    for (let i = 0; i < 16; i++) {
      const group = new Group();
      group.name = `pickup-${i + 1}`;
      const ring = new Mesh(this.ringGeometry, this.pickupMaterials.fire);
      ring.name = 'pickup-ring';
      ring.rotation.x = -Math.PI / 2;
      const gem = new Mesh(this.gemGeometry, this.pickupMaterials.fire);
      gem.position.y = 0.7;
      const label = new Mesh(this.labelGeometry, this.labels.fire);
      label.name = 'pickup-label';
      label.rotation.x = -Math.PI / 2;
      label.position.y = 1.4;
      const halo = new Mesh(this.haloGeometry, this.pickupMaterials.fire);
      halo.name = 'pickup-halo';
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.1;
      const speedIcon = new Mesh(
        this.speedIconGeometry,
        this.pickupMaterials.speed,
      );
      speedIcon.name = 'speed-pickup-icon';
      speedIcon.rotation.x = -Math.PI / 2;
      speedIcon.position.y = 0.08;
      speedIcon.scale.setScalar(1.4);
      const fireIcon = new Group();
      fireIcon.name = 'fire-pickup-icon';
      for (let bullet = 0; bullet < 5; bullet++) {
        const angle = (bullet / 4 - 0.5) * Math.PI;
        const mesh = new Mesh(
          new CapsuleGeometry(0.09, 0.42, 4, 8),
          this.pickupMaterials.fire,
        );
        mesh.name = `fire-pickup-bullet-${bullet + 1}`;
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = -angle;
        mesh.position.set(Math.sin(angle) * 0.8, 0.12, -Math.cos(angle) * 0.55);
        fireIcon.add(mesh);
      }
      const artwork = new Sprite(
        new SpriteMaterial({
          transparent: true,
          alphaTest: 0.05,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      artwork.name = 'pickup-artwork';
      artwork.scale.setScalar(pickupIconScale('speed'));
      artwork.visible = false;
      const crate = new Group();
      const box = new Mesh(this.ammoCrateGeometry, this.pickupMaterials.ammo);
      box.position.y = 0.45;
      const stripe = new Mesh(this.ammoStripeGeometry, this.ammoDark);
      stripe.position.y = 0.46;
      crate.add(box, stripe);
      const ammoShapes: Record<EnemyAmmoKind, Group> = {
        bullet: new Group(),
        missile: new Group(),
        mine: new Group(),
      };
      for (const x of [-0.45, 0, 0.45]) {
        const cartridge = new Mesh(
          new CapsuleGeometry(0.1, 0.42, 4, 8),
          this.ammoCartridgeMaterial,
        );
        cartridge.position.set(x, 0.95, 0);
        const casing = new Mesh(
          new CylinderGeometry(0.12, 0.12, 0.22, 8),
          this.ammoCasingMaterial,
        );
        casing.position.set(x, 0.68, 0);
        ammoShapes.bullet.add(cartridge, casing);
      }
      for (const x of [-0.3, 0.3]) {
        const missile = new Mesh(
          new ConeGeometry(0.2, 0.9, 8),
          this.enemyAmmoMaterial.missile,
        );
        missile.position.set(x, 0.95, 0);
        ammoShapes.missile.add(missile);
      }
      const mine = new Mesh(
        new IcosahedronGeometry(0.38, 1),
        this.enemyAmmoMaterial.mine,
      );
      mine.position.y = 0.95;
      const mineRing = new Mesh(
        new TorusGeometry(0.45, 0.045, 6, 16),
        this.ammoDark,
      );
      mineRing.rotation.x = Math.PI / 2;
      mineRing.position.y = 0.95;
      ammoShapes.mine.add(mine, mineRing);
      for (const shape of Object.values(ammoShapes)) {
        shape.visible = false;
        crate.add(shape);
      }
      crate.visible = false;
      const beacon = new Mesh(this.ammoBeaconGeometry, this.ammoBeaconMaterial);
      beacon.position.y = 1.7;
      beacon.visible = false;
      group.add(
        ring,
        gem,
        label,
        halo,
        crate,
        beacon,
        speedIcon,
        fireIcon,
        artwork,
      );
      group.visible = false;
      this.group.add(group);
      this.pickups.push({
        group,
        ring,
        gem,
        label,
        halo,
        crate,
        beacon,
        ammoShapes,
        speedIcon,
        fireIcon,
        artwork,
      });
      const bubble = new Mesh(
        this.bubbleGeometry,
        new MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      bubble.rotation.x = -Math.PI / 2;
      bubble.visible = false;
      this.group.add(bubble);
      this.bubbles.push(bubble);
    }
    for (let i = 0; i < 96; i++) {
      const spark = new Mesh(this.sparkGeometry, this.sparkMaterial(0xffa437));
      spark.visible = false;
      this.group.add(spark);
      this.sparks.push(spark);
    }
    for (let i = 0; i < 24; i++) {
      const smoke = new Mesh(
        this.smokeGeometry,
        new MeshBasicMaterial({
          color: 0x25364b,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      smoke.visible = false;
      this.group.add(smoke);
      this.smoke.push(smoke);
    }
    for (let i = 0; i < 36; i++) {
      const flake = new Mesh(
        new SphereGeometry(0.08, 4, 3),
        new MeshBasicMaterial({ color: 0xe4f7ff }),
      );
      flake.visible = false;
      this.group.add(flake);
      this.snow.push(flake);
    }
    for (let i = 0; i < 18; i++) {
      const particle = new Mesh(
        new SphereGeometry(0.16, 6, 4),
        this.landingMaterials.water,
      );
      particle.visible = false;
      this.group.add(particle);
      this.landingParticles.push(particle);
    }
    for (let i = 0; i < 48; i++) {
      const colors = [0xff638d, 0xffd54a, 0x59dfff, 0x74f4a8, 0x9b7bff];
      const confetti = new Mesh(
        this.confettiGeometry,
        this.sparkMaterial(colors[i % colors.length] ?? 0xffffff),
      );
      confetti.visible = false;
      this.group.add(confetti);
      this.confetti.push(confetti);
    }
    for (let i = 0; i < 192; i++) {
      const particle = new Mesh(
        new SphereGeometry(0.28, 6, 4),
        new MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
          fog: false,
        }),
      );
      particle.visible = false;
      this.group.add(particle);
      this.fireworks.push(particle);
    }
    for (let i = 0; i < FIREWORKS.length; i++) {
      const ring = new Mesh(
        new RingGeometry(1, 1.025, 48),
        new MeshBasicMaterial({
          color: FIREWORKS[i]!.color,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
          fog: false,
        }),
      );
      ring.visible = false;
      this.group.add(ring);
      this.fireworkRings.push(ring);
    }
    this.shield.scale.y = 0.45;
    this.shield.visible = false;
    this.muzzle.visible = false;
    this.shieldRing.rotation.x = -Math.PI / 2;
    this.shieldRing.visible = false;
    this.ripple.rotation.x = -Math.PI / 2;
    this.ripple.visible = false;
    this.group.add(this.shield, this.shieldRing, this.muzzle, this.ripple);
    this.afterburnerOuter.rotation.x = Math.PI / 2;
    this.afterburnerInner.rotation.x = Math.PI / 2;
    this.group.add(
      this.afterburnerOuter,
      this.afterburnerInner,
      this.afterburnerCore,
    );
    for (let i = 0; i < 24; i++) {
      const tile = new Mesh(
        this.finishGeometry,
        ((i % 12) + Math.floor(i / 12)) % 2 === 0
          ? this.finishLight
          : this.finishDark,
      );
      this.finish.add(tile);
      this.finishTiles.push(tile);
    }
    for (const side of [-1, 1]) {
      const post = new Mesh(this.finishGeometry, this.finishPost);
      post.position.set(side * 7, 2, 0);
      post.scale.set(0.25, 4, 0.25);
      this.finish.add(post);
    }
    const beam = new Mesh(this.finishGeometry, this.finishPost);
    beam.position.y = 4;
    beam.scale.set(14, 0.23, 0.25);
    this.finish.add(beam);
    this.finish.visible = false;
    this.group.add(this.finish);
  }

  switchWorld(): void {
    this.rippleAge = 0;
  }

  update(model: GameModel, dt: number): void {
    const center = roadCenter(
      model.distance - CONFIG.playerZ,
      model.levelConfig.bend,
      model.level,
    );
    const point = (z: number, offset = 0) => {
      const world = model.distance - z;
      return roadPoint(
        world,
        model.distance - CONFIG.playerZ,
        model.levelConfig.bend,
        model.level,
        offset + splitProfile(world, model.level, model.splitBranch).offset,
      );
    };
    for (const [index, particle] of this.landingParticles.entries()) {
      particle.visible = !!model.landing && model.status === 'playing';
      if (!model.landing || !particle.visible) continue;
      particle.material = this.landingMaterials[model.landing.surface];
      const phase = (model.landing.age * 3 + index * 0.37) % 1;
      particle.position.set(
        model.playerX +
          center +
          model.track.offset +
          Math.sin(index * 2.4) * (0.6 + phase * 1.8),
        model.track.height + 0.2 + Math.sin(phase * Math.PI) * 1.1,
        CONFIG.playerZ + 1.2 + phase * 3,
      );
      particle.scale.setScalar(0.5 + phase * 0.8);
    }
    for (const [index, visual] of this.bullets.entries()) {
      const bullet = model.bullets[index];
      visual.visible = bullet?.active ?? false;
      const trail = this.trails[index];
      if (trail) trail.visible = visual.visible;
      if (bullet?.active) {
        const location = projectilePosition(bullet, center);
        const heading = Math.atan2(
          bullet.vx,
          CONFIG.projectileSpeed * CONFIG.worldPace,
        );
        visual.position.set(location.x, 1 + location.height, location.z);
        visual.rotation.y = heading;
        trail?.position.set(
          visual.position.x,
          1 + location.height,
          location.z + 0.8,
        );
        if (trail) trail.rotation.y = heading;
      }
    }
    for (const [index, visual] of this.enemyBullets.entries()) {
      const bullet = model.enemyBullets[index];
      const artwork = this.enemyArtwork[index];
      const mine = this.enemyMineArtwork[index];
      const url = bullet?.active
        ? iconUrl(bullet.kind, model.environment)
        : undefined;
      visual.visible = false;
      if (artwork) artwork.visible = !!url && bullet?.kind !== 'mine';
      if (mine) mine.visible = !!url && bullet?.kind === 'mine';
      const trail = this.enemyTrails[index];
      const glow = this.enemyGlows[index];
      const outer = this.enemyOuterGlows[index];
      if (trail) trail.visible = !!bullet?.active && bullet.kind === 'missile';
      if (glow)
        glow.visible = !!bullet?.active && !url && bullet.kind !== 'mine';
      if (outer)
        outer.visible = !!bullet?.active && !url && bullet.kind !== 'mine';
      if (bullet?.active) {
        const location =
          bullet.kind === 'mine'
            ? { ...point(bullet.z, bullet.x), height: 0 }
            : projectilePosition(bullet, center);
        if (mine && bullet.kind === 'mine' && url) {
          if (mine.material instanceof MeshBasicMaterial)
            setArtwork(mine.material, url);
          mine.position.set(
            location.x,
            0.12 +
              splitProfile(
                model.distance - bullet.z,
                model.level,
                model.splitBranch,
              ).height,
            location.z,
          );
        } else if (artwork && url) {
          setArtwork(artwork.material, url);
          artwork.position.set(location.x, 1 + location.height, location.z);
          artwork.scale.setScalar(bullet.kind === 'missile' ? 2.8 : 1.8);
          artwork.material.rotation = -Math.atan2(bullet.vx, -bullet.vz);
        }
        visual.geometry = this.enemyAmmoGeometry[bullet.kind];
        visual.material = this.enemyAmmoMaterial[bullet.kind];
        visual.scale.setScalar(
          bullet.kind === 'missile' ? 1.4 : bullet.kind === 'mine' ? 1.2 : 1.2,
        );
        visual.position.set(
          location.x,
          (bullet.kind === 'mine' ? 0.15 : 1) + location.height,
          location.z,
        );
        visual.rotation.y = Math.atan2(bullet.vx, bullet.vz);
        glow?.position.set(location.x, 1 + location.height, location.z);
        glow?.rotation.set(0, visual.rotation.y, 0);
        glow?.scale.setScalar(bullet.kind === 'mine' ? 1.4 : 1);
        outer?.position.set(location.x, 1 + location.height, location.z);
        outer?.scale.setScalar(bullet.kind === 'mine' ? 1.8 : 1.5);
        if (trail && bullet.kind !== 'mine') {
          trail.position.set(
            visual.position.x,
            1 + location.height,
            location.z - Math.sign(bullet.vz) * 0.75,
          );
          trail.scale.setScalar(bullet.kind === 'missile' ? 1.8 : 1.1);
          trail.rotation.x = bullet.vz > 0 ? Math.PI / 2 : -Math.PI / 2;
          trail.rotation.z = -Math.atan2(bullet.vx, Math.abs(bullet.vz));
        }
      }
    }
    for (const [index, visual] of this.enemyMuzzles.entries()) {
      const enemy = model.enemies[index];
      visual.visible = !!enemy?.active && enemy.flash > 0;
      const glow = this.enemyMuzzleGlows[index];
      if (glow) glow.visible = visual.visible;
      if (enemy?.active && visual.visible) {
        const direction = Math.sign(CONFIG.playerZ - enemy.z);
        const location = point(enemy.z + direction * 1.8, enemy.x);
        visual.position.set(
          location.x,
          0.8 +
            splitProfile(
              model.distance - enemy.z,
              model.level,
              model.splitBranch,
            ).height,
          location.z,
        );
        visual.scale.setScalar(0.8 + enemy.flash * 3);
        glow?.position.copy(visual.position);
        glow?.scale.setScalar(1.4);
      }
    }
    for (const [index, visual] of this.pickups.entries()) {
      const pickup = model.pickups[index];
      visual.group.visible = pickup?.active ?? false;
      if (pickup?.active) {
        const location = point(pickup.z, pickup.x);
        visual.group.position.set(
          location.x,
          splitProfile(
            model.distance - pickup.z,
            model.level,
            model.splitBranch,
          ).height +
            pickupFloatHeight(
              pickup.kind,
              model.elapsed,
              index,
              model.environment,
              pickup.ammoKind,
            ),
          location.z,
        );
        const url = iconUrl(pickup.kind, model.environment, pickup.ammoKind);
        visual.artwork.visible = !!url;
        visual.artwork.scale.setScalar(pickupIconScale(pickup.kind));
        setArtwork(visual.artwork.material, url);
        visual.ring.material = this.pickupMaterials[pickup.kind];
        visual.gem.material = this.pickupMaterials[pickup.kind];
        visual.label.material = this.labels[pickup.kind];
        if (pickup.kind === 'ammo') {
          const kind = pickup.ammoKind ?? 'bullet';
          visual.label.material = this.ammoLabels[kind];
          for (const [name, shape] of Object.entries(visual.ammoShapes))
            shape.visible = !url && name === kind;
        }
        visual.halo.material = this.pickupMaterials[pickup.kind];
        visual.halo.scale.setScalar(pickup.kind === 'ammo' ? 1.35 : 1);
        const artwork = pickupArtwork(pickup.kind);
        visual.halo.visible = artwork.halo && !url;
        visual.ring.visible = artwork.ring;
        visual.gem.visible = artwork.gem;
        visual.speedIcon.visible = artwork.speed && !url;
        visual.fireIcon.visible = artwork.fire && !url;
        visual.label.visible = artwork.label && !url;
        visual.crate.visible = artwork.ammo && !url;
        visual.beacon.visible = artwork.ammo && !url;
        visual.label.position.y = pickup.kind === 'ammo' ? 1.8 : 1.4;
        visual.ring.rotation.z = model.elapsed;
        visual.gem.rotation.y = model.elapsed * 2;
      }
    }
    this.shield.visible = model.shield > 0 && model.status === 'playing';
    this.shieldRing.visible = this.shield.visible;
    this.shieldRing.position.set(
      model.playerX + center + model.track.offset,
      0.3 + model.track.height,
      CONFIG.playerZ,
    );
    this.shieldRing.scale.setScalar(1.8 + Math.sin(model.elapsed * 5) * 0.08);
    this.shield.position.set(
      model.playerX + center + model.track.offset,
      1.1 + model.track.height,
      CONFIG.playerZ,
    );
    this.shield.scale.set(1 + Math.sin(model.elapsed * 5) * 0.04, 0.45, 1.1);
    this.muzzle.visible =
      model.status === 'playing' && model.fireCooldown > 0.13;
    this.muzzle.position.set(
      model.playerX + center + model.track.offset,
      0.8 + model.track.height,
      CONFIG.playerZ - 2,
    );
    this.muzzle.scale.setScalar(model.fireMultiplier >= 4 ? 1.3 : 0.8);
    this.afterburnerOuter.visible =
      model.afterburner && model.status === 'playing';
    this.afterburnerInner.visible =
      model.afterburner && model.status === 'playing';
    this.afterburnerCore.visible =
      model.afterburner && model.status === 'playing';
    if (model.afterburner) {
      const flicker = 0.9 + Math.sin(model.elapsed * 35) * 0.1;
      const x = model.playerX + center + model.track.offset;
      const length = model.afterburnerLength * flicker;
      this.afterburnerOuter.position.set(
        x,
        0.65 + model.track.height,
        CONFIG.playerZ + 1.8 + length / 2,
      );
      this.afterburnerOuter.scale.set(
        model.afterburnerWidth * 1.4,
        length,
        model.afterburnerWidth,
      );
      this.afterburnerInner.position.set(
        x,
        0.65 + model.track.height,
        CONFIG.playerZ + 1.8 + length * 0.34,
      );
      this.afterburnerInner.scale.set(
        model.afterburnerWidth * 0.8,
        length * 0.7,
        model.afterburnerWidth * 0.8,
      );
      this.afterburnerCore.position.set(
        x,
        0.65 + model.track.height,
        CONFIG.playerZ + 1.8,
      );
      this.afterburnerCore.scale.setScalar(
        (model.turboActive ? 1.8 : 0.75) + Math.sin(model.elapsed * 40) * 0.1,
      );
    }
    let sparkIndex = 0;
    let bubbleIndex = 0;
    let smokeIndex = 0;
    const explosion = model.bursts.find((burst) => burst.kind === 'explosion');
    this.explosionFlash.visible = !!explosion;
    this.explosionRing.visible = !!explosion;
    if (explosion) {
      const location = point(explosion.z, explosion.x);
      this.explosionFlash.position.set(location.x, 1, location.z);
      this.explosionFlash.scale.setScalar(1 + explosion.age * 10);
      if (this.explosionFlash.material instanceof MeshBasicMaterial)
        this.explosionFlash.material.opacity = Math.max(
          0,
          1 - explosion.age * 1.5,
        );
      this.explosionRing.position.set(location.x, 0.3, location.z);
      this.explosionRing.scale.setScalar(1 + explosion.age * 14);
      if (this.explosionRing.material instanceof MeshBasicMaterial)
        this.explosionRing.material.opacity = Math.max(
          0,
          0.9 - explosion.age * 0.8,
        );
    }
    for (const burst of model.bursts) {
      const location = point(burst.z, burst.x);
      const worldX = location.x;
      if (burst.kind === 'pickup') {
        const bubble = this.bubbles[bubbleIndex++];
        if (bubble && bubble.material instanceof MeshBasicMaterial) {
          bubble.visible = true;
          bubble.position.set(worldX, 0.3, location.z);
          bubble.scale.setScalar(1 + burst.age * 4);
          bubble.material.color.setHex(burst.color);
          bubble.material.opacity = Math.max(0, 0.8 - burst.age * 0.65);
        }
      }
      const amount =
        burst.kind === 'explosion'
          ? 64
          : burst.kind === 'enemy'
            ? 18
            : burst.kind === 'collision'
              ? 9
              : 5;
      if (burst.kind === 'enemy' || burst.kind === 'explosion') {
        for (let i = 0; i < (burst.kind === 'explosion' ? 12 : 4); i++) {
          const smoke = this.smoke[smokeIndex++];
          if (!smoke || !(smoke.material instanceof MeshBasicMaterial)) break;
          smoke.visible = true;
          smoke.position.set(
            worldX +
              Math.cos(i * 2.4) *
                burst.age *
                (burst.kind === 'explosion' ? 5 : 2),
            0.7 + burst.age * (burst.kind === 'explosion' ? 4 : 2.5),
            location.z +
              Math.sin(i * 2.4) *
                burst.age *
                (burst.kind === 'explosion' ? 5 : 2),
          );
          smoke.scale.setScalar(
            0.6 + burst.age * (burst.kind === 'explosion' ? 3 : 1.8),
          );
          smoke.material.opacity = Math.max(
            0,
            (burst.kind === 'explosion' ? 0.65 : 0.35) -
              burst.age * (burst.kind === 'explosion' ? 0.45 : 0.23),
          );
        }
      }
      for (let i = 0; i < amount; i++) {
        const spark = this.sparks[sparkIndex++];
        if (!spark) break;
        spark.visible = true;
        spark.material = this.sparkMaterial(
          burst.kind === 'explosion'
            ? [0xff4d3d, 0xffb84d, 0xfff1a1][i % 3]!
            : burst.color,
        );
        const angle = i * 2.4;
        const spread =
          burst.age *
          (burst.kind === 'explosion' ? 12 : burst.kind === 'enemy' ? 6 : 3);
        spark.position.set(
          worldX + Math.cos(angle) * spread,
          0.7 +
            Math.sin(i * 1.4) * burst.age * 3 +
            burst.age * (burst.kind === 'explosion' ? 5 : 2),
          location.z + Math.sin(angle) * spread,
        );
        spark.scale.setScalar(
          Math.max(
            0.01,
            (burst.kind === 'explosion' ? 2.4 : 1.6) -
              burst.age * (burst.kind === 'explosion' ? 1.2 : 1),
          ),
        );
      }
    }
    for (let i = sparkIndex; i < this.sparks.length; i++) {
      const spark = this.sparks[i];
      if (spark) spark.visible = false;
    }
    for (let i = bubbleIndex; i < this.bubbles.length; i++) {
      const bubble = this.bubbles[i];
      if (bubble) bubble.visible = false;
    }
    for (let i = smokeIndex; i < this.smoke.length; i++) {
      const smoke = this.smoke[i];
      if (smoke) smoke.visible = false;
    }
    this.rippleAge += dt;
    this.ripple.visible = this.rippleAge < 0.8;
    this.ripple.position.set(center, 0.2, CONFIG.playerZ);
    this.ripple.scale.setScalar(1 + this.rippleAge * 14);
    if (this.ripple.material instanceof MeshBasicMaterial)
      this.ripple.material.opacity = Math.max(0, 0.5 - this.rippleAge * 0.6);
    this.finish.visible = RACE_DISTANCE - model.distance <= RACE_PACE * 4;
    if (this.finish.visible) {
      const z = model.finishZ;
      const width = roadWidth(model.distance - z);
      const location = point(z);
      this.finish.position.set(location.x, 0.12, location.z);
      this.finish.rotation.y = location.heading;
      for (const [i, tile] of this.finishTiles.entries()) {
        const col = i % 12;
        const row = Math.floor(i / 12);
        tile.position.set(((col - 5.5) * width) / 12, 0, row * 0.65);
        tile.scale.set(width / 12, 0.08, 0.65);
      }
      this.finish.children.slice(24).forEach((object, index) => {
        if (index < 2)
          object.position.x = (index === 0 ? -1 : 1) * (width / 2 + 0.3);
        else object.scale.x = width + 0.6;
      });
    }
    if (model.status !== 'complete') this.confettiAge = 0;
    else this.confettiAge += dt;
    const campaignWin =
      model.status === 'complete' && model.level === LEVELS.length;
    for (const [index, ring] of this.fireworkRings.entries()) {
      const burst = campaignWin
        ? fireworkBurst(index, this.confettiAge)
        : undefined;
      ring.visible = !!burst;
      if (!burst || !(ring.material instanceof MeshBasicMaterial)) continue;
      ring.position.set(center + burst.x, burst.y, burst.z);
      ring.scale.setScalar(0.4 + burst.progress * 9);
      ring.material.opacity = Math.max(0, 0.7 - burst.progress * 0.5);
      for (let particleIndex = 0; particleIndex < 24; particleIndex++) {
        const particle = this.fireworks[index * 24 + particleIndex];
        if (!particle || !(particle.material instanceof MeshBasicMaterial))
          continue;
        const angle = particleIndex * 2.399;
        const spread = (5 + (index % 3)) * burst.progress;
        const lift = Math.sin(particleIndex * 1.7) * spread;
        particle.visible = true;
        particle.position.set(
          center + burst.x + Math.cos(angle) * spread,
          burst.y + lift - burst.progress * burst.progress * 1.4,
          burst.z + Math.sin(angle) * spread * 0.35,
        );
        particle.scale.setScalar(1.2 + (1 - burst.progress / 1.6) * 1.6);
        particle.material.color.setHex(burst.color);
        particle.material.opacity = Math.max(0, 1 - burst.progress / 1.6);
      }
    }
    for (const [index, particle] of this.fireworks.entries()) {
      const burst = campaignWin
        ? fireworkBurst(Math.floor(index / 24), this.confettiAge)
        : undefined;
      if (!burst) particle.visible = false;
    }
    for (const [index, flake] of this.snow.entries()) {
      flake.visible = model.snowActive;
      if (!flake.visible) continue;
      flake.position.set(
        center +
          Math.sin(index * 2.4) * 12 +
          Math.sin(model.elapsed * 2 + index) * 0.7,
        2 + ((((index * 0.7 - model.elapsed * 2) % 6) + 6) % 6),
        CONFIG.playerZ - 12 + ((index * 2.3 + model.elapsed * 4) % 28),
      );
    }
    for (const [i, piece] of this.confetti.entries()) {
      piece.visible =
        model.status === 'complete' &&
        this.confettiAge < celebrationDuration(campaignWin);
      if (!piece.visible) continue;
      const angle = i * 2.4;
      piece.position.set(
        center +
          Math.cos(angle) * (3 + (i % 6)) +
          Math.sin(this.confettiAge * 2 + i) * 2,
        8 - this.confettiAge * 3 + Math.sin(i) * 3,
        CONFIG.playerZ - 3 + Math.sin(angle) * 5,
      );
      piece.rotation.set(this.confettiAge * 4 + i, i, this.confettiAge * 3);
    }
  }

  private sparkMaterial(color: number): MeshBasicMaterial {
    let material = this.sparkMaterials.get(color);
    if (!material) {
      material = new MeshBasicMaterial({ color });
      this.sparkMaterials.set(color, material);
    }
    return material;
  }
}
