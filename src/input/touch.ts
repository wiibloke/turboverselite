import { emptyControls, type Controls } from '../game/model.ts';

export type Handedness = 'left' | 'right';
export type ControlMode = 'keyboard' | 'touch' | 'remote';
export const CONTROL_COOKIE = 'turboVerseLiteControls';
export const CONTROL_MODE_COOKIE = 'turboVerseLiteControlMode';

export function readHandedness(value: string | undefined): Handedness {
  return value === 'left' ? 'left' : 'right';
}

export function readControlMode(
  value: string | undefined,
  fallback: ControlMode,
): ControlMode {
  return value === 'keyboard' || value === 'touch' || value === 'remote'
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
  };
}

type Action = keyof Controls;

export class TouchControls {
  readonly controls = emptyControls();
  private readonly pointers = new Map<number, Set<Action>>();
  private readonly pad: HTMLElement;
  private readonly fire: HTMLButtonElement;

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

  clear = (): void => {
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
    if (Math.abs(x) > 0.22 && Math.abs(x) >= Math.abs(y) * 0.65)
      actions.add(x < 0 ? 'left' : 'right');
    if (Math.abs(y) > 0.22 && Math.abs(y) >= Math.abs(x) * 0.65)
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
    this.controls.left = actions.has('left');
    this.controls.right = actions.has('right');
    this.controls.accelerate = actions.has('accelerate');
    this.controls.brake = actions.has('brake');
    this.controls.shoot = actions.has('shoot');
  }
}
