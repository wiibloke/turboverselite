import {
  ACESFilmicToneMapping,
  Color,
  CanvasTexture,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Sprite,
  SpriteMaterial,
  Texture,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CONFIG,
  LEVEL_THEMES,
  splitProfile,
  splitHeading,
  roadCenter,
  roadPoint,
  type Environment,
  type LevelTheme,
} from '../config/game.ts';
import { GameModel } from '../game/model.ts';
import { Road } from '../environment/road.ts';
import { SciFiLandscape } from '../environment/scifi.ts';
import { createCar, setCarEnvironment } from '../player/car.ts';
import { VisualEffects } from '../effects/visuals.ts';
import { renderQuality } from './quality.ts';
import { cameraFraming, cameraTracking, sunPosition } from './camera.ts';
import {
  cloudTexture,
  glowTexture,
  sunTexture,
} from '../environment/textures.ts';

export class GameView {
  readonly renderer = new WebGLRenderer({ antialias: true });
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(55, 1, 0.1, 360);
  readonly road = new Road();
  readonly sciFi = new SciFiLandscape();
  readonly player = createCar();
  readonly enemies = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((index) => {
    const colors = [0x577dff, 0xba60f5, 0xffcf43];
    return createCar((index % 3) + 1, colors[index % 3] ?? 0x577dff);
  });
  environment: Environment = 'real';
  private level = 0;
  private theme: LevelTheme = LEVEL_THEMES[0];
  private readonly ambient = new HemisphereLight(0xb9e7ff, 0x26372b, 1.3);
  private readonly sun = new DirectionalLight(0xffedcf, 2.8);
  private readonly fill = new DirectionalLight(0x8ccfff, 0.8);
  private readonly effects = new VisualEffects();
  private readonly reflectionGenerator = new PMREMGenerator(this.renderer);
  private readonly room = new RoomEnvironment();
  private readonly reflections = this.reflectionGenerator.fromScene(
    this.room,
    0.04,
  );
  private readonly observer: ResizeObserver | undefined;
  private playerFalling = false;
  private readonly skyCanvas = document.createElement('canvas');
  private readonly skyTexture = new CanvasTexture(this.skyCanvas);
  private readonly sunGlow = new Sprite(
    new SpriteMaterial({
      map: glowTexture(),
      color: 0xffd27d,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      depthTest: false,
      fog: false,
      toneMapped: false,
    }),
  );
  private readonly sunCore = new Sprite(
    new SpriteMaterial({
      map: sunTexture(),
      color: 0xfff1bd,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      depthTest: false,
      fog: false,
      toneMapped: false,
    }),
  );
  private readonly cloudMap = cloudTexture();
  private readonly clouds = Array.from(
    { length: 5 },
    () =>
      new Sprite(
        new SpriteMaterial({
          map: this.cloudMap,
          color: 0xffffff,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
          depthTest: false,
          fog: false,
        }),
      ),
  );
  private slowFrames = 0;
  private shadowsDisabled = false;

