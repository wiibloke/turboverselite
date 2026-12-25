import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Texture,
  WebGLRenderer,
} from 'three';
import { CONFIG, roadCenter, type Environment } from '../config/game.ts';
import { GameModel } from '../game/model.ts';
import { Road } from '../environment/road.ts';
import { createCar } from '../player/car.ts';
import { VisualEffects } from '../effects/visuals.ts';

export class GameView {
  readonly renderer = new WebGLRenderer({ antialias: true });
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(48, 1, 0.1, 150);
  readonly road = new Road();
  readonly player = createCar();
  readonly enemies = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((index) => {
    const colors = [0x577dff, 0xba60f5, 0xffcf43];
    return createCar((index % 3) + 1, colors[index % 3] ?? 0x577dff);
  });
  environment: Environment = 'real';
  private readonly ambient = new HemisphereLight(0xb9e7ff, 0x42513f, 2.1);
  private readonly sun = new DirectionalLight(0xffedcf, 3.3);
  private readonly fill = new DirectionalLight(0x8ccfff, 1.25);
  private readonly effects = new VisualEffects();
  private readonly observer: ResizeObserver | undefined;
  private playerFalling = false;

  constructor(private readonly viewport: HTMLElement) {
    this.player.group.visible = false;
    this.scene.background = new Color(0x173a51);
    this.scene.fog = new Fog(0x173a51, 65, 130);
    this.scene.add(
      this.ambient,
      this.sun,
      this.fill,
      this.road.group,
      this.player.group,
      this.effects.group,
    );
    this.sun.position.set(-15, 25, 8);
    this.fill.position.set(15, 12, -12);
    this.sun.castShadow = true;
    this.sun.target.position.set(0, 0, -25);
    this.scene.add(this.sun.target);
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -45;
    this.sun.shadow.camera.right = 45;
    this.sun.shadow.camera.top = 65;
    this.sun.shadow.camera.bottom = -45;
    this.sun.shadow.camera.far = 130;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.bias = -0.0002;
    for (const enemy of this.enemies) {
      enemy.group.visible = false;
      this.scene.add(enemy.group);
    }
    this.renderer.setPixelRatio(
      Math.min(4, (window.devicePixelRatio || 1) * 2),
    );
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    viewport.append(this.renderer.domElement);
    this.camera.position.set(0, 34, 32);
    this.camera.lookAt(0, 0, -12);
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
    this.scene.background = new Color(sciFi ? 0x09172e : 0x173a51);
    this.scene.fog = new Fog(sciFi ? 0x09172e : 0x173a51, 65, 130);
    this.ambient.color.setHex(sciFi ? 0x8cafff : 0xb9e7ff);
    this.ambient.groundColor.setHex(sciFi ? 0x192644 : 0x42513f);
    this.sun.color.setHex(sciFi ? 0x72e5ff : 0xfff0c8);
    this.fill.color.setHex(sciFi ? 0x9e78ff : 0x8ccfff);
    this.effects.switchWorld();
  }

  update(model: GameModel, dt: number): void {
    this.road.update(
      model.distance,
      model.levelJumps,
      model.levelConfig.bend,
      model.levelPatches,
    );
    const center = roadCenter(
      model.distance - CONFIG.playerZ,
      model.levelConfig.bend,
    );
    this.camera.position.x = center * 0.65;
    this.camera.lookAt(
      roadCenter(model.distance + 18, model.levelConfig.bend) * 0.65,
      0,
      -12,
    );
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
            (model.jump ? Math.sin(model.jump.progress * Math.PI) * 3.8 : 0) +
            (model.offRoad ? Math.sin(model.elapsed * 30) * 0.12 : 0) +
            (model.landing
              ? model.landing.surface === 'water'
                ? -0.08
                : -0.04
              : 0),
      CONFIG.playerZ - (falling ? progress * 4 : 0),
    );
    this.player.group.visible =
      (model.status === 'playing' || falling) &&
      (model.respawnTimer <= 0 ||
        model.respawnTimer < CONFIG.respawnDuration / 2);
    this.player.group.scale.setScalar(falling ? 1 - progress * 0.55 : 1);
    this.player.group.rotation.y = -model.steering * 0.16 + model.spinAngle;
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
      visual.group.position.set(
        enemy.x + roadCenter(model.distance - enemy.z, model.levelConfig.bend),
        0.05,
        enemy.z,
      );
      visual.group.rotation.y =
        enemy.target < enemy.x ? 0.13 : enemy.target > enemy.x ? -0.13 : 0;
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
    this.renderer.dispose();
  }

  private resize = (): void => {
    const { width, height } = this.viewport.getBoundingClientRect();
    if (!width || !height) return;
    this.renderer.setPixelRatio(
      Math.min(4, (window.devicePixelRatio || 1) * 2),
    );
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = Math.max(
      38,
      Math.min(48, 48 - (this.camera.aspect - 0.65) * 15),
    );
    this.camera.updateProjectionMatrix();
  };
}
