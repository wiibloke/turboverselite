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
  Object3D,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SpotLight,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
  WebGLRenderTarget,
  NoToneMapping,
  Vector3,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CONFIG,
  LEVEL_THEMES,
  splitHeading,
  splitProfile,
  roadCenter,
  roadPoint,
  tunnelSkyOccluded,
  breakerTunnel,
  type Environment,
  type LevelTheme,
} from '../config/game.ts';
import { GameModel } from '../game/model.ts';
import { Road } from '../environment/road.ts';
import { SciFiLandscape } from '../environment/scifi.ts';
import {
  clipWorld,
  worldBoundaryPlanes,
  worldFog,
  worldSkyTexture,
} from '../environment/world-preview.ts';
import {
  alignCarHeadlights,
  createCar,
  setCarEnvironment,
  setCarLighting,
} from '../player/car.ts';
import { VisualEffects } from '../effects/visuals.ts';
import { SpaceVisual } from '../effects/space.ts';
import { BreakerVisual } from '../effects/breaker.ts';
import {
  breakerChaseFraming,
  breakerPortal,
  breakerTransition,
} from '../game/breaker.ts';
import {
  SPACE,
  spaceCameraBlend,
  spaceCombatFov,
  spaceLaunchMotion,
  spaceReturnMotion,
  spaceRoadVisible,
} from '../game/space.ts';
import { headlightPoint, RoadHeadlights } from '../effects/headlights.ts';
import {
  lowGraphics,
  renderQuality,
  weatherGraphics,
  type QualitySetting,
} from './quality.ts';
import {
  cameraFraming,
  type CameraView,
  cameraTracking,
  nextCameraView,
  cameraRearBlend,
  cameraRearLookZ,
  cameraTransitionBlend,
  cameraTopDownFraming,
  cameraWheelFraming,
  cameraTunnel,
  cameraTunnelExitZ,
  availableCameraView,
  sunPosition,
} from './camera.ts';
import { headlightStrength, levelLighting } from './lighting.ts';
import {
  cloudTexture,
  glowTexture,
  sunTexture,
} from '../environment/textures.ts';