  constructor(private readonly viewport: HTMLElement) {
    this.skyCanvas.width = 2;
    this.skyCanvas.height = 256;
    this.player.group.visible = false;
    this.scene.background = new Color(0x173a51);
    this.scene.fog = new Fog(0x173a51, 100, 320);
    this.scene.environment = this.reflections.texture;
    this.scene.environmentIntensity = 0.8;
    this.scene.add(
      this.ambient,
      this.sun,
      this.fill,
      this.road.group,
      this.sciFi.group,
      this.player.group,
      this.effects.group,
      this.sunGlow,
      this.sunCore,
      ...this.clouds,
    );
    this.sunGlow.scale.setScalar(48);
    this.sunCore.scale.setScalar(18);
    this.sunCore.renderOrder = 1;
    this.sun.position.set(-15, 25, 8);
    this.fill.position.set(15, 12, -12);
    this.sun.castShadow = true;
    this.sun.target.position.set(0, 0, -45);
    this.scene.add(this.sun.target);
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -45;
    this.sun.shadow.camera.right = 45;
    this.sun.shadow.camera.top = 120;
    this.sun.shadow.camera.bottom = -45;
    this.sun.shadow.camera.far = 180;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.bias = -0.0002;
    for (const enemy of this.enemies) {
      enemy.group.visible = false;
      this.scene.add(enemy.group);
    }
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    if (
      this.renderer.capabilities.maxTextureSize < 2048 ||
      (navigator.hardwareConcurrency ?? 4) < 4
    ) {
      this.shadowsDisabled = true;
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
    }
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    viewport.append(this.renderer.domElement);
    this.camera.position.set(0, 16, 28);
    this.camera.lookAt(0, 1, -8);
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(this.resize);
      this.observer.observe(viewport);
    } else {
      window.addEventListener('resize', this.resize);
    }
    this.resize();
  }

  setEnvironment(environment: Environment): void {
    if (environment === this.environment) return;
    this.environment = environment;
    const sciFi = this.environment === 'sci-fi';
    this.road.setEnvironment(this.environment);
    setCarEnvironment(this.player, this.environment);
    for (const enemy of this.enemies)
      setCarEnvironment(enemy, this.environment);
    this.scene.background = new Color(sciFi ? 0x09172e : 0x173a51);
    this.scene.fog = new Fog(sciFi ? 0x09172e : 0x173a51, 100, 320);
    this.ambient.color.setHex(sciFi ? 0x8cafff : 0xb9e7ff);
    this.ambient.groundColor.setHex(sciFi ? 0x192644 : 0x42513f);
    this.sun.color.setHex(sciFi ? 0x72e5ff : 0xfff0c8);
    this.fill.color.setHex(sciFi ? 0x9e78ff : 0x8ccfff);
    this.applyTheme();
    this.effects.switchWorld();
  }

  update(model: GameModel, dt: number): void {
    const width = this.viewport.clientWidth;
    const height = this.viewport.clientHeight;
    if (
      width &&
      height &&
      Math.abs(this.camera.aspect - width / height) > 0.001
    )
      this.resize();
    if (dt > 0.035 && dt < 0.15) this.slowFrames++;
    else if (dt < 0.025) this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 45 && !this.shadowsDisabled) {
      this.shadowsDisabled = true;
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
    }
    if (this.level !== model.level) {
      this.level = model.level;
      this.theme = this.road.setTheme(model.level);
      this.applyTheme();
    }
    this.road.update(
      model.distance,
      model.levelJumps,
      model.levelConfig.bend,
      model.levelPatches,
      model.realElapsed,
      model.levelObstacles,
      model.level,
      model.playerX,
    );
    this.road.setOcclusion(
      model.distance - CONFIG.playerZ,
      model.level,
      model.splitBranch,
    );
    this.sciFi.update(
      model.distance,
      model.realElapsed,
      model.levelConfig.bend,
      model.level,
    );
    const center = roadCenter(
      model.distance - CONFIG.playerZ,
      model.levelConfig.bend,
      model.level,
    );
    const track = model.track;
    const camera = cameraTracking(
      model.distance - CONFIG.playerZ,
      model.levelConfig.bend,
      model.level,
      model.splitBranch,
      this.camera.position.y,
    );
    this.camera.position.x = camera.x;
    this.camera.lookAt(camera.lookX, 1, -8);
    const sun = sunPosition(
      model.distance - CONFIG.playerZ,
      model.level,
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
    );
    this.sunGlow.position.set(sun.x, sun.y, sun.z);
    this.sunCore.position.copy(this.sunGlow.position);
    this.sunGlow.visible = this.environment === 'real' && sun.visible;
    this.sunCore.visible = this.sunGlow.visible;
    for (const [index, cloud] of this.clouds.entries()) {
      const count =
        this.theme.weather === 'mist' || this.theme.weather === 'rain'
          ? 5
          : this.theme.weather === 'snow'
            ? 4
            : 3;
      cloud.visible = this.environment === 'real' && index < count;
      const base = (index - 2) * 42;
      const drift = ((model.distance * 0.12 + index * 31) % 180) - 90;
      cloud.position.set(
        this.camera.position.x + base + drift,
        this.camera.position.y + 8 + (index % 3) * 5,
        this.camera.position.z - 155 - index * 8,
      );
      cloud.scale.set(32 + (index % 2) * 12, 10 + (index % 3) * 2, 1);
    }
    const falling = model.crashReason === 'jump' && model.fallTimer > 0;
    if (falling !== this.playerFalling) {
      this.playerFalling = falling;
      this.player.group.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        object.renderOrder = falling ? 20 : 0;
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        for (const material of materials) material.depthTest = !falling;
      });
    }
    const progress = model.fallProgress;
    this.player.group.position.set(
      model.playerX + center,
      falling
        ? model.fallStartHeight +
            Math.sin(progress * Math.PI) * 1.4 -
            progress * progress * 8
        : 0.05 +
            (model.jump
              ? Math.sin(model.jump.progress * Math.PI) ** 2 * 3.8
              : 0) +
            (model.offRoad ? Math.sin(model.elapsed * 30) * 0.12 : 0) +
            (model.landing
              ? model.landing.surface === 'water'
                ? -0.08 * Math.min(1, model.landing.age / 0.3)
                : -0.04 * Math.min(1, model.landing.age / 0.3)
              : 0),
      CONFIG.playerZ - (falling ? progress * 4 : 0),
    );
    this.player.group.position.x += track.offset;
    this.player.group.position.y += track.height;
    this.player.group.visible =
      (model.status === 'playing' || falling || model.explosionTimer > 0.8) &&
      (model.respawnTimer <= 0 ||
        model.respawnTimer < CONFIG.respawnDuration / 2);
    this.player.group.scale.setScalar(
      falling
        ? 1 - progress * 0.55
        : model.explosionTimer > 0
          ? 1 - (1.2 - model.explosionTimer) * 0.5
          : 1,
    );
    this.player.group.rotation.y =
      -Math.max(
        -1,
        Math.min(
          1,
          (model.steering * CONFIG.steerSpeed + model.cornerDrift) /
            CONFIG.steerSpeed,
        ),
      ) *
        0.16 +
      model.spinAngle;
    this.player.group.rotation.z =
      -model.steering * 0.035 +
      (model.offRoad ? -Math.sign(model.playerX) * 0.15 : 0) +
      (falling ? progress * 0.7 : 0) +
      (model.landing ? Math.sin(model.landing.age * 12) * 0.06 : 0);
    this.player.group.rotation.x = falling ? -progress * 0.8 : 0;
    for (const [index, enemy] of model.enemies.entries()) {
      const visual = this.enemies[index];
      if (!visual) continue;
      visual.group.visible = enemy.active;
      const location = roadPoint(
        model.distance - enemy.z,
        model.distance - CONFIG.playerZ,
        model.levelConfig.bend,
        model.level,
        enemy.x +
          splitProfile(model.distance - enemy.z, model.level, model.splitBranch)
            .offset,
      );
      visual.group.position.set(
        location.x,
        0.05 +
          splitProfile(model.distance - enemy.z, model.level, model.splitBranch)
            .height,
        location.z,
      );
      visual.group.rotation.y =
        location.heading +
        splitHeading(model.distance - enemy.z, model.level, model.splitBranch) +
        (enemy.target < enemy.x ? 0.13 : enemy.target > enemy.x ? -0.13 : 0);
    }
    this.effects.update(model, dt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.observer?.disconnect();
    window.removeEventListener('resize', this.resize);
    const geometries = new Set<import('three').BufferGeometry>();
    const materials = new Set<import('three').Material>();
    this.scene.traverse((object) => {
      if (object instanceof Mesh) {
        geometries.add(object.geometry);
        if (Array.isArray(object.material)) {
          for (const material of object.material) materials.add(material);
        } else {
          materials.add(object.material);
        }
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) {
      if (
        material instanceof MeshStandardMaterial ||
        material instanceof MeshBasicMaterial
      ) {
        if (material.map instanceof Texture) material.map.dispose();
      }
      material.dispose();
    }
    this.reflections.dispose();
    this.reflectionGenerator.dispose();
    this.room.dispose();
    this.skyTexture.dispose();
    this.sciFi.nebula.dispose();
    this.sunGlow.material.map?.dispose();
    this.sunGlow.material.dispose();
    this.sunCore.material.map?.dispose();
    this.sunCore.material.dispose();
    this.cloudMap.dispose();
    for (const cloud of this.clouds) cloud.material.dispose();
    this.renderer.dispose();
  }

  private resize = (): void => {
    const { width, height } = this.viewport.getBoundingClientRect();
    if (!width || !height) return;
    const quality = renderQuality(
      width,
      window.devicePixelRatio || 1,
      window.matchMedia?.('(pointer: coarse)').matches ?? false,
    );
    this.renderer.setPixelRatio(quality.pixelRatio);
    if (this.sun.shadow.mapSize.x !== quality.shadowSize) {
      this.sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.scene.environmentIntensity = quality.reflectionIntensity;
    if (this.shadowsDisabled) {
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
    }
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = 55;
    const framing = cameraFraming(width, height);
    this.camera.position.y = framing.y;
    this.camera.position.z = framing.z;
    this.camera.updateProjectionMatrix();
  };

  private applyTheme(): void {
    if (this.environment === 'sci-fi') {
      this.scene.background = this.sciFi.nebula;
      this.scene.fog = new Fog(0x090d24, 90, 320);
      this.ambient.color.setHex(0x8cafff);
      this.ambient.groundColor.setHex(0x192644);
      this.sun.color.setHex(0x72e5ff);
      this.fill.color.setHex(0x9e78ff);
      this.sunGlow.visible = false;
      this.sunCore.visible = false;
      this.sciFi.group.visible = true;
      return;
    }
    this.sciFi.group.visible = false;
    this.sunGlow.visible = true;
    this.sunCore.visible = true;
    const context = this.skyCanvas.getContext('2d');
    if (context) {
      const gradient = context.createLinearGradient(
        0,
        0,
        0,
        this.skyCanvas.height,
      );
      gradient.addColorStop(
        0,
        this.theme.weather === 'mist' || this.theme.weather === 'rain'
          ? '#4d8fbd'
          : '#3d9bea',
      );
      gradient.addColorStop(0.18, '#b5e4ff');
      gradient.addColorStop(1, '#b5e4ff');
      context.fillStyle = gradient;
      context.fillRect(0, 0, this.skyCanvas.width, this.skyCanvas.height);
      this.skyTexture.needsUpdate = true;
      this.scene.background = this.skyTexture;
    }
    this.scene.fog = new Fog(
      this.theme.weather === 'mist' || this.theme.weather === 'rain'
        ? 0x7fa6bd
        : 0x9bc8df,
      this.theme.weather === 'mist' ? 75 : 100,
      this.theme.weather === 'mist' ? 260 : 320,
    );
    this.ambient.color.setHex(this.theme.light);
    this.sun.color.setHex(this.theme.light);
    const sunColor =
      this.theme.weather === 'heat'
        ? 0xffa437
        : this.theme.weather === 'clear'
          ? 0xffd27d
          : 0xe8f7ff;
    this.sunGlow.material.color.setHex(sunColor);
    this.sunCore.material.color.setHex(
      this.theme.weather === 'heat' ? 0xffe1a3 : 0xfff4d6,
    );
  }
}
