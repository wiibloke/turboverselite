import { emptyControls, type Controls } from '../game/model.ts';
import { isEscapeKey } from './keyboard.ts';

export type RemoteOrientation = 'left' | 'right' | 'upright';
export type RemoteMenuAction =
  'left' | 'right' | 'up' | 'down' | 'select' | 'back';
export const REMOTE_ORIENTATION_COOKIE = 'turboVerseLiteRemoteOrientation';

export function remoteRangeStep(action: RemoteMenuAction): -1 | 1 | undefined {
  return action === 'left' ? -1 : action === 'right' ? 1 : undefined;
}

const directions = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
} as const;

export function readRemoteOrientation(
  value: string | undefined,
): RemoteOrientation {
  return value === 'right' || value === 'upright' ? value : 'left';
}

export function remoteKey(
  event: Pick<KeyboardEvent, 'key' | 'code' | 'keyCode'>,
): string {
  if (event.code in directions) return event.code;
  const key = event.key;
  if (key === 'Up' || key === 'Down' || key === 'Left' || key === 'Right')
    return `Arrow${key}`;
  if (key in directions) return key;
  if (
    /play|pause/i.test(key) ||
    event.keyCode === 179 ||
    key === ' ' ||
    event.code === 'Space'
  )
    return 'PlayPause';
  if (key === 'Enter' || key === 'Select' || event.keyCode === 13)
    return 'Select';
  if (
    /back|escape/i.test(key) ||
    event.keyCode === 4 ||
    event.keyCode === 27 ||
    event.keyCode === 461
  )
    return 'Back';
  if (event.keyCode === 37) return 'ArrowLeft';
  if (event.keyCode === 38) return 'ArrowUp';
  if (event.keyCode === 39) return 'ArrowRight';
  if (event.keyCode === 40) return 'ArrowDown';
  return '';
}

export function remoteDirection(
  key: string,
  orientation: RemoteOrientation,
): 'left' | 'right' | 'up' | 'down' | undefined {
  const direction = directions[key as keyof typeof directions];
  if (!direction || orientation === 'upright') return direction;
  if (orientation === 'left')
    return ({ up: 'left', down: 'right', left: 'down', right: 'up' } as const)[
      direction
    ];
  return ({ up: 'right', down: 'left', left: 'up', right: 'down' } as const)[
    direction
  ];
}

export function remoteAction(
  key: string,
  orientation: RemoteOrientation,
): keyof Controls | undefined {
  if (key === 'PlayPause' || key === 'Select') return 'shoot';
  const direction = remoteDirection(key, orientation);
  return direction === 'up'
    ? 'accelerate'
    : direction === 'down'
      ? 'brake'
      : direction;
}

export function remoteKeys(
  orientation: RemoteOrientation,
): Record<keyof Controls, string> {
  const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  const action = (name: keyof Controls) =>
    keys
      .find((key) => remoteAction(key, orientation) === name)
      ?.replace('Arrow', '') ?? '';
  return {
    accelerate: action('accelerate'),
    brake: action('brake'),
    left: action('left'),
    right: action('right'),
    shoot: 'PLAY/PAUSE',
  };
}

export class RemoteControls {
  readonly controls = emptyControls();
  enabled = false;
  active = false;
  orientation: RemoteOrientation = 'left';
  private readonly down = new Set<string>();
  private readonly menu: (action: RemoteMenuAction) => void;

  constructor(menu: (action: RemoteMenuAction) => void) {
    this.menu = menu;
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
    if (!this.enabled || isEscapeKey(event)) return;
    const key = remoteKey(event);
    if (!key) return;
    if (this.active) {
      const action = remoteAction(key, this.orientation);
      if (!action && key !== 'Back') return;
      event.preventDefault();
      if (key === 'Back') {
        if (!event.repeat) this.menu('back');
        return;
      }
      this.down.add(key);
      this.sync();
      return;
    }
    if (
      key === 'Back' ||
      key === 'Select' ||
      key === 'PlayPause' ||
      key in directions
    ) {
      event.preventDefault();
      if (event.repeat) return;
      if (key === 'Back') this.menu('back');
      else if (key === 'Select' || key === 'PlayPause') this.menu('select');
      else {
        const direction = remoteDirection(key, this.orientation);
        if (direction) this.menu(direction);
      }
    }
  };

  private keyup = (event: KeyboardEvent): void => {
    if (!this.enabled || isEscapeKey(event)) return;
    const key = remoteKey(event);
    if (!key) return;
    if (this.active && (remoteAction(key, this.orientation) || key === 'Back'))
      event.preventDefault();
    this.down.delete(key);
    this.sync();
  };

  private visibility = (): void => {
    if (document.hidden) this.clear();
  };

  private sync(): void {
    const actions = new Set(
      [...this.down].map((key) => remoteAction(key, this.orientation)),
    );
    this.controls.left = actions.has('left');
    this.controls.right = actions.has('right');
    this.controls.accelerate = actions.has('accelerate');
    this.controls.brake = actions.has('brake');
    this.controls.shoot = actions.has('shoot');
  }
}
