import { emptyControls, type Controls } from '../game/model.ts';

export type Handedness = 'left' | 'right';
export type ControlMode = 'keyboard' | 'touch' | 'remote' | 'gamepad';
export const CONTROL_COOKIE = 'turboVerseLiteControls';
export const CONTROL_MODE_COOKIE = 'turboVerseLiteControlMode';
export const TILT_COOKIE = 'turboVerseLiteTilt';
const TILT_DEADZONE = 8;

// Screen-relative roll in degrees (positive = wheel turned clockwise),
// derived from the gravity vector so it works in any screen orientation.
export function tiltRoll(
  beta: number,
  gamma: number,
  screenAngle: number,
): number {
  const b = (beta * Math.PI) / 180;
  const g = (gamma * Math.PI) / 180;
  const ux = -Math.sin(g) * Math.cos(b);
  const uy = Math.sin(b);
  const [rx = 1, ry = 0, vx = 0, vy = 1] = (
    {
      90: [0, -1, 1, 0],
      180: [-1, 0, 0, -1],
      270: [0, 1, -1, 0],
    } as Record<number, number[]>
  )[((screenAngle % 360) + 360) % 360] ?? [1, 0, 0, 1];
  return (Math.atan2(-(ux * rx + uy * ry), ux * vx + uy * vy) * 180) / Math.PI;
}

export function readTilt(
  value: string | undefined,
  fallback: boolean,
): boolean {
  return value === 'on' ? true : value === 'off' ? false : fallback;
}

export function readHandedness(value: string | undefined): Handedness {
  return value === 'left' ? 'left' : 'right';
}

export function readControlMode(
  value: string | undefined,
  fallback: ControlMode,
): ControlMode {
  return value === 'keyboard' ||
    value === 'touch' ||
    value === 'remote' ||
    value === 'gamepad'
    ? value
    : fallback;
}

export function mergeControls(keyboard: Controls, touch: Controls): Controls {
  return {
    left: keyboard.left || touch.left,
    right: keyboard.right || touch.right,
    accelerate: keyboard.accelerate || touch.accelerate,
    brake: keyboard.brake || touch.brake,
    shoot: keyboard.shoot || touch.shoot,
    ...(keyboard.vertical !== undefined || touch.vertical !== undefined
      ? { vertical: keyboard.vertical ?? touch.vertical }
      : {}),
  };
}

type Action = keyof Controls;

export class TouchControls {
  readonly controls = emptyControls();
  private readonly pointers = new Map<number, Set<Action>>();
  private readonly pad: HTMLElement;
  private readonly fire: HTMLButtonElement;
  private tiltOn = false;
  private tiltLeft = false;
  private tiltRight = false;

  constructor(pad: HTMLElement, fire: HTMLButtonElement) {
    this.pad = pad;
    this.fire = fire;
    pad.addEventListener('pointerdown', this.padDown);
    pad.addEventListener('pointermove', this.padMove);
    pad.addEventListener('pointerup', this.release);
    pad.addEventListener('pointercancel', this.release);
    pad.addEventListener('lostpointercapture', this.release);
    fire.addEventListener('pointerdown', this.fireDown);
    fire.addEventListener('pointerup', this.release);
    fire.addEventListener('pointercancel', this.release);
    fire.addEventListener('lostpointercapture', this.release);
    for (const button of pad.querySelectorAll<HTMLButtonElement>('button')) {
      const action = button.dataset.action;
      if (
        action === 'left' ||
        action === 'right' ||
        action === 'accelerate' ||
        action === 'brake'
      )
        this.bindKeyboard(button, action);
    }
    this.bindKeyboard(fire, 'shoot');
    window.addEventListener('blur', this.clear);
    document.addEventListener('visibilitychange', this.visibility);
  }

  get tilt(): boolean {
    return this.tiltOn;
  }

  set tilt(value: boolean) {
    if (value === this.tiltOn) return;
    this.tiltOn = value;
    if (value) window.addEventListener('deviceorientation', this.orient);
    else window.removeEventListener('deviceorientation', this.orient);
    this.pad.dataset.tilt = String(value);
    this.clear();
  }

  // iOS requires this to be called from a user gesture.
  static async requestTiltPermission(): Promise<boolean> {
    const api = (globalThis as { DeviceOrientationEvent?: unknown })
      .DeviceOrientationEvent as
      { requestPermission?: () => Promise<string> } | undefined;
    if (!api) return false;
    if (typeof api.requestPermission !== 'function')
      return 'ondeviceorientation' in window;
    try {
      return (await api.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }

  private orient = (event: DeviceOrientationEvent): void => {
    if (event.beta === null || event.gamma === null) return;
    const angle = screen.orientation?.angle ?? 0;
    const roll = tiltRoll(event.beta, event.gamma, angle);
    const left = this.tiltLeft
      ? roll < -TILT_DEADZONE + 3
      : roll < -TILT_DEADZONE;
    const right = this.tiltRight
      ? roll > TILT_DEADZONE - 3
      : roll > TILT_DEADZONE;
    if (left === this.tiltLeft && right === this.tiltRight) return;
    this.tiltLeft = left;
    this.tiltRight = right;
    this.sync();
  };

  clear = (): void => {
    this.tiltLeft = false;
    this.tiltRight = false;
    this.pointers.clear();
    this.sync();
  };

  private visibility = (): void => {
    if (document.hidden) this.clear();
  };

  private bindKeyboard(button: HTMLButtonElement, action: Action): void {
    button.addEventListener('keydown', (event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      this.pointers.set(-1, new Set([action]));
      this.sync();
    });
    button.addEventListener('keyup', (event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      this.pointers.delete(-1);
      this.sync();
    });
    button.addEventListener('blur', () => {
      this.pointers.delete(-1);
      this.sync();
    });
  }

  private padDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    this.pad.setPointerCapture(event.pointerId);
    this.padMove(event);
  };

  private padMove = (event: PointerEvent): void => {
    if (!this.pad.hasPointerCapture(event.pointerId)) return;
    const rect = this.pad.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    const actions = new Set<Action>();
    if (!this.tiltOn && Math.abs(x) > 0.22 && Math.abs(x) >= Math.abs(y) * 0.65)
      actions.add(x < 0 ? 'left' : 'right');
    if (
      Math.abs(y) > 0.22 &&
      (this.tiltOn || Math.abs(y) >= Math.abs(x) * 0.65)
    )
      actions.add(y < 0 ? 'accelerate' : 'brake');
    this.pointers.set(event.pointerId, actions);
    this.sync();
  };

  private fireDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    this.fire.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, new Set(['shoot']));
    this.sync();
  };

  private release = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    this.sync();
  };

  private sync(): void {
    const actions = new Set(
      [...this.pointers.values()].flatMap((set) => [...set]),
    );
    this.controls.left = actions.has('left') || this.tiltLeft;
    this.controls.right = actions.has('right') || this.tiltRight;
    this.controls.accelerate = actions.has('accelerate');
    this.controls.brake = actions.has('brake');
    this.controls.shoot = actions.has('shoot');
  }
}
