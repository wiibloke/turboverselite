import {
  Color,
  HalfFloatType,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer,
} from 'three';
import type { Environment } from '../config/game.ts';

export const WORLD_RIPPLE_DURATION = 0.9;
const REDUCED_RIPPLE_DURATION = 0.4;

export class WorldRipple {
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new Vector2();
  private readonly material = new ShaderMaterial({
    uniforms: {
      frame: { value: null },
      aspect: { value: 1 },
      progress: { value: 1 },
      motion: { value: 1 },
      tint: { value: new Color() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D frame;
      uniform float aspect;
      uniform float progress;
      uniform float motion;
      uniform vec3 tint;
      varying vec2 vUv;

      void main() {
        vec2 delta = vUv - vec2(0.5, 0.52);
        delta.x *= aspect;
        float distance = length(delta);
        float edge = length(vec2(aspect * 0.5, 0.52));
        float radius = progress * (edge + 0.16) - 0.06;
        float fade = 1.0 - smoothstep(0.7, 1.0, progress);
        float envelope = sin(progress * 3.14159265) * fade;
        float offset = distance - radius;
        float wave = exp(-abs(offset) * 12.0) * sin(offset * 55.0);
        vec2 direction = delta / max(distance, 0.001);
        direction.x /= aspect;
        vec2 warped = vUv + direction * wave * 0.018 * envelope * motion;
        vec3 color = texture2D(frame, clamp(warped, 0.001, 0.999)).rgb;
        float ring = exp(-pow(offset / 0.018, 2.0));
        float echo = exp(-pow((offset + 0.12) / 0.009, 2.0)) * 0.45;
        color = mix(color, tint, 0.13 * (1.0 - smoothstep(0.0, edge, distance)) * envelope);
        color = mix(color, mix(tint, vec3(1.0), 0.4), (ring + echo) * 0.42 * envelope * motion);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  private readonly quad = new Mesh(new PlaneGeometry(2, 2), this.material);
  private target: WebGLRenderTarget | undefined;
  private age = WORLD_RIPPLE_DURATION;
  private duration = WORLD_RIPPLE_DURATION;

  constructor() {
    this.scene.add(this.quad);
  }

  get active(): boolean {
    return this.age < this.duration;
  }

  get progress(): number {
    return this.age / this.duration;
  }

  start(environment: Environment, reducedMotion = false): void {
    this.age = 0;
    this.duration = reducedMotion
      ? REDUCED_RIPPLE_DURATION
      : WORLD_RIPPLE_DURATION;
    this.material.uniforms.motion!.value = reducedMotion ? 0 : 1;
    this.material.uniforms.tint!.value.setHex(
      environment === 'sci-fi' ? 0x70eaff : 0xffc36d,
    );
  }

  update(dt: number): void {
    if (this.active)
      this.age = Math.min(this.duration, this.age + Math.max(0, dt));
  }

  render(renderer: WebGLRenderer, scene: Scene, camera: Camera): void {
    if (!this.active) {
      renderer.render(scene, camera);
      return;
    }
    renderer.getDrawingBufferSize(this.size);
    if (this.size.x < 1 || this.size.y < 1) {
      renderer.render(scene, camera);
      return;
    }
    if (!this.target) {
      this.target = new WebGLRenderTarget(this.size.x, this.size.y, {
        type: HalfFloatType,
        stencilBuffer: false,
        samples: 2,
      });
      this.material.uniforms.frame!.value = this.target.texture;
    } else if (
      this.target.width !== this.size.x ||
      this.target.height !== this.size.y
    ) {
      this.target.setSize(this.size.x, this.size.y);
    }
    this.material.uniforms.aspect!.value = this.size.x / this.size.y;
    this.material.uniforms.progress!.value = this.progress;
    renderer.setRenderTarget(this.target);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.target?.dispose();
    this.quad.geometry.dispose();
    this.material.dispose();
  }
}
