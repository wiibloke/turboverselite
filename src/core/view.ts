import {
  AmbientLight,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  WebGLRenderer,
} from 'three';
import { CONFIG, roadCenter, type Environment } from '../config/game.ts';
import { GameModel } from '../game/model.ts';
import { Road } from '../environment/road.ts';
import { createCar } from '../player/car.ts';

export class GameView {
  readonly renderer = new WebGLRenderer({ antialias: true });
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(43, 1, 0.1, 150);
  readonly road = new Road();
  readonly player = createCar();
  readonly enemies = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((index) => {
    const colors = [0x577dff, 0xba60f5, 0xffcf43];
    return createCar((index % 3) + 1, colors[index % 3] ?? 0x577dff);
  });
  environment: Environment = 'real';
  private readonly ambient = new AmbientLight(0xffffff, 2);
  private readonly sun = new DirectionalLight(0xfff0c8, 3);
  private readonly effects = new Group();
  private readonly sparkGeometry = new SphereGeometry(0.17, 5, 4);
  private readonly sparkMaterial = new MeshStandardMaterial({
    color: 0xffd26b,
    emissive: 0xff632d,
  });
  private readonly observer: ResizeObserver | undefined;

  constructor(private readonly viewport: HTMLElement) {
    this.scene.background = new Color(0x173a51);
    this.scene.add(
      this.ambient,
      this.sun,
      this.road.group,
      this.player.group,
      this.effects,
    );
    this.sun.position.set(-15, 25, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -25;
    this.sun.shadow.camera.right = 25;
    this.sun.shadow.camera.top = 35;
    this.sun.shadow.camera.bottom = -35;
    this.sun.shadow.camera.far = 75;
    this.sun.shadow.normalBias = 0.08;
    for (const enemy of this.enemies) {
      enemy.group.visible = false;
      this.scene.add(enemy.group);
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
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

  update(model: GameModel): void {
    this.road.update(model.distance);
    this.player.group.position.set(
      model.playerX + roadCenter(model.distance - CONFIG.playerZ),
      0.05,
      CONFIG.playerZ,
    );
    this.player.group.rotation.y = -model.steering * 0.16;
    this.player.group.rotation.z = -model.steering * 0.035;
    for (const [index, enemy] of model.enemies.entries()) {
      const visual = this.enemies[index];
      if (!visual) continue;
      visual.group.visible = enemy.active;
      visual.group.position.set(
        enemy.x + roadCenter(model.distance - enemy.z),
        0.05,
        enemy.z,
      );
      visual.group.rotation.y =
        enemy.target < enemy.x ? 0.13 : enemy.target > enemy.x ? -0.13 : 0;
    }
    this.effects.clear();
    for (const burst of model.bursts) {
      const amount = burst.kind === 'enemy' ? 9 : 5;
      for (let i = 0; i < amount; i++) {
        const spark = new Mesh(this.sparkGeometry, this.sparkMaterial);
        const angle = i * 2.4;
        spark.position.set(
          burst.x + Math.cos(angle) * burst.age * 4,
          0.6 + burst.age * 2,
          burst.z + Math.sin(angle) * burst.age * 4,
        );
        spark.scale.setScalar(Math.max(0.01, 1.5 - burst.age));
        this.effects.add(spark);
      }
    }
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
    for (const material of materials) material.dispose();
    this.renderer.dispose();
  }

  private resize = (): void => {
    const { width, height } = this.viewport.getBoundingClientRect();
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };
}
