import { emptyControls, type Controls } from '../game/model.ts';
import type { Layout } from '../config/game.ts';

export function keyboardKeys(layout: Layout): readonly string[] {
  return layout === 'arrows'
    ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
    : ['KeyO', 'KeyP', 'KeyQ', 'KeyA'];
}

export function isEscapeKey(
  event: Pick<KeyboardEvent, 'key' | 'code' | 'keyCode'>,
): boolean {
  return (
    event.key === 'Escape' ||
    event.key === 'Esc' ||
    event.code === 'Escape' ||
    event.keyCode === 27
  );
}

export class Keyboard {
  readonly controls = emptyControls();
  layout: Layout = 'arrows';
  enabled = true;
  private readonly down = new Set<string>();

  constructor() {
    window.addEventListener('keydown', this.keydown);
    window.addEventListener('keyup', this.keyup);
    window.addEventListener('blur', this.clear);
    document.addEventListener('visibilitychange', this.visibility);
  }

  clear = (): void => {
    this.down.clear();
    this.sync();
  };

  dispose(): void {
    window.removeEventListener('keydown', this.keydown);
    window.removeEventListener('keyup', this.keyup);
    window.removeEventListener('blur', this.clear);
    document.removeEventListener('visibilitychange', this.visibility);
  }

  private keydown = (event: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (this.isControl(event.code)) {
      event.preventDefault();
      this.down.add(event.code);
      this.sync();
    }
  };

  private keyup = (event: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (this.isControl(event.code)) event.preventDefault();
    this.down.delete(event.code);
    this.sync();
  };

  private visibility = (): void => {
    if (document.hidden) this.clear();
  };

  private isControl(code: string): boolean {
    return [...keyboardKeys(this.layout), 'Space'].includes(code);
  }

  private sync(): void {
    const keys = keyboardKeys(this.layout);
    const values = keys.map((key) => this.down.has(key));
    this.controls.left = values[0] ?? false;
    this.controls.right = values[1] ?? false;
    this.controls.accelerate = values[2] ?? false;
    this.controls.brake = values[3] ?? false;
    this.controls.shoot = this.down.has('Space');
  }
}

export function readControls(input: Keyboard): Controls {
  return input.controls;
}