export class GameView {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(55, 1, 0.1, 360);
  readonly road = new Road();
  readonly sciFi = new SciFiLandscape();
  private previewRoad: Road | undefined;
  private previewEnvironment: Environment | undefined;
  private previewLevel = 0;
  private worldClipTarget: Environment | undefined;
  private readonly worldForeground = new Plane();
  private readonly worldDestination = new Plane();
  private readonly worldBackdrop = new Mesh(
    new PlaneGeometry(1000, 1000),
    new MeshBasicMaterial({
      color: 0x09172e,
      map: worldSkyTexture(),
      transparent: true,
      fog: false,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  readonly player = createCar();
  readonly enemies = Array.from({ length: CONFIG.enemyPool }, (_, index) => {
    const colors = [0x577dff, 0xba60f5, 0xffcf43];
    return createCar((index % 3) + 1, colors[index % 3] ?? 0x577dff);
  });
  environment: Environment = 'real';
  cameraView: CameraView = 1;
  private cameraMix = cameraRearBlend(1);
  private cameraTransitionTime = Infinity;
  private readonly cameraFromPosition = new Vector3();
  private readonly cameraFromLook = new Vector3();
  private readonly cameraDirection = new Vector3();
  private readonly cameraTargetPosition = new Vector3();
  private readonly cameraTargetLook = new Vector3();
  private readonly cameraBasePosition = new Vector3();
  private readonly cameraBaseLook = new Vector3();
  private cameraFromFov = 55;
  private level = 0;
  private theme: LevelTheme = LEVEL_THEMES[0];
  private lighting = levelLighting(this.theme);
  private reflectionBase = 0.5;
  private readonly ambient = new HemisphereLight(0xb9e7ff, 0x26372b, 1.3);
  private readonly sun = new DirectionalLight(0xffedcf, 2.8);
  private readonly fill = new DirectionalLight(0x8ccfff, 0.8);
  private readonly headlights = [-1, 1].map((side) => ({
    side,
    light: new SpotLight(0xd8f4ff, 0, 52, Math.PI / 4, 0.75, 1.1),
    target: new Object3D(),
  }));
  private currentHeadlightStrength = 0;
  private readonly roadHeadlights = new RoadHeadlights();
  private readonly effects = new VisualEffects();
  private readonly space = new SpaceVisual();
  private readonly breaker = new BreakerVisual();
  private readonly breakerBackground = new Color(0x050b16);
  private breakerCameraMode = false;
  private readonly reflectionGenerator: PMREMGenerator;
  private readonly room = new RoomEnvironment();
  private readonly reflections: WebGLRenderTarget;
  private readonly contextAntialias: boolean;
  private lowTarget: WebGLRenderTarget | undefined;
  private readonly blitCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly blitScene = new Scene();
  private readonly blitMaterial = new MeshBasicMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: true,
  });
  private readonly blit = new Mesh(new PlaneGeometry(2, 2), this.blitMaterial);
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
      depthTest: true,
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
      depthTest: true,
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
  private qualitySetting: QualitySetting = 'auto';
  private lowPower = false;
  private resolutionScale = 1;
  private shadowElapsed = 0;
  private staticRenderPending = true;
  private spaceActive = false;
  private readonly spaceBackground = new Color(0x050b20);
  private readonly transitionOverlay = new Mesh(
    new PlaneGeometry(2, 2),
    new MeshBasicMaterial({
      color: 0x050b20,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  private readonly transitionCamera = new Vector3();
  private readonly transitionLook = new Vector3();
  private readonly transitionPlayer = new Vector3();
  private readonly spaceCamera = new Vector3();
  private readonly spaceLook = new Vector3(0, 0, -16);
  private readonly spacePlayer = new Vector3();
  private readonly roadLook = new Vector3();
  private transitionStarted = false;
  private transitionFov = 62;
  private transitionPitch = 0;
  private transitionYaw = 0;
  private transitionRoll = 0;
  private transitionScale = 1;
  private playerTransition = false;

  constructor(
    private readonly viewport: HTMLElement,
    antialias = true,
  ) {
    this.renderer = new WebGLRenderer({
      antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.localClippingEnabled = true;
    this.contextAntialias = !!this.renderer.getContext().getContextAttributes()
      ?.antialias;
    this.reflectionGenerator = new PMREMGenerator(this.renderer);
    this.reflections = this.reflectionGenerator.fromScene(this.room, 0.04);
    this.blitScene.add(this.blit);
    this.skyCanvas.width = 512;
    this.skyCanvas.height = 256;
    this.skyTexture.colorSpace = SRGBColorSpace;
    this.player.group.visible = false;
    this.transitionOverlay.visible = false;
    this.transitionOverlay.renderOrder = 1000;
    this.worldBackdrop.visible = false;
    this.worldBackdrop.renderOrder = -1;
    this.worldBackdrop.material.clippingPlanes = [this.worldDestination];
    this.scene.background = new Color(0x173a51);
    this.scene.fog = new Fog(0x173a51, 100, 320);
    this.scene.environment = this.reflections.texture;
    this.scene.environmentIntensity = 0.8;
    this.scene.add(
      this.ambient,
      this.sun,
      this.fill,
      ...this.headlights.flatMap(({ light, target }) => [light, target]),
      this.roadHeadlights.group,
      this.road.group,
      this.sciFi.group,
      this.worldBackdrop,
      this.player.group,
      this.effects.group,
      this.breaker.group,
      this.space.group,
      this.space.ramp,
      this.space.banner,
      this.transitionOverlay,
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
    for (const { light, target } of this.headlights) light.target = target;
    for (const enemy of this.enemies) {
      enemy.group.visible = false;
      this.scene.add(enemy.group);
    }
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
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
    this.camera.position.set(0, 9.25, 25.75);
    this.camera.lookAt(0, 1, -5);
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(this.resize);
      this.observer.observe(viewport);
    } else {
      window.addEventListener('resize', this.resize);
    }
    this.resize();
  }

  setEnvironment(
    environment: Environment,
    transition = false,
    reducedMotion = false,
  ): void {
    if (environment === this.environment) return;
    this.environment = environment;
    const sciFi = this.environment === 'sci-fi';
    this.road.setEnvironment(this.environment);
    setCarEnvironment(this.player, this.environment);
    for (const enemy of this.enemies)
      setCarEnvironment(enemy, this.environment);
    this.applyCarQuality();
    this.scene.background = new Color(sciFi ? 0x09172e : 0x173a51);
    this.scene.fog = new Fog(sciFi ? 0x09172e : 0x173a51, 100, 320);
    this.ambient.color.setHex(sciFi ? 0x8cafff : 0xb9e7ff);
    this.ambient.groundColor.setHex(sciFi ? 0x192644 : 0x42513f);
    this.sun.color.setHex(sciFi ? 0x72e5ff : 0xfff0c8);
    this.fill.color.setHex(sciFi ? 0x9e78ff : 0x8ccfff);
    this.applyTheme();
    if (transition) this.effects.switchWorld(environment, reducedMotion);
  }

  cycleCameraView(): CameraView {
    return this.setCameraView(
      nextCameraView(this.cameraView, this.lowGraphics),
    );
  }

  setCameraView(view: number): CameraView {
    const available = availableCameraView(view, this.lowGraphics);
    if (available === this.cameraView) return available;
    if (!this.spaceActive) {
      this.cameraFromPosition.copy(this.camera.position);
      this.cameraFromLook
        .copy(this.camera.position)
        .add(
          this.camera
            .getWorldDirection(this.cameraDirection)
            .multiplyScalar(30),
        );
      this.cameraFromFov = this.camera.fov;
      this.cameraTransitionTime = 0;
    }
    this.cameraView = available;
    return this.cameraView;
  }

  get lowGraphics(): boolean {
    return lowGraphics(this.qualitySetting, this.lowPower);
  }

  private renderScene(): void {
    if (!this.lowGraphics || !this.contextAntialias) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const width = this.renderer.domElement.width;
    const height = this.renderer.domElement.height;
    if (
      !this.lowTarget ||
      this.lowTarget.width !== width ||
      this.lowTarget.height !== height
    ) {
      this.lowTarget?.dispose();
      this.lowTarget = new WebGLRenderTarget(width, height, {
        samples: 0,
        depthBuffer: true,
      });
    }
    const toneMapping = this.renderer.toneMapping;
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.setRenderTarget(this.lowTarget);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.toneMapping = toneMapping;
    this.blitMaterial.map = this.lowTarget.texture;
    this.renderer.render(this.blitScene, this.blitCamera);
  }

  private applyCameraTransition(dt: number, look: Vector3): void {
    if (this.cameraTransitionTime === Infinity) {
      this.camera.lookAt(look);
      return;
    }
    this.cameraTransitionTime += dt;
    const blend = cameraTransitionBlend(this.cameraTransitionTime);
    this.cameraTargetPosition.copy(this.camera.position);
    const targetFov = this.camera.fov;
    this.camera.position.lerpVectors(
      this.cameraFromPosition,
      this.cameraTargetPosition,
      blend,
    );
    this.camera.fov =
      this.cameraFromFov + (targetFov - this.cameraFromFov) * blend;
    this.camera.updateProjectionMatrix();
    this.cameraTargetLook.lerpVectors(this.cameraFromLook, look, blend);
    this.camera.lookAt(this.cameraTargetLook);
    if (blend >= 1) this.cameraTransitionTime = Infinity;
  }

  private setPlayerTransition(active: boolean): void {
    if (this.playerTransition === active) return;
    this.playerTransition = active;
    this.player.group.traverse((object) => {
      if (object instanceof Mesh) object.renderOrder = active ? 1002 : 0;
    });
  }

  private updateTransitionOverlay(
    launch: number,
    blend: number,
    active: boolean,
  ): void {
    const fade = Math.max(0, Math.min(1, (launch - 0.45) / 0.55));
    this.transitionOverlay.visible = active;
    if (!active) return;
    this.transitionOverlay.material.opacity =
      0.55 * (launch > 0 ? fade : 1 - blend);
    this.transitionOverlay.position.copy(this.camera.position);
    this.transitionOverlay.quaternion.copy(this.camera.quaternion);
    this.transitionOverlay.translateZ(-0.6);
  }

  private updateWorldPreview(
    model: GameModel,
    distance: number,
    roadVisible: boolean,
  ): void {
    const boundary =
      roadVisible &&
      !model.space.active &&
      !model.breaker.active &&
      !model.breakerTravel
        ? model.worldBoundary
        : undefined;
    if (boundary) {
      const planes = worldBoundaryPlanes(
        boundary.at,
        distance - CONFIG.playerZ,
        model.levelConfig.bend,
        model.level,
      );
      this.worldForeground.copy(planes.foreground);
      this.worldDestination.copy(planes.destination);
      if (!this.previewRoad) {
        this.previewRoad = new Road(true);
        this.previewRoad.group.name = 'destination-road';
        this.previewRoad.setDetail(
          this.qualitySetting === 'ultra' ? 'ultra' : 'standard',
        );
        this.previewRoad.setLowGraphics(this.lowGraphics);
        this.previewRoad.setWeatherGraphics(false);
        clipWorld(this.previewRoad.group, this.worldDestination);
        worldFog(this.previewRoad.group, false);
        this.scene.add(this.previewRoad.group);
      }
      if (this.previewEnvironment !== boundary.target) {
        this.previewRoad.setEnvironment(boundary.target);
        this.previewEnvironment = boundary.target;
      }
      if (this.previewLevel !== model.level) {
        this.previewRoad.setTheme(model.level);
        this.previewLevel = model.level;
      }
      this.previewRoad.group.visible = true;
      this.previewRoad.update(
        distance,
        [],
        model.levelConfig.bend,
        [],
        model.realElapsed,
        [],
        model.level,
        model.playerX,
        undefined,
        model.splitBranch,
      );
      const sign = roadPoint(
        boundary.at,
        distance - CONFIG.playerZ,
        model.levelConfig.bend,
        model.level,
      );
      this.worldBackdrop.position.set(
        sign.x - Math.sin(sign.heading) * 150,
        0,
        sign.z - Math.cos(sign.heading) * 150,
      );
      this.worldBackdrop.rotation.y = sign.heading;
      this.worldBackdrop.material.color.setHex(
        boundary.target === 'sci-fi' ? 0x09172e : this.theme.sky,
      );
    } else if (this.previewRoad) {
      this.previewRoad.group.visible = false;
    }
    if (this.worldClipTarget !== boundary?.target) {
      clipWorld(
        this.road.group,
        boundary ? this.worldForeground : undefined,
        true,
      );
      clipWorld(
        this.sciFi.group,
        boundary
          ? boundary.target === 'sci-fi'
            ? this.worldDestination
            : this.worldForeground
          : undefined,
      );
      for (const sprite of [this.sunGlow, this.sunCore, ...this.clouds])
        clipWorld(sprite, boundary ? this.worldForeground : undefined);
      worldFog(this.sciFi.group, !boundary || boundary.target !== 'sci-fi');
      this.worldClipTarget = boundary?.target;
    }
    this.worldBackdrop.visible = !!boundary;
    this.sciFi.group.visible =
      roadVisible &&
      (model.environment === 'sci-fi' || boundary?.target === 'sci-fi');
  }

  update(model: GameModel, dt: number): void {
    const launch = model.space.active && model.space.phase === 'launch';
    const battle = model.space.active && !launch;
    this.viewport.dataset.camera =
      model.breaker.active || model.breakerTravel
        ? 'breaker'
        : model.space.active
          ? 'space'
          : String(this.cameraView);
    this.viewport.style.setProperty(
      '--wheel-angle',
      `${(model.steeringVelocity / CONFIG.steerSpeed) * 65}deg`,
    );
    const transitioning =
      model.space.active &&
      model.space.phase === 'flight' &&
      model.space.phaseTime < SPACE.cameraTransitionDuration;
    const transitionBlend = transitioning
      ? spaceCameraBlend(model.space.phaseTime)
      : 0;
    const launchMotion = launch
      ? spaceLaunchMotion(model.space.phaseTime, model.playerX)
      : undefined;
    const roadVisible = spaceRoadVisible(
      model.space.active,
      model.space.phase,
      model.space.phaseTime,
    );
    const travel = model.breakerTravel !== undefined;
    this.breakerCameraMode = model.breaker.active || travel;
    const travelProgress = model.breakerTravelProgress;
    const breakerMotion = breakerTransition(
      model.breakerTravel,
      travelProgress,
      model.breaker.active,
    );
    const portal = breakerPortal(model.breakerTravel, travelProgress);
    const visualDistance = model.breaker.active
      ? model.breakerArenaWorld + CONFIG.playerZ
      : model.distance + model.breakerTravelDistance;
    const visualTrack = splitProfile(
      visualDistance - CONFIG.playerZ,
      model.level,
      model.splitBranch,
      model.environment,
    );
    const breakerRoadOffset = travel
      ? model.breakerTravelHeight - visualTrack.height
      : 0;
    const spaceCenter = roadCenter(
      model.distance - CONFIG.playerZ,
      model.levelConfig.bend,
      model.level,
    );
    const spaceHeight = model.track.height + 3;
    this.space.group.position.set(
      launch || transitioning ? spaceCenter * (1 - transitionBlend) : 0,
      launch || transitioning ? spaceHeight * (1 - transitionBlend) : 0,
      0,
    );
    this.setPlayerTransition(launch || transitioning);
    this.road.group.visible = roadVisible && breakerMotion.reveal < 0.98;
    this.sciFi.group.visible = roadVisible && model.environment === 'sci-fi';
    this.effects.group.visible = roadVisible && !model.breaker.active;
    this.space.update(model, dt);
    this.road.setBreaker(
      model.breaker.active,
      (breakerTunnel(model.level)?.lanes ?? 0) >= 4,
    );
    this.road.setTunnelShellVisibility(!travel || breakerMotion.camera < 0.25);
    if (model.breaker.active) this.scene.background = this.breakerBackground;
    else if (!travel && this.scene.background === this.breakerBackground)
      this.applyTheme();
    const trackDrop =
      launchMotion?.trackDrop ??
      (transitioning ? 65 + transitionBlend * 25 : 0);
    this.road.group.position.y = -trackDrop + breakerRoadOffset;
    this.space.ramp.position.y = -trackDrop;
    this.player.spaceship.visible = model.space.active;
    if (battle) {
      this.cameraTransitionTime = Infinity;
      const width = this.viewport.clientWidth;
      const height = this.viewport.clientHeight;
      if (
        width &&
        height &&
        Math.abs(this.camera.aspect - width / height) > 0.001
      )
        this.resize();
      this.spaceActive = true;
      if (transitioning) {
        if (!this.transitionStarted) {
          this.transitionStarted = true;
          this.transitionCamera.copy(this.camera.position);
          this.transitionLook.copy(this.roadLook);
          this.transitionPlayer.copy(this.player.group.position);
          this.transitionPitch = this.player.group.rotation.x;
          this.transitionYaw = this.player.group.rotation.y;
          this.transitionRoll = this.player.group.rotation.z;
          this.transitionScale = this.player.group.scale.x;
          this.transitionFov = this.camera.fov;
        }
        this.scene.backgroundIntensity = 1 - transitionBlend;
      } else {
        this.scene.background = this.spaceBackground;
        this.scene.backgroundIntensity = 1;
      }
      const aspect = this.camera.aspect;
      const scale = Math.max(1, 0.78 / aspect);
      this.spaceCamera.set(0, 52 * scale, 34 * scale);
      if (transitioning) {
        this.camera.position.lerpVectors(
          this.transitionCamera,
          this.spaceCamera,
          transitionBlend,
        );
        this.camera.fov =
          this.transitionFov + (60 - this.transitionFov) * transitionBlend;
      } else {
        this.camera.position.copy(this.spaceCamera);
        this.camera.fov = spaceCombatFov(
          model.space.phase,
          model.space.phaseTime,
        );
      }
      this.camera.updateProjectionMatrix();
      if (transitioning) {
        const look = this.transitionLook
          .clone()
          .lerp(this.spaceLook, transitionBlend);
        this.camera.lookAt(look);
      } else this.camera.lookAt(this.spaceLook);
      this.player.group.visible = true;
      this.spacePlayer.set(
        model.space.playerX,
        model.space.phase === 'return'
          ? 0.6 - model.space.phaseTime * 0.8
          : 0.6,
        SPACE.playerZ,
      );
      if (transitioning) {
        this.player.group.position.lerpVectors(
          this.transitionPlayer,
          this.spacePlayer,
          transitionBlend,
        );
        this.player.group.rotation.x =
          this.transitionPitch * (1 - transitionBlend);
        this.player.group.rotation.y =
          this.transitionYaw * (1 - transitionBlend);
        this.player.group.rotation.z =
          this.transitionRoll * (1 - transitionBlend);
        this.player.group.scale.setScalar(
          this.transitionScale +
            (1.05 - this.transitionScale) * transitionBlend,
        );
      } else {
        this.player.group.position.copy(this.spacePlayer);
        this.player.group.rotation.set(0, 0, 0);
        this.player.group.scale.setScalar(1.05);
      }
      alignCarHeadlights(this.player);
      this.player.body.emissive.setHex(model.space.hitFlash > 0 ? 0xff526d : 0);
      this.player.body.emissiveIntensity = model.space.hitFlash > 0 ? 0.8 : 0;
      for (const [index, enemy] of model.space.enemies.entries()) {
        const visual = this.enemies[index]!;
        visual.group.visible = enemy.active;
        visual.spaceship.visible = enemy.active;
        visual.group.position.set(enemy.x, 0.6, enemy.z);
        visual.group.rotation.set(0, enemy.heading, 0);
        visual.headlights.rotation.y = 0;
        setCarLighting(visual, enemy.active ? 0.6 : 0);
        visual.group.scale.setScalar(0.9);
        visual.body.emissive.setHex(0);
        visual.body.emissiveIntensity = 0;
      }
      for (const visual of this.enemies.slice(model.space.enemies.length))
        visual.group.visible = false;
      for (const { light } of this.headlights) light.visible = false;
      this.roadHeadlights.group.visible = roadVisible;
      this.sunGlow.visible = false;
      this.sunCore.visible = false;
      for (const cloud of this.clouds) cloud.visible = false;
      this.updateTransitionOverlay(0, transitionBlend, transitioning);
      this.renderScene();
      this.staticRenderPending = false;
      return;
    }
    this.transitionStarted = false;
    this.scene.backgroundIntensity = 1;
    if (this.spaceActive) {
      this.spaceActive = false;
      this.applyTheme();
      for (const enemy of this.enemies)
        setCarLighting(enemy, this.currentHeadlightStrength * 0.65);
      this.player.body.emissive.setHex(0);
      this.player.body.emissiveIntensity = 0;
    }
    for (const visual of this.enemies) {
      visual.spaceship.visible = false;
      visual.group.scale.setScalar(1);
    }
    this.roadHeadlights.group.visible = true;
    const target = cameraRearBlend(this.cameraView);
    const step = Math.min(1, Math.max(0, dt) * 3);
    this.cameraMix += (target - this.cameraMix) * step;
    if (Math.abs(target - this.cameraMix) < 0.002) this.cameraMix = target;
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
    if (this.slowFrames > 45) {
      if (!this.shadowsDisabled) {
        this.shadowsDisabled = true;
        this.renderer.shadowMap.enabled = false;
        this.sun.castShadow = false;
      } else if (this.qualitySetting === 'auto' && this.resolutionScale > 0.6) {
        this.resolutionScale = Math.max(0.6, this.resolutionScale * 0.85);
        this.slowFrames = 20;
        this.resize();
      }
    }
    if (this.level !== model.level) {
      this.level = model.level;
      this.theme = this.road.setTheme(model.level);
      this.applyTheme();
    }
    this.road.update(
      visualDistance,
      model.levelJumps,
      model.levelConfig.bend,
      model.levelPatches,
      model.realElapsed,
      model.levelObstacles,
      model.level,
      model.playerX,
      model.featureExitEnvironment,
      model.splitBranch,
    );
    this.updateWorldPreview(model, visualDistance, roadVisible);
    this.sciFi.update(
      visualDistance,
      model.realElapsed,
      model.levelConfig.bend,
      model.level,
      model.splitBranch,
    );
    const center = roadCenter(
      visualDistance - CONFIG.playerZ,
      model.levelConfig.bend,
      model.level,
    );
    const track = travel ? visualTrack : model.track;
    const breakerWorld = model.breakerArenaWorld;
    const breakerHeight = splitProfile(
      breakerWorld,
      model.level,
      model.splitBranch,
      model.environment,
    ).height;
    const arenaOrigin = roadPoint(
      breakerWorld,
      visualDistance - CONFIG.playerZ,
      model.levelConfig.bend,
      model.level,
    );
    arenaOrigin.z -= CONFIG.playerZ;
    const portalWorld = portal ? visualDistance - portal.z : 0;
    const portalPoint = portal
      ? roadPoint(
          portalWorld,
          visualDistance - CONFIG.playerZ,
          model.levelConfig.bend,
          model.level,
        )
      : undefined;
    this.breaker.update(
      model.breaker,
      arenaOrigin.x,
      breakerHeight,
      breakerMotion.reveal,
      arenaOrigin.z,
      portal && portalPoint
        ? {
            x: portalPoint.x,
            y: splitProfile(
              portalWorld,
              model.level,
              model.splitBranch,
              model.environment,
            ).height,
            z: portal.z,
            opacity: portal.opacity,
          }
        : undefined,
      travelProgress,
    );
    const camera = cameraTracking(
      visualDistance - CONFIG.playerZ,
      model.levelConfig.bend,
      model.level,
      model.splitBranch,
      this.camera.position.y,
      model.environment,
    );
    const feature = model.roadFeature;
    const tunnelCamera = cameraTunnel(
      visualDistance - CONFIG.playerZ,
      model.level,
    );
    const tunnel = tunnelSkyOccluded(
      visualDistance - CONFIG.playerZ,
      model.level,
      model.environment,
    );
    this.sun.intensity = tunnel ? 0 : this.lighting.sun;
    const mix = this.cameraMix * this.cameraMix * (3 - 2 * this.cameraMix);
    const featureBlend = travel ? 1 : Math.max(model.featureCamera, mix);
    const framing = cameraFraming(width, height);
    const inTunnel = tunnelCamera.active || feature?.kind === 'tunnel';
    const featureHeight =
      track.height + (inTunnel ? CONFIG.tunnelCameraHeight : 7);
    const featureDistance = inTunnel ? CONFIG.tunnelCameraDistance : 25;
    const playerCenter = center + model.playerOffset + model.playerX;
    const ahead = roadPoint(
      visualDistance - CONFIG.playerZ + 18,
      visualDistance - CONFIG.playerZ,
      model.levelConfig.bend,
      model.level,
      model.playerX + model.playerOffset,
    );
    this.camera.position.x =
      camera.x + (playerCenter - camera.x) * featureBlend;
    this.camera.position.y =
      framing.y + (featureHeight - framing.y) * featureBlend;
    this.camera.position.z =
      framing.z + (featureDistance - framing.z) * featureBlend;
    if (launchMotion) {
      this.camera.position.y += launchMotion.progress * 8;
      this.camera.position.z += launchMotion.progress * 4;
    }
    this.camera.fov = 55 + featureBlend * 7;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(
      camera.lookX + (ahead.x - camera.lookX) * featureBlend,
      1 + track.height * featureBlend + (launchMotion?.progress ?? 0) * 8,
      cameraRearLookZ(this.cameraView, framing.zoom, featureBlend),
    );
    this.cameraTargetLook.set(
      camera.lookX + (ahead.x - camera.lookX) * featureBlend,
      1 + track.height * featureBlend + (launchMotion?.progress ?? 0) * 8,
      cameraRearLookZ(this.cameraView, framing.zoom, featureBlend),
    );
    this.cameraBasePosition.copy(this.camera.position);
    this.cameraBaseLook.copy(this.cameraTargetLook);
    const baseFov = this.camera.fov;
    if (
      this.cameraView === 0 &&
      (!feature?.core || tunnelCamera.active) &&
      !launch
    ) {
      const topDown = cameraTopDownFraming(width, height);
      this.camera.position.y = topDown.y;
      this.camera.position.z = topDown.z;
      this.camera.fov = 55;
      this.camera.updateProjectionMatrix();
      this.cameraTargetLook.set(
        camera.lookX,
        track.height + 0.5,
        topDown.lookZ,
      );
      if (tunnelCamera.active) {
        this.camera.position.lerp(this.cameraBasePosition, tunnelCamera.blend);
        this.cameraTargetLook.lerp(this.cameraBaseLook, tunnelCamera.blend);
        this.camera.fov += (baseFov - this.camera.fov) * tunnelCamera.blend;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.cameraView === 2 && !launch && !travel) {
      const wheel = cameraWheelFraming();
      const world = visualDistance - CONFIG.playerZ;
      const position = roadPoint(
        world,
        world,
        model.levelConfig.bend,
        model.level,
        model.playerX + model.playerOffset,
      );
      const aim = roadPoint(
        world + 35,
        world,
        model.levelConfig.bend,
        model.level,
        model.playerX + model.playerOffset,
      );
      const aheadTrack = splitProfile(
        world + 35,
        model.level,
        model.splitBranch,
        model.environment,
      );
      this.camera.position.set(position.x, track.height + wheel.y, wheel.z);
      if (!travel && !model.breaker.active && !model.space.active)
        this.camera.position.z += model.playerDepth * 0.4;
      this.camera.fov = wheel.fov;
      this.camera.updateProjectionMatrix();
      this.cameraTargetLook.set(aim.x, aheadTrack.height + wheel.lookY, aim.z);
    }
    if (this.cameraView < 2 && tunnelCamera.active)
      this.camera.position.z = cameraTunnelExitZ(
        visualDistance - CONFIG.playerZ,
        model.level,
        this.camera.position.z,
      );
    if (travel) {
      const framing = breakerChaseFraming(track.height);
      const aheadTrack = splitProfile(
        visualDistance - CONFIG.playerZ + 18,
        model.level,
        model.splitBranch,
        model.environment,
      );
      this.camera.position.set(playerCenter, framing.y, framing.z);
      this.cameraTargetLook.set(
        ahead.x,
        breakerChaseFraming(aheadTrack.height).lookY,
        cameraRearLookZ(1, 1, 1),
      );
      this.cameraBasePosition.copy(this.camera.position);
      this.cameraBaseLook.copy(this.cameraTargetLook);
    }
    if (model.breaker.active || travel) {
      const scale = Math.max(1, 1.05 / this.camera.aspect);
      this.cameraTargetPosition.set(
        arenaOrigin.x,
        breakerHeight + 30 * scale,
        CONFIG.playerZ + 18 * scale,
      );
      this.cameraTargetLook.set(
        arenaOrigin.x,
        breakerHeight,
        arenaOrigin.z - 12,
      );
      if (model.breaker.active) this.scene.background = this.breakerBackground;
      if (travel) {
        this.camera.position.lerp(
          this.cameraTargetPosition,
          breakerMotion.camera,
        );
        this.cameraBaseLook.lerp(this.cameraTargetLook, breakerMotion.camera);
        this.camera.fov +=
          (55 - this.camera.fov) * breakerMotion.camera +
          Math.sin(travelProgress * Math.PI) *
            (model.breakerTravel === 'entry' ? 18 : 14);
      } else if (model.breaker.active) {
        this.camera.position.copy(this.cameraTargetPosition);
        this.cameraBaseLook.copy(this.cameraTargetLook);
        this.camera.fov = 55;
      }
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.cameraBaseLook);
      this.cameraTransitionTime = Infinity;
    } else {
      this.applyCameraTransition(dt, this.cameraTargetLook);
    }
    this.road.setOcclusion(
      visualDistance - CONFIG.playerZ,
      model.level,
      model.splitBranch,
      this.camera.position.y,
    );
    this.roadLook.set(
      camera.lookX + (ahead.x - camera.lookX) * featureBlend,
      1 + track.height * featureBlend + (launchMotion?.progress ?? 0) * 8,
      cameraRearLookZ(this.cameraView, framing.zoom, featureBlend),
    );
    this.updateTransitionOverlay(
      launchMotion?.progress ?? 0,
      0,
      !!launchMotion,
    );
    this.sun.position.x = camera.x - 15;
    this.sun.target.position.x = camera.x;
    if (
      this.renderer.shadowMap.enabled &&
      !this.renderer.shadowMap.autoUpdate
    ) {
      this.shadowElapsed += Math.max(0, dt);
      if (this.shadowElapsed >= 1 / 30) {
        this.renderer.shadowMap.needsUpdate = true;
        this.shadowElapsed = 0;
      }
    }
    const sun = sunPosition(
      visualDistance - CONFIG.playerZ,
      model.level,
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      this.lighting.sunHeight,
    );
    this.sunGlow.position.set(sun.x, sun.y, sun.z);
    this.sunCore.position.copy(this.sunGlow.position);
    this.sunGlow.visible =
      !tunnel &&
      this.environment === 'real' &&
      this.lighting.sunVisible &&
      sun.visible;
    this.sunCore.visible = this.sunGlow.visible;
    for (const [index, cloud] of this.clouds.entries()) {
      cloud.visible =
        !tunnel && this.environment === 'real' && index < this.lighting.clouds;
      const base = (index - 2) * 42;
      const drift = ((model.distance * 0.12 + index * 31) % 180) - 90;
      cloud.position.set(
        this.camera.position.x + base + drift,
        this.camera.position.y + 8 + (index % 3) * 5,
        this.camera.position.z - 155 - index * 8,
      );
      cloud.scale.set(32 + (index % 2) * 12, 10 + (index % 3) * 2, 1);
    }
    const falling =
      (model.crashReason === 'jump' || model.crashReason === 'flyover') &&
      model.fallTimer > 0;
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
    const flyoverFall = model.flyoverFallMotion;
    this.player.group.position.set(
      model.playerX + center + flyoverFall.x,
      falling
        ? model.fallStartHeight +
            Math.sin(progress * Math.PI) * 1.4 -
            progress * progress * (model.crashReason === 'flyover' ? 28 : 8)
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
      model.playerRoadZ - (falling ? progress * 4 : 0),
    );
    this.player.group.position.x += model.playerOffset;
    this.player.group.position.y +=
      (travel ? model.breakerTravelHeight : track.height) +
      model.spaceHeight +
      (model.spaceReturn > 0
        ? spaceReturnMotion(1 - model.spaceReturn, model.space.collision).height
        : 0);
    if (launchMotion) {
      this.player.group.position.x += launchMotion.x - model.playerX;
      this.player.group.position.y += launchMotion.height;
      this.player.group.position.z -= launchMotion.forward;
    }
    this.player.group.visible =
      (model.status === 'playing' || falling || model.explosionTimer > 0.8) &&
      (falling ||
        model.respawnTimer <= 0 ||
        model.respawnTimer < CONFIG.respawnDuration / 2) &&
      (this.cameraView < 2 || launch || model.breaker.active || travel);
    this.player.group.scale.setScalar(
      falling
        ? 1 - progress * 0.55
        : model.explosionTimer > 0
          ? 1 - (1.2 - model.explosionTimer) * 0.5
          : launchMotion
            ? 1 - launchMotion.progress * 0.3
            : 1,
    );
    const playerWorld = visualDistance - CONFIG.playerZ;
    const heading = roadPoint(
      playerWorld + 8,
      playerWorld,
      model.levelConfig.bend,
      model.level,
    ).heading;
    this.player.group.rotation.y =
      heading * 0.8 +
      (track.active
        ? splitHeading(playerWorld, model.level, model.splitBranch) * 0.75
        : 0) -
      (model.steeringVelocity / CONFIG.steerSpeed) * 0.18 +
      model.spinAngle;
    this.player.group.rotation.z =
      falling && model.crashReason === 'flyover'
        ? flyoverFall.roll
        : (-model.steeringVelocity / CONFIG.steerSpeed) * 0.045 +
          (model.offRoad ? -Math.sign(model.playerX) * 0.15 : 0) +
          (falling ? progress * 0.7 : 0) +
          (model.landing ? Math.sin(model.landing.age * 12) * 0.06 : 0);
    if (model.spaceReturn > 0 && model.space.collision)
      this.player.group.rotation.z += spaceReturnMotion(
        1 - model.spaceReturn,
        true,
      ).spin;
    this.player.group.rotation.x = falling
      ? -progress * 0.8
      : launchMotion
        ? -launchMotion.pitch
        : model.spaceReturn > 0 && !model.space.collision
          ? spaceReturnMotion(1 - model.spaceReturn, false).pitch
          : 0;
    if (model.breaker.active) {
      this.player.group.position.set(
        arenaOrigin.x + model.breaker.paddleX,
        breakerHeight + 0.08,
        CONFIG.playerZ,
      );
      this.player.group.rotation.set(0, 0, 0);
      this.player.group.scale.setScalar(1);
    } else if (travel) {
      const lane =
        model.breakerTravel === 'entry'
          ? model.playerX * (1 - breakerMotion.camera)
          : model.breaker.paddleX * breakerMotion.camera +
            (model.breakerOutcome === 'won' ? model.playerX : 0) *
              (1 - breakerMotion.camera);
      this.player.group.position.x = center + model.playerOffset + lane;
      this.player.group.rotation.x *= 1 - breakerMotion.camera;
      this.player.group.rotation.y *= 1 - breakerMotion.camera;
      this.player.group.rotation.z *= 1 - breakerMotion.camera;
    }
    alignCarHeadlights(this.player);
    const strength = headlightStrength(this.lighting.headlights, track.height);
    if (strength !== this.currentHeadlightStrength)
      this.setHeadlightStrength(strength);
    this.player.headlights.visible = false;
    this.roadHeadlights.update(model, strength);
    this.roadHeadlights.group.visible =
      !model.breaker.active && !travel && strength > 0.05;
    for (const { light, target, side } of this.headlights) {
      light.visible =
        !model.breaker.active && this.player.group.visible && strength > 0.05;
      light.position.set(
        this.player.group.position.x + side * 0.72,
        this.player.group.position.y + 0.75,
        this.player.group.position.z - 1.5,
      );
      const ahead = playerWorld + 22;
      const aheadTrack = splitProfile(
        ahead,
        model.level,
        model.splitBranch,
        model.environment,
      );
      const aim = headlightPoint(model, 22, side);
      target.position.set(aim.x + side * 0.8, aheadTrack.height - 0.2, aim.z);
    }
    for (const [index, enemy] of model.enemies.entries()) {
      const visual = this.enemies[index];
      if (!visual) continue;
      visual.group.visible = enemy.active && !model.breaker.active;
      visual.body.emissive.setHex(
        enemy.active && enemy.hitFlash > 0 ? 0x8feaff : 0,
      );
      visual.body.emissiveIntensity =
        enemy.active && enemy.hitFlash > 0 ? 0.6 : 0;
      const location = model.enemyPoint(enemy);
      const enemyTrack = model.enemyTrack(enemy);
      visual.group.position.set(
        location.x,
        0.05 + enemyTrack.height,
        location.z,
      );
      visual.group.rotation.y =
        location.heading +
        splitHeading(
          model.distance - enemy.z,
          model.level,
          enemy.branch ?? model.splitBranch,
        ) -
        enemy.steering * 0.15;
      alignCarHeadlights(visual);
    }
    this.effects.update(model, dt, this.cameraView);
    this.renderScene();
    this.staticRenderPending = false;
  }

  // Forces every shader, texture and buffer for the level (in both worlds) to
  // compile/upload now, so nothing stalls once the race is running.
  async prewarm(
    level: number,
    onProgress: (fraction: number, label: string) => void,
  ): Promise<void> {
    const original = this.environment;
    const other: Environment = original === 'real' ? 'sci-fi' : 'real';
    const nextFrame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const saved: [Object3D, boolean, boolean][] = [];
    const revealAll = () => {
      this.scene.traverse((object) => {
        saved.push([object, object.visible, object.frustumCulled]);
        object.visible = true;
        object.frustumCulled = false;
      });
    };
    const restore = () => {
      for (const [object, visible, culled] of saved) {
        object.visible = visible;
        object.frustumCulled = culled;
      }
      saved.length = 0;
    };
    const warm = async (label: string, from: number, to: number) => {
      onProgress(from, label);
      await nextFrame();
      revealAll();
      try {
        await this.renderer.compileAsync(this.scene, this.camera);
        onProgress((from + to) / 2, label);
        await nextFrame();
        this.renderScene();
      } finally {
        restore();
      }
      onProgress(to, label);
      await nextFrame();
    };
    onProgress(0, 'BUILDING TRACK');
    await nextFrame();
    this.level = level;
    this.theme = this.road.setTheme(level);
    this.applyTheme();
    try {
      await warm('COMPILING SHADERS', 0.1, 0.55);
      this.setEnvironment(other);
      await warm('LOADING SECOND WORLD', 0.55, 0.95);
    } finally {
      this.setEnvironment(original);
    }
    this.staticRenderPending = true;
    onProgress(1, 'READY');
    await nextFrame();
  }

  renderStatic(): void {
    if (!this.staticRenderPending) return;
    this.renderScene();
    this.staticRenderPending = false;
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
    this.effects.dispose();
    this.space.dispose();
    this.lowTarget?.dispose();
    this.blit.geometry.dispose();
    this.blitMaterial.dispose();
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

  setQuality(setting: QualitySetting, lowPower: boolean): void {
    this.qualitySetting = setting;
    this.lowPower = lowPower;
    const available = availableCameraView(this.cameraView, this.lowGraphics);
    if (available !== this.cameraView) {
      this.cameraView = available;
      this.cameraMix = 1;
      this.cameraTransitionTime = Infinity;
    }
    this.road.setDetail(setting === 'ultra' ? 'ultra' : 'standard');
    this.road.setLowGraphics(this.lowGraphics);
    this.road.setWeatherGraphics(weatherGraphics(setting));
    this.previewRoad?.setDetail(setting === 'ultra' ? 'ultra' : 'standard');
    this.previewRoad?.setLowGraphics(this.lowGraphics);
    this.sciFi.setLowGraphics(this.lowGraphics);
    this.effects.setLowGraphics(this.lowGraphics);
    this.space.setLowGraphics(this.lowGraphics);
    this.applyCarQuality();
    this.scene.environment = this.lowGraphics ? null : this.reflections.texture;
    if (!this.lowGraphics && this.lowTarget) {
      this.lowTarget.dispose();
      this.lowTarget = undefined;
    }
    this.resolutionScale = 1;
    this.slowFrames = 0;
    if (setting !== 'auto') this.shadowsDisabled = false;
    this.resize();
  }

  private applyCarQuality(): void {
    for (const car of [this.player, ...this.enemies]) {
      car.contactShadow.visible = !this.lowGraphics;
      car.underglow.opacity = this.lowGraphics
        ? 0
        : this.environment === 'sci-fi'
          ? 0.6
          : car.realGlowOpacity;
    }
  }

  private resize = (): void => {
    const { width, height } = this.viewport.getBoundingClientRect();
    if (!width || !height) return;
    const quality = renderQuality(
      width,
      window.devicePixelRatio || 1,
      window.matchMedia?.('(pointer: coarse)').matches ?? false,
      this.qualitySetting,
      this.lowPower,
      this.resolutionScale,
    );
    this.renderer.setPixelRatio(quality.pixelRatio);
    if (this.sun.shadow.mapSize.x !== quality.shadowSize) {
      this.sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.renderer.shadowMap.type = PCFShadowMap;
    this.sun.shadow.radius = quality.shadowSize >= 2048 ? 2.5 : 1.25;
    this.renderer.shadowMap.autoUpdate =
      quality.shadows && this.qualitySetting === 'ultra';
    this.renderer.shadowMap.needsUpdate = true;
    this.shadowElapsed = 0;
    this.reflectionBase = quality.reflectionIntensity;
    this.scene.environmentIntensity =
      this.reflectionBase * this.lighting.reflection;
    const shadows = quality.shadows && !this.shadowsDisabled;
    const previousShadows = this.renderer.shadowMap.enabled;
    this.sun.castShadow = shadows;
    this.renderer.shadowMap.enabled = shadows;
    if (previousShadows !== shadows) {
      this.scene.traverse((object) => {
        const material = (object as { material?: { needsUpdate: boolean } })
          .material;
        if (material && !Array.isArray(material)) material.needsUpdate = true;
      });
    }
    this.renderer.setSize(width, height, false);
    this.staticRenderPending = true;
    this.camera.aspect = width / height;
    if (!this.breakerCameraMode) {
      const framing = cameraFraming(width, height);
      this.camera.position.y = framing.y;
      this.camera.position.z = framing.z;
      this.camera.fov = 55;
    }
    this.camera.updateProjectionMatrix();
  };

  private applyTheme(): void {
    this.lighting = levelLighting(this.theme, this.environment);
    this.ambient.intensity = this.lighting.ambient;
    this.sun.intensity = this.lighting.sun;
    this.fill.intensity = this.lighting.fill;
    this.renderer.toneMappingExposure = this.lighting.exposure;
    this.scene.environmentIntensity =
      this.reflectionBase * this.lighting.reflection;
    this.setHeadlightStrength(this.lighting.headlights);
    if (this.environment === 'sci-fi') {
      this.scene.background = this.sciFi.nebula;
      this.scene.fog = new Fog(
        0x080f25,
        this.lighting.fogNear,
        this.lighting.fogFar,
      );
      this.ambient.color.setHex(0x7d9eff);
      this.ambient.groundColor.setHex(0x11172e);
      this.sun.color.setHex(0x72e5ff);
      this.fill.color.setHex(0xb178ff);
      this.sunGlow.visible = false;
      this.sunCore.visible = false;
      this.sciFi.group.visible = true;
      return;
    }
    this.sciFi.group.visible = false;
    this.sunGlow.visible = this.lighting.sunVisible;
    this.sunCore.visible = this.lighting.sunVisible;
    const context = this.skyCanvas.getContext('2d');
    if (context) {
      const color = (value: number) =>
        `#${value.toString(16).padStart(6, '0')}`;
      const gradient = context.createLinearGradient(
        0,
        0,
        0,
        this.skyCanvas.height,
      );
      gradient.addColorStop(0, color(this.theme.sky));
      gradient.addColorStop(0.48, color(this.theme.sky));
      gradient.addColorStop(0.74, color(this.theme.horizon));
      gradient.addColorStop(1, color(this.theme.fog));
      context.fillStyle = gradient;
      context.fillRect(0, 0, this.skyCanvas.width, this.skyCanvas.height);
      for (let i = 0; i < this.lighting.stars; i++) {
        const hash = (i * 7919 + 104729) % 65521;
        const x = (hash * 137) % 512;
        const y = (hash * 71) % 150;
        if (this.theme.lighting === 'night' && x > 375 && y < 75) continue;
        const radius = i % 13 === 0 ? 1.7 : 0.75 + (hash % 5) * 0.13;
        context.globalAlpha =
          (this.theme.lighting === 'night' ? 0.7 : 0.3) + (hash % 5) * 0.07;
        context.fillStyle = '#e5f4ff';
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      if (this.theme.lighting === 'night') {
        const glow = context.createRadialGradient(408, 48, 3, 408, 48, 34);
        glow.addColorStop(0, '#cce8ff66');
        glow.addColorStop(1, '#cce8ff00');
        context.fillStyle = glow;
        context.fillRect(374, 14, 68, 68);
        context.fillStyle = '#dcecff';
        context.beginPath();
        context.arc(408, 48, 13, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = color(this.theme.sky);
        context.beginPath();
        context.arc(414, 43, 12, 0, Math.PI * 2);
        context.fill();
      }
      this.skyTexture.needsUpdate = true;
      this.scene.background = this.skyTexture;
    }
    this.scene.fog = new Fog(
      this.theme.lighting === 'mist' ||
        this.theme.lighting === 'rain' ||
        this.theme.lighting === 'overcast'
        ? this.theme.horizon
        : this.theme.fog,
      this.lighting.fogNear,
      this.lighting.fogFar,
    );
    this.ambient.color.setHex(this.theme.light);
    this.ambient.groundColor.setHex(
      this.theme.lighting === 'night'
        ? 0x0a1b34
        : this.theme.lighting === 'dusk'
          ? 0x302133
          : 0x42513f,
    );
    this.sun.color.setHex(this.theme.light);
    this.fill.color.setHex(this.theme.horizon);
    const sunColor =
      this.theme.lighting === 'sunset' || this.theme.lighting === 'dusk'
        ? 0xff8b3f
        : this.theme.weather === 'heat'
          ? 0xffa437
          : this.theme.weather === 'clear'
            ? 0xffd27d
            : 0xe8f7ff;
    this.sunGlow.material.color.setHex(sunColor);
    this.sunCore.material.color.setHex(
      this.theme.lighting === 'sunset' || this.theme.lighting === 'dusk'
        ? 0xffd08a
        : this.theme.weather === 'heat'
          ? 0xffe1a3
          : 0xfff4d6,
    );
    this.sunGlow.scale.setScalar(this.theme.lighting === 'sunset' ? 54 : 48);
    this.sunCore.scale.setScalar(this.theme.lighting === 'sunset' ? 22 : 18);
    for (const cloud of this.clouds) {
      cloud.material.opacity = this.lighting.cloudOpacity;
      cloud.material.color.setHex(
        this.theme.lighting === 'sunset' ||
          this.theme.lighting === 'golden' ||
          this.theme.lighting === 'dusk'
          ? 0xffd3ae
          : this.theme.lighting === 'mist' ||
              this.theme.lighting === 'rain' ||
              this.theme.lighting === 'overcast'
            ? 0xb9d2e3
            : 0xffffff,
      );
    }
  }

  private setHeadlightStrength(strength: number): void {
    this.currentHeadlightStrength = strength;
    for (const { light } of this.headlights) {
      light.intensity = strength * 120;
      light.color.setHex(this.environment === 'sci-fi' ? 0x93eaff : 0xd8f4ff);
    }
    setCarLighting(this.player, strength, true);
    for (const enemy of this.enemies) setCarLighting(enemy, strength * 0.65);
  }
}
