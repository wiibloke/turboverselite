import { GameModel } from './game/model.ts';
import {
  demoControls,
  demoShouldStart,
  gamepadInput,
  randomDemoLevel,
  randomDemoCamera,
} from './game/demo.ts';
import { formatRaceClock, formatScore } from './game/time-bonus.ts';
import {
  DEFAULT_STEER_ASSIST,
  STEER_ASSIST_COOKIE,
  readSteerAssist,
  type SteerAssist,
} from './game/assist.ts';
import {
  Keyboard,
  KEYBOARD_LAYOUT_COOKIE,
  isEscapeKey,
  keyboardKeys,
  readKeyboardLayout,
} from './input/keyboard.ts';
import {
  QUALITY_COOKIE,
  isLowPower,
  readQuality,
  type QualitySetting,
} from './core/quality.ts';
import { detectDevice, preferredControlMode } from './input/device.ts';
import {
  REMOTE_ORIENTATION_COOKIE,
  RemoteControls,
  readRemoteOrientation,
  remoteKeys,
  remoteKey,
  remoteRangeStep,
  menuGridIndex,
  menuInitials,
  type RemoteMenuAction,
  type RemoteOrientation,
} from './input/remote.ts';
import {
  CONTROL_COOKIE,
  CONTROL_MODE_COOKIE,
  TouchControls,
  TILT_COOKIE,
  readTilt,
  mergeControls,
  readHandedness,
  readControlMode,
  type Handedness,
  type ControlMode,
} from './input/touch.ts';
import { GameView } from './core/view.ts';
import { GamepadControls, gamepadLabel } from './input/gamepad.ts';
import {
  BINDINGS_COOKIE,
  BINDING_ACTIONS,
  assignBinding,
  bindingLabel,
  effectiveBindings,
  gamepadInputs,
  readBindings,
  type BindingAction,
  type BindingMode,
} from './input/bindings.ts';
import { GamepadCursor } from './input/gamepad-cursor.ts';
import { fullscreenLabel, toggleFullscreen } from './ui/fullscreen.ts';
import {
  CAMERA_COOKIE,
  cameraViewLabel,
  readCameraView,
  type CameraView,
} from './core/camera.ts';
import { ArcadeAudio } from './audio/arcade.ts';
import { HomeMusic, HOME_MUSIC_URL } from './audio/home.ts';
import {
  AUDIO_COOKIE,
  DEFAULT_AUDIO_VOLUMES,
  readAudioVolumes,
  serializeAudioVolumes,
  volumeLevel,
} from './audio/settings.ts';
import { CONFIG, LEVELS, LEVEL_THEMES } from './config/game.ts';
import { getHazard, miniGameStatus } from './ui/hazard.ts';
import {
  Leaderboard,
  browserCookieStore,
  qualifies,
} from './ui/leaderboard.ts';
import { Notifications } from './ui/notifications.ts';
import {
  fireProgress,
  speedometer,
  dialAngle,
  speedProgress,
  turboProgress,
} from './ui/meters.ts';
import { renderTouchFire } from './ui/fire-button.ts';
import { breakerFailureIcon, iconUrl } from './ui/icons.ts';
import { BREAKER } from './game/breaker.ts';
import { spaceShipIcon } from './ui/space-icon.ts';
import { trackNote, trackScene, trackSummary } from './ui/tracks.ts';
import { PROGRESS_COOKIE, readUnlocked, unlockLevel } from './ui/progress.ts';
import { renderRaceFlag } from './ui/flag.ts';
import { remoteDiagram } from './ui/remotes.ts';
import './style.css';

// iOS Safari ignores user-scalable=no, so block pinch gestures and double-tap zoom explicitly.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (event) => event.preventDefault());
}
let lastTouchEnd = 0;
document.addEventListener(
  'touchend',
  (event) => {
    const now = Date.now();
    if (now - lastTouchEnd < 350) event.preventDefault();
    lastTouchEnd = now;
  },
  { passive: false },
);

function setText(element: Element | null, text: string): void {
  if (element && element.textContent !== text) element.textContent = text;
}

const viewport = document.querySelector<HTMLDivElement>('#viewport');
const cockpitSpeed = document.querySelector('#cockpit-speed');
const cockpitDamage = document.querySelector('#cockpit-damage');
const cockpitDamageArc = document.querySelector('#cockpit-damage-arc');
const cockpitFire = document.querySelector('#cockpit-fire');
const cockpitFireArc = document.querySelector('#cockpit-fire-arc');

// Orange until 70% damage, then blends to red at 100%.
function damageDialColor(damage: number): string {
  const t = Math.min(1, Math.max(0, (damage - 70) / 30));
  return `hsl(${Math.round(28 - 28 * t)} 100% ${Math.round(60 - 8 * t)}%)`;
}

// Blue through violet to magenta as firepower grows.
function fireDialColor(percent: number): string {
  const t = Math.min(1, Math.max(0, percent / 100));
  return `hsl(${Math.round(215 + 105 * t)} 100% 65%)`;
}
const game = document.querySelector<HTMLElement>('#game');
const logo = document.querySelector<HTMLElement>('#game-logo');
const status = document.querySelector<HTMLParagraphElement>('#status');
const play = document.querySelector<HTMLButtonElement>('#play');
const home = document.querySelector<HTMLButtonElement>('#home');
const layout = document.querySelector<HTMLButtonElement>('#layout');
const touchPanel = document.querySelector<HTMLElement>('#touch-controls');
const touchPad = document.querySelector<HTMLElement>('#touch-pad');
const touchFire = document.querySelector<HTMLButtonElement>('#touch-fire');
const controlsPanel = document.querySelector<HTMLElement>('#controls-panel');
const controlsClose =
  document.querySelector<HTMLButtonElement>('#controls-close');
const handLeft = document.querySelector<HTMLButtonElement>('#hand-left');
const handRight = document.querySelector<HTMLButtonElement>('#hand-right');
const keyboardArrows =
  document.querySelector<HTMLButtonElement>('#keyboard-arrows');
const keyboardQaop =
  document.querySelector<HTMLButtonElement>('#keyboard-qaop');
const controlMessage = document.querySelector('#control-message');
const keyUp = document.querySelector('#key-up');
const keyDown = document.querySelector('#key-down');
const keyLeft = document.querySelector('#key-left');
const keyRight = document.querySelector('#key-right');
const keyFire = document.querySelector('#key-fire');
const keyCamera = document.querySelector('#key-camera');
const keyPause = document.querySelector('#key-pause');
const keySelect = document.querySelector('#key-select');
const bindingMessage = document.querySelector<HTMLElement>('#binding-message');
const bindingHelp = document.querySelector<HTMLElement>('#binding-help');
const bindingCancel =
  document.querySelector<HTMLButtonElement>('#binding-cancel');
const bindingsReset =
  document.querySelector<HTMLButtonElement>('#bindings-reset');
const gamepadCursorElement =
  document.querySelector<HTMLElement>('#gamepad-cursor');
const touchCamera = document.querySelector<HTMLButtonElement>('#touch-camera');
const introAudio = document.querySelector<HTMLButtonElement>('#intro-audio');
const assistButtons = {
  off: document.querySelector<HTMLButtonElement>('#assist-off'),
  low: document.querySelector<HTMLButtonElement>('#assist-low'),
  medium: document.querySelector<HTMLButtonElement>('#assist-medium'),
  high: document.querySelector<HTMLButtonElement>('#assist-high'),
};
const steerAssistDescription = document.querySelector(
  '#steer-assist-description',
);
const qualitySelect =
  document.querySelector<HTMLSelectElement>('#quality-select');
const musicVolume = document.querySelector<HTMLInputElement>('#music-volume');
const introVolume = document.querySelector<HTMLInputElement>('#intro-volume');
const effectsVolume =
  document.querySelector<HTMLInputElement>('#effects-volume');
const musicValue = document.querySelector('#music-value');
const introValue = document.querySelector('#intro-value');
const effectsValue = document.querySelector('#effects-value');
const modeKeyboard =
  document.querySelector<HTMLButtonElement>('#mode-keyboard');
const modeTouch = document.querySelector<HTMLButtonElement>('#mode-touch');
const modeRemote = document.querySelector<HTMLButtonElement>('#mode-remote');
const modeGamepad = document.querySelector<HTMLButtonElement>('#mode-gamepad');
const gamepadOptions = document.querySelector<HTMLElement>('#gamepad-options');
const gamepadStatus = document.querySelector('#gamepad-status');
const settingsFullscreen = document.querySelector<HTMLButtonElement>(
  '#settings-fullscreen',
);
const keyboardOptions =
  document.querySelector<HTMLElement>('#keyboard-options');
const touchOptions = document.querySelector<HTMLElement>('#touch-options');
const remoteOptions = document.querySelector<HTMLElement>('#remote-options');
const remoteLeft = document.querySelector<HTMLButtonElement>('#remote-left');
const remoteRight = document.querySelector<HTMLButtonElement>('#remote-right');
const remoteUpright =
  document.querySelector<HTMLButtonElement>('#remote-upright');
const remoteDevice = document.querySelector('#remote-device');
const remoteMapping = document.querySelector('#remote-mapping');
const fireRemoteDiagram = document.querySelector<HTMLElement>(
  '#remote-fire-diagram',
);
const appleRemoteDiagram = document.querySelector<HTMLElement>(
  '#remote-apple-diagram',
);
const levelPanel = document.querySelector<HTMLElement>('#level-panel');
const levelList = document.querySelector<HTMLElement>('#level-list');
const levelOptions = document.querySelector<HTMLElement>('#level-options');
const levelClose = document.querySelector<HTMLButtonElement>('#level-close');
const levelMessage = document.querySelector('#level-message');
const levelPreview = document.querySelector<HTMLElement>('#level-preview');
const levelPreviewBack = document.querySelector<HTMLButtonElement>(
  '#level-preview-back',
);
const levelPreviewArt =
  document.querySelector<HTMLElement>('#level-preview-art');
const levelPreviewName = document.querySelector('#level-preview-name');
const levelPreviewNote = document.querySelector('#level-preview-note');
const levelPreviewPlay = document.querySelector<HTMLButtonElement>(
  '#level-preview-play',
);
const levelPreviewDemo = document.querySelector<HTMLButtonElement>(
  '#level-preview-demo',
);
const pausePanel = document.querySelector<HTMLElement>('#pause-panel');
const pauseResume = document.querySelector<HTMLButtonElement>('#pause-resume');
const pauseExit = document.querySelector<HTMLButtonElement>('#pause-exit');
const overlay = document.querySelector<HTMLElement>('#overlay');
const loadingScreen = document.querySelector<HTMLElement>('#loading');
const loadingBar = document.querySelector<HTMLElement>('#loading-bar');
const loadingFill = document.querySelector<HTMLElement>('#loading-fill');
const loadingTitle = document.querySelector<HTMLElement>('#loading-title');
const loadingDetail = document.querySelector<HTMLElement>('#loading-detail');
const title = document.querySelector<HTMLElement>('#overlay-title');
const summary = document.querySelector<HTMLElement>('#overlay-summary');
const timeBonusPanel = document.querySelector<HTMLElement>('#time-bonus');
const timeBonusTitle = document.querySelector('#time-bonus-title');
const timeBonusSeconds = document.querySelector('#time-bonus-seconds');
const timeBonusPoints = document.querySelector('#time-bonus-points');
const timeBonusDetail = document.querySelector('#time-bonus-detail');
const nextLevelPreview = document.querySelector<HTMLButtonElement>(
  '#next-level-preview',
);
const resultDock = document.querySelector<HTMLElement>('#result-dock');
const nextLevelArt = document.querySelector('#next-level-art');
const nextLevelName = document.querySelector('#next-level-name');
const nextLevelNote = document.querySelector('#next-level-note');
const damage = document.querySelector('#damage');
const damageMeter = document.querySelector<HTMLElement>('#damage-meter');
const mobileExit = document.querySelector<HTMLButtonElement>('#mobile-exit');
const score = document.querySelector('#score');
const speed = document.querySelector('#speed');
const speedMeter = document.querySelector<HTMLElement>('#speed-meter');
const fire = document.querySelector('#fire');
const fireMeter = document.querySelector<HTMLElement>('#fire-meter');
const speedIcon = document.querySelector<HTMLImageElement>('#speed-icon');
const fireIcon = document.querySelector<HTMLImageElement>('#fire-icon');
const turboIcon = document.querySelector<HTMLImageElement>('#turbo-icon');
const turboMeter = document.querySelector<HTMLElement>('#turbo-meter');
const turboMultiplier = document.querySelector('#turbo-multiplier');
const shield = document.querySelector<HTMLElement>('#shield');
const shieldTime = document.querySelector('#shield-time');
const hazard = document.querySelector<HTMLElement>('#hazard');
const progress = document.querySelector('#progress');
const leaderboardButton = document.querySelector<HTMLButtonElement>(
  '#leaderboard-button',
);
const leaderboardPanel =
  document.querySelector<HTMLElement>('#leaderboard-panel');
const leaderboardClose =
  document.querySelector<HTMLButtonElement>('#leaderboard-close');
const leaderboardList =
  document.querySelector<HTMLOListElement>('#leaderboard-list');
const leaderboardConsent = document.querySelector<HTMLElement>(
  '#leaderboard-consent',
);
const leaderboardAllow =
  document.querySelector<HTMLButtonElement>('#leaderboard-allow');
const leaderboardDeny =
  document.querySelector<HTMLButtonElement>('#leaderboard-deny');
const leaderboardClear =
  document.querySelector<HTMLButtonElement>('#leaderboard-clear');
const leaderboardClearWarning = document.querySelector<HTMLElement>(
  '#leaderboard-clear-warning',
);
const leaderboardConfirmClear = document.querySelector<HTMLButtonElement>(
  '#leaderboard-confirm-clear',
);
const leaderboardCancelClear = document.querySelector<HTMLButtonElement>(
  '#leaderboard-cancel-clear',
);
const leaderboardForm =
  document.querySelector<HTMLFormElement>('#leaderboard-form');
const leaderboardInitials = document.querySelector<HTMLInputElement>(
  '#leaderboard-initials',
);
const leaderboardScore = document.querySelector('#leaderboard-score');
const leaderboardMessage = document.querySelector('#leaderboard-message');

if (
  !viewport ||
  !status ||
  !play ||
  !home ||
  !layout ||
  !touchPanel ||
  !touchPad ||
  !touchFire ||
  !controlsPanel ||
  !controlsClose ||
  !handLeft ||
  !handRight ||
  !keyboardArrows ||
  !keyboardQaop ||
  !controlMessage ||
  !modeKeyboard ||
  !modeTouch ||
  !modeRemote ||
  !keyboardOptions ||
  !touchOptions ||
  !remoteOptions ||
  !remoteLeft ||
  !remoteRight ||
  !remoteUpright ||
  !remoteDevice ||
  !remoteMapping ||
  !fireRemoteDiagram ||
  !appleRemoteDiagram ||
  !levelPanel ||
  !levelList ||
  !levelOptions ||
  !levelClose ||
  !levelMessage ||
  !levelPreview ||
  !levelPreviewBack ||
  !levelPreviewArt ||
  !levelPreviewName ||
  !levelPreviewNote ||
  !levelPreviewPlay ||
  !levelPreviewDemo ||
  !pausePanel ||
  !pauseResume ||
  !pauseExit ||
  !overlay ||
  !title ||
  !summary
) {
  throw new Error('The application markup is missing.');
}

game?.addEventListener('dblclick', (event) => event.preventDefault());

let initialQuality: QualitySetting = 'auto';
try {
  initialQuality = readQuality(browserCookieStore(QUALITY_COOKIE).read());
} catch {
  // Use automatic graphics when saved settings are unavailable.
}
const initialDevice = detectDevice({
  userAgent: navigator.userAgent,
  platform: navigator.platform,
  maxTouchPoints: navigator.maxTouchPoints,
  coarse: window.matchMedia?.('(pointer: coarse)').matches ?? false,
  width: window.innerWidth,
});
const initialLowPower = isLowPower({
  fireTv: initialDevice === 'fire-tv',
  cores: navigator.hardwareConcurrency,
  memory: (navigator as { deviceMemory?: number }).deviceMemory,
});
let view: GameView | undefined;
try {
  view = new GameView(
    viewport,
    !(
      initialQuality === 'low' ||
      (initialQuality === 'auto' && initialLowPower)
    ),
  );
} catch (error) {
  console.error('Unable to initialize the Three.js renderer:', error);
  status.textContent =
    'WebGL 2 could not start. Enable hardware acceleration or try a supported browser.';
  title.textContent = 'WEBGL UNAVAILABLE';
  title.hidden = false;
  summary.textContent = status.textContent;
  summary.hidden = false;
  play.disabled = true;
}

if (view) {
  const gameView = view;
  const cameraCookies = browserCookieStore(CAMERA_COOKIE);
  const keyboardCookies = browserCookieStore(KEYBOARD_LAYOUT_COOKIE);
  function saveSetting(store: typeof cameraCookies, value: string): void {
    try {
      if (store.write(value)) return;
    } catch {
      // The visible controls message below also covers unavailable cookie storage.
    }
    if (controlMessage)
      controlMessage.textContent =
        'Setting could not be saved; it applies for this session.';
  }
  function syncCameraButton(): void {
    if (!touchCamera) return;
    const current = gameView.cameraView;
    touchCamera.dataset.view = String(current);
    const label = cameraViewLabel(current, gameView.lowGraphics);
    touchCamera.setAttribute('aria-label', label);
    touchCamera.title = label;
  }
  const cycleCamera = (): void => {
    gameView.cycleCameraView();
    renderedReady = false;
    syncCameraButton();
    if (!demoActive) saveSetting(cameraCookies, String(gameView.cameraView));
  };
  // Touch screens can drop the synthesized click, so act on pointerdown and swallow its follow-up click.
  let cameraPointerHandled = false;
  touchCamera?.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    event.preventDefault();
    cameraPointerHandled = true;
    cycleCamera();
  });
  touchCamera?.addEventListener('click', () => {
    if (cameraPointerHandled) {
      cameraPointerHandled = false;
      return;
    }
    cycleCamera();
  });
  const model = new GameModel();
  const assistCookies = browserCookieStore(STEER_ASSIST_COOKIE);
  try {
    model.steerAssist = readSteerAssist(assistCookies.read());
  } catch {
    model.steerAssist = DEFAULT_STEER_ASSIST;
    controlMessage.textContent =
      'Steer assist could not be read; Off applies for this session.';
  }
  const assistDescriptions: Record<SteerAssist, string> = {
    off: 'No automatic steering or edge correction. You control every correction.',
    low: '5% maximum assistance, only near the road edge.',
    medium: '10% maximum assistance, only near the road edge.',
    high: '15% maximum assistance, only near the road edge.',
  };
  function renderSteerAssist(): void {
    for (const [value, button] of Object.entries(assistButtons))
      button?.setAttribute('aria-pressed', String(value === model.steerAssist));
    if (steerAssistDescription)
      steerAssistDescription.textContent =
        assistDescriptions[model.steerAssist];
  }
  for (const [value, button] of Object.entries(assistButtons)) {
    button?.addEventListener('click', () => {
      model.steerAssist = readSteerAssist(value);
      renderSteerAssist();
      try {
        if (!assistCookies.write(model.steerAssist))
          controlMessage.textContent =
            'Steer assist could not be saved; it applies for this session.';
      } catch {
        controlMessage.textContent =
          'Steer assist could not be saved; it applies for this session.';
      }
    });
  }
  renderSteerAssist();
  const keyboard = new Keyboard();
  try {
    keyboard.layout = readKeyboardLayout(keyboardCookies.read());
  } catch {
    controlMessage.textContent =
      'Keyboard layout could not be read; Arrows applies for this session.';
  }
  keyboard.onCamera = () => cycleCamera();
  const touch = new TouchControls(touchPad, touchFire);
  const remote = new RemoteControls(remoteMenu);
  const gamepad = new GamepadControls();
  const cursor =
    game && gamepadCursorElement
      ? new GamepadCursor(game, gamepadCursorElement)
      : undefined;
  const bindingsCookie = browserCookieStore(BINDINGS_COOKIE);
  let savedBindings = readBindings();
  try {
    savedBindings = readBindings(bindingsCookie.read());
  } catch {
    controlMessage.textContent =
      'Control bindings could not be read; defaults apply for this session.';
  }
  let binding:
    | { mode: BindingMode; action: BindingAction; blocked: Set<string> }
    | undefined;
  let bindingFeedback = '';
  let lastGamepadKind = gamepad.kind;
  function applyBindings(): void {
    keyboard.bindings = effectiveBindings(
      'keyboard',
      savedBindings,
      keyboard.layout,
    );
    remote.bindings = effectiveBindings(
      'remote',
      savedBindings,
      undefined,
      remoteOrientation,
    );
    gamepad.bindings = effectiveBindings(
      'gamepad',
      savedBindings,
      undefined,
      undefined,
      gamepad.kind,
    );
  }
  function bindingText(element: Element | null, text: string): void {
    setText(element?.querySelector('kbd') ?? element, text);
  }
  function renderBindings(): void {
    const mode = controlMode === 'touch' ? undefined : controlMode;
    const values = mode
      ? effectiveBindings(
          mode,
          savedBindings,
          keyboard.layout,
          remoteOrientation,
          gamepad.kind,
        )
      : undefined;
    for (const action of BINDING_ACTIONS) {
      const element = controlsPanel?.querySelector<HTMLButtonElement>(
        `[data-binding="${action}"]`,
      );
      if (!element) continue;
      element.disabled = !mode;
      element.dataset.listening = String(binding?.action === action);
      if (values) {
        const label = bindingLabel(mode!, values[action], gamepad.kind);
        bindingText(element, label);
        element.setAttribute(
          'aria-label',
          `Change ${action === 'shoot' ? 'fire' : action} control: ${label}`,
        );
      }
    }
    if (bindingMessage) {
      bindingMessage.hidden = !binding && !bindingFeedback;
      bindingMessage.textContent = binding
        ? `Press the desired ${binding.mode === 'gamepad' ? 'button or stick direction' : 'key'} for ${binding.action === 'shoot' ? 'fire' : binding.action}. Escape cancels.`
        : bindingFeedback;
    }
    if (bindingCancel) bindingCancel.hidden = !binding;
    if (bindingsReset) bindingsReset.hidden = !mode;
    if (bindingHelp) bindingHelp.hidden = !mode;
  }
  function cancelBinding(): void {
    if (!binding) return;
    binding = undefined;
    bindingFeedback = 'Control change cancelled.';
    renderBindings();
  }
  function beginBinding(action: BindingAction): void {
    if (controlMode === 'touch') return;
    binding = {
      mode: controlMode,
      action,
      blocked:
        controlMode === 'gamepad'
          ? gamepadInputs(navigator.getGamepads?.() ?? [])
          : new Set(),
    };
    bindingFeedback = '';
    keyboard.clear();
    remote.clear();
    renderBindings();
  }
  function captureBinding(input: string): void {
    if (!binding) return;
    const { mode, action } = binding;
    const defaults = effectiveBindings(
      mode,
      { keyboard: {}, remote: {}, gamepad: {} },
      keyboard.layout,
      remoteOrientation,
      gamepad.kind,
    );
    savedBindings = assignBinding(savedBindings, mode, action, input, defaults);
    saveSetting(bindingsCookie, JSON.stringify(savedBindings));
    binding = undefined;
    bindingFeedback = `${action === 'shoot' ? 'Fire' : action[0]!.toUpperCase() + action.slice(1)} set to ${bindingLabel(mode, input, gamepad.kind)}.`;
    applyBindings();
    renderBindings();
  }
  window.addEventListener(
    'keydown',
    (event) => {
      if (!binding || binding.mode === 'gamepad') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (isEscapeKey(event)) {
        cancelBinding();
        return;
      }
      const input =
        binding.mode === 'remote'
          ? remoteKey(event) || event.code || event.key
          : event.code || event.key;
      if (input) captureBinding(input);
    },
    true,
  );
  for (const action of BINDING_ACTIONS) {
    controlsPanel
      .querySelector(`[data-binding="${action}"]`)
      ?.addEventListener('click', () => beginBinding(action));
  }
  bindingCancel?.addEventListener('click', cancelBinding);
  bindingsReset?.addEventListener('click', () => {
    if (controlMode === 'touch') return;
    savedBindings = { ...savedBindings, [controlMode]: {} };
    saveSetting(bindingsCookie, JSON.stringify(savedBindings));
    binding = undefined;
    bindingFeedback = 'Default controls restored.';
    applyBindings();
    renderBindings();
  });
  const controlCookies = browserCookieStore(CONTROL_COOKIE);
  const modeCookies = browserCookieStore(CONTROL_MODE_COOKIE);
  const tiltCookies = browserCookieStore(TILT_COOKIE);
  const orientationCookies = browserCookieStore(REMOTE_ORIENTATION_COOKIE);
  const device = initialDevice;
  if (game) game.dataset.device = device;
  let controlMode: ControlMode = preferredControlMode(device);
  let remoteOrientation: RemoteOrientation = 'left';
  try {
    controlMode = readControlMode(modeCookies.read(), controlMode);
    remoteOrientation = readRemoteOrientation(orientationCookies.read());
  } catch {
    controlMessage.textContent =
      'Control mode cookies are unavailable; this choice applies for this session.';
  }
  keyboard.enabled = controlMode === 'keyboard';
  remote.enabled = controlMode === 'remote';
  remote.orientation = remoteOrientation;
  keyboard.onPause = () => handleBack();
  keyboard.onSelect = () => {
    if (
      model.status === 'ready' ||
      model.status === 'complete' ||
      model.showGameOver ||
      panelOpen()
    )
      remoteMenu('select');
  };
  remote.onCamera = () => cycleCamera();
  applyBindings();
  const progressCookies = browserCookieStore(PROGRESS_COOKIE);
  let unlockedLevel = 1;
  let allowAllLevels = false;
  let selectedLevel: number | undefined;
  try {
    unlockedLevel = readUnlocked(progressCookies.read());
  } catch {
    levelMessage.textContent =
      'Progress cookies are unavailable; unlocked levels apply for this session.';
  }
  function renderLevels(): void {
    for (const button of levelOptions?.querySelectorAll<HTMLButtonElement>(
      'button',
    ) ?? []) {
      const level = Number(button.dataset.level);
      const locked = !allowAllLevels && level > unlockedLevel;
      button.disabled = locked;
      button.setAttribute('aria-disabled', String(locked));
      const note = button.querySelector('small');
      if (note) note.textContent = trackSummary(level, locked);
    }
  }
  function openLevels(): void {
    if (!levelPanel || !levelOptions) return;
    renderLevels();
    if (levelPreview) levelPreview.hidden = true;
    if (levelList) levelList.hidden = false;
    levelPanel.hidden = false;
    levelOptions.scrollTop = 0;
    remote.active = false;
    levelOptions
      .querySelector<HTMLButtonElement>('button:not(:disabled)')
      ?.focus({ preventScroll: true });
  }
  function openLevelPreview(level: number): void {
    if (!allowAllLevels && level > unlockedLevel) return;
    const definition = LEVELS[level - 1];
    if (!definition || !levelPreview || !levelList) return;
    selectedLevel = level;
    audio.setLevel(level);
    levelList.hidden = true;
    levelPreview.hidden = false;
    levelPreview.dataset.level = String(level);
    levelPreview.setAttribute(
      'aria-label',
      `Level preview: ${level}, ${definition.name}`,
    );
    levelPreviewPlay?.setAttribute('title', `Play level ${level}`);
    levelPreviewDemo?.setAttribute(
      'title',
      `Preview demo lap for level ${level}`,
    );
    if (levelPreviewArt) levelPreviewArt.innerHTML = trackScene(level, 'full');
    if (levelPreviewName)
      levelPreviewName.textContent = `${level} • ${definition.name}`;
    if (levelPreviewNote) levelPreviewNote.textContent = trackNote(level);
    levelPreviewPlay?.focus({ preventScroll: true });
  }
  function closeLevelPreview(): void {
    if (!levelPreview || levelPreview.hidden) return;
    levelPreview.hidden = true;
    if (levelList) levelList.hidden = false;
    const button = selectedLevel
      ? levelOptions?.querySelector<HTMLButtonElement>(
          `button[data-level="${selectedLevel}"]`,
        )
      : undefined;
    button?.focus({ preventScroll: true });
  }
  function closeLevels(): void {
    if (levelPreview) levelPreview.hidden = true;
    if (levelList) levelList.hidden = false;
    if (levelPanel) levelPanel.hidden = true;
  }
  function unlockCompleted(level: number): void {
    const next = unlockLevel(unlockedLevel, level);
    if (next === unlockedLevel) return;
    unlockedLevel = next;
    try {
      if (!progressCookies.write(String(unlockedLevel)))
        if (levelMessage)
          levelMessage.textContent =
            'Progress could not be saved; unlocked levels apply for this session.';
    } catch {
      if (levelMessage)
        levelMessage.textContent =
          'Progress cookies are unavailable; unlocked levels apply for this session.';
    }
    renderLevels();
  }
  let handedness: Handedness = 'right';
  try {
    handedness = readHandedness(controlCookies.read());
  } catch {
    controlMessage.textContent =
      'Cookie access is unavailable; controls still work for this session.';
  }
  // Tilt is the default on iOS; it needs a motion permission granted from a tap.
  const tiltDefault =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let tiltSteer = tiltDefault;
  let tiltReady = false;
  try {
    tiltSteer = readTilt(tiltCookies.read(), tiltDefault);
  } catch {
    tiltSteer = tiltDefault;
  }
  function renderControls(): void {
    applyBindings();
    touch.tilt = tiltSteer && tiltReady && controlMode === 'touch';
    document
      .querySelector('#tilt-on')
      ?.setAttribute('aria-pressed', String(tiltSteer));
    document
      .querySelector('#tilt-off')
      ?.setAttribute('aria-pressed', String(!tiltSteer));
    if (touchPanel) touchPanel.dataset.hand = handedness;
    if (touchPanel) touchPanel.dataset.mode = controlMode;
    modeKeyboard?.setAttribute(
      'aria-pressed',
      String(controlMode === 'keyboard'),
    );
    modeTouch?.setAttribute('aria-pressed', String(controlMode === 'touch'));
    modeRemote?.setAttribute('aria-pressed', String(controlMode === 'remote'));
    modeGamepad?.setAttribute(
      'aria-pressed',
      String(controlMode === 'gamepad'),
    );
    if (gamepadOptions) gamepadOptions.hidden = controlMode !== 'gamepad';
    if (gamepadStatus)
      gamepadStatus.textContent = gamepad.kind
        ? `${gamepadLabel(gamepad.kind)} connected`
        : 'Connect a controller and press any button.';
    if (keyboardOptions) keyboardOptions.hidden = controlMode !== 'keyboard';
    if (touchOptions) touchOptions.hidden = controlMode !== 'touch';
    if (remoteOptions) remoteOptions.hidden = controlMode !== 'remote';
    remote.enabled = controlMode === 'remote';
    remote.orientation = remoteOrientation;
    remoteLeft?.setAttribute(
      'aria-pressed',
      String(remoteOrientation === 'left'),
    );
    remoteRight?.setAttribute(
      'aria-pressed',
      String(remoteOrientation === 'right'),
    );
    remoteUpright?.setAttribute(
      'aria-pressed',
      String(remoteOrientation === 'upright'),
    );
    if (fireRemoteDiagram) {
      fireRemoteDiagram.innerHTML = remoteDiagram('fire-tv', remoteOrientation);
      fireRemoteDiagram.dataset.active = String(device === 'fire-tv');
    }
    if (appleRemoteDiagram) {
      appleRemoteDiagram.innerHTML = remoteDiagram(
        'apple-tv',
        remoteOrientation,
      );
      appleRemoteDiagram.dataset.active = String(device === 'apple-tv');
    }
    if (remoteDevice)
      remoteDevice.textContent =
        device === 'fire-tv'
          ? 'Fire TV detected'
          : device === 'apple-tv'
            ? 'Apple TV detected'
            : 'Remote mode';
    const remoteMap = remoteKeys(remoteOrientation);
    const glyph = (key: string) =>
      key === 'Up'
        ? '↑'
        : key === 'Down'
          ? '↓'
          : key === 'Left'
            ? '←'
            : key === 'Right'
              ? '→'
              : key;
    if (remoteMapping)
      remoteMapping.textContent = `D-PAD ${glyph(remoteMap.accelerate)} GAS • ${glyph(remoteMap.brake)} BRAKE • ${glyph(remoteMap.left)} LEFT • ${glyph(remoteMap.right)} RIGHT • PLAY/PAUSE FIRE`;
    const qaop = keyboardKeys('qaop').map((key) => key.slice(3));
    const keys =
      controlMode === 'gamepad'
        ? gamepad.kind === 'meta-quest'
          ? ['LEFT TRIGGER', 'RIGHT TRIGGER', 'STICK ←', 'STICK →']
          : ['LB / L1', 'RB / R1', 'LEFT STICK ←', 'LEFT STICK →']
        : controlMode === 'remote'
          ? [
              glyph(remoteMap.accelerate),
              glyph(remoteMap.brake),
              glyph(remoteMap.left),
              glyph(remoteMap.right),
            ]
          : controlMode === 'touch' || keyboard.layout === 'arrows'
            ? ['↑', '↓', '←', '→']
            : [qaop[2] ?? '', qaop[3] ?? '', qaop[0] ?? '', qaop[1] ?? ''];
    bindingText(keyUp, keys[0] ?? '');
    bindingText(keyDown, keys[1] ?? '');
    bindingText(keyLeft, keys[2] ?? '');
    bindingText(keyRight, keys[3] ?? '');
    if (keyCamera)
      bindingText(
        keyCamera,
        controlMode === 'gamepad'
          ? gamepad.kind === 'playstation'
            ? 'SQUARE'
            : gamepad.kind === 'meta-quest'
              ? 'B / Y'
              : 'X'
          : controlMode === 'touch'
            ? 'BUTTON'
            : controlMode === 'remote'
              ? '—'
              : 'C',
      );
    if (keyFire)
      bindingText(
        keyFire,
        controlMode === 'gamepad'
          ? gamepad.kind === 'playstation'
            ? 'CROSS'
            : gamepad.kind === 'meta-quest'
              ? 'A / X'
              : 'A'
          : controlMode === 'touch'
            ? 'FIRE'
            : controlMode === 'remote'
              ? 'PLAY/PAUSE'
              : 'SPACE',
      );
    if (keyPause)
      bindingText(
        keyPause,
        controlMode === 'gamepad'
          ? 'START / BACK'
          : controlMode === 'remote'
            ? 'BACK'
            : 'ESC',
      );
    if (keySelect)
      bindingText(
        keySelect,
        controlMode === 'gamepad'
          ? 'A / CROSS'
          : controlMode === 'remote'
            ? 'SELECT'
            : controlMode === 'touch'
              ? 'TAP'
              : 'ENTER',
      );
    if (status && model.status === 'ready')
      status.textContent =
        controlMode === 'touch'
          ? 'PRESS RACE • 3 MINUTES • ON-SCREEN CONTROLS'
          : controlMode === 'remote'
            ? 'PLAY/PAUSE TO RACE • D-PAD TO STEER • BACK TO PAUSE'
            : controlMode === 'gamepad'
              ? 'A / CROSS TO RACE • D-PAD TO SELECT • START TO PAUSE'
              : 'PRESS RACE • 3 MINUTES • ARROWS / QAOP • SPACE TO FIRE';
    handLeft?.setAttribute('aria-pressed', String(handedness === 'left'));
    handRight?.setAttribute('aria-pressed', String(handedness === 'right'));
    keyboardArrows?.setAttribute(
      'aria-pressed',
      String(keyboard.layout === 'arrows'),
    );
    keyboardQaop?.setAttribute(
      'aria-pressed',
      String(keyboard.layout === 'qaop'),
    );
    renderBindings();
  }
  function setMode(value: ControlMode): void {
    cancelBinding();
    controlMode = value;
    keyboard.clear();
    touch.clear();
    remote.clear();
    keyboard.enabled = value === 'keyboard';
    remote.enabled = value === 'remote';
    try {
      if (!modeCookies.write(value) && controlMessage)
        controlMessage.textContent =
          'Cookies are blocked; this choice applies for this session.';
    } catch {
      if (controlMessage)
        controlMessage.textContent =
          'Cookie access is unavailable; this choice applies for this session.';
    }
    renderControls();
  }
  function setRemoteOrientation(value: RemoteOrientation): void {
    remoteOrientation = value;
    remote.orientation = value;
    remote.clear();
    try {
      if (!orientationCookies.write(value) && controlMessage)
        controlMessage.textContent =
          'Cookies are blocked; remote orientation applies for this session.';
    } catch {
      if (controlMessage)
        controlMessage.textContent =
          'Remote orientation could not be saved; it applies for this session.';
    }
    renderControls();
  }
  async function setTilt(value: boolean): Promise<void> {
    const message = document.querySelector('#tilt-message');
    tiltReady = value ? await TouchControls.requestTiltPermission() : tiltReady;
    if (value && !tiltReady) {
      if (message)
        message.textContent =
          'Motion access was denied or is unavailable. In Safari, allow Motion & Orientation access and try again.';
      return;
    }
    if (message) message.textContent = '';
    tiltSteer = value;
    try {
      tiltCookies.write(value ? 'on' : 'off');
    } catch {
      // Setting still applies for this session.
    }
    renderControls();
  }
  document.addEventListener('click', () => {
    if (tiltSteer && !tiltReady && controlMode === 'touch')
      void TouchControls.requestTiltPermission().then((ok) => {
        tiltReady = ok;
        renderControls();
      });
  });
  function setHand(value: Handedness): void {
    handedness = value;
    try {
      if (!controlCookies.write(value))
        if (controlMessage)
          controlMessage.textContent =
            'Cookies are blocked; this choice applies for this session.';
    } catch {
      if (controlMessage)
        controlMessage.textContent =
          'Cookie access is unavailable; this choice applies for this session.';
    }
    renderControls();
  }
  renderControls();
  const audio = new ArcadeAudio();
  const homeMusic = new HomeMusic(new Audio(HOME_MUSIC_URL));
  const audioCookies = browserCookieStore(AUDIO_COOKIE);
  let audioVolumes = { ...DEFAULT_AUDIO_VOLUMES };
  let audioChanged = false;
  try {
    audioVolumes = readAudioVolumes(audioCookies.read());
  } catch {
    if (controlMessage)
      controlMessage.textContent =
        'Audio settings could not be read; defaults apply for this session.';
  }
  function renderAudio(): void {
    if (musicVolume) musicVolume.value = String(audioVolumes.music);
    if (introVolume) introVolume.value = String(audioVolumes.intro);
    if (effectsVolume) effectsVolume.value = String(audioVolumes.effects);
    if (musicValue) musicValue.textContent = `${audioVolumes.music}%`;
    if (introValue) introValue.textContent = `${audioVolumes.intro}%`;
    if (effectsValue) effectsValue.textContent = `${audioVolumes.effects}%`;
    audio.setVolumes(audioVolumes);
    homeMusic.setVolume(audioVolumes.intro);
  }
  function changeAudio(
    channel: keyof typeof audioVolumes,
    value: string,
  ): void {
    audioVolumes = { ...audioVolumes, [channel]: volumeLevel(Number(value)) };
    audioChanged = true;
    audio.unlock();
    renderAudio();
    saveAudio();
    if (channel === 'intro' && model.status === 'ready') homeMusic.enable();
  }
  function saveAudio(channel?: keyof typeof audioVolumes): void {
    try {
      if (audioCookies.write(serializeAudioVolumes(audioVolumes))) {
        audioChanged = false;
      } else if (controlMessage) {
        controlMessage.textContent =
          'Cookies are blocked; audio settings apply for this session.';
      }
    } catch {
      if (controlMessage)
        controlMessage.textContent =
          'Audio settings could not be saved; they apply for this session.';
    }
    if (channel && channel !== 'intro') audio.preview(channel);
  }
  musicVolume?.addEventListener('input', () =>
    changeAudio('music', musicVolume.value),
  );
  introVolume?.addEventListener('input', () =>
    changeAudio('intro', introVolume.value),
  );
  effectsVolume?.addEventListener('input', () =>
    changeAudio('effects', effectsVolume.value),
  );
  musicVolume?.addEventListener('change', () => saveAudio('music'));
  introVolume?.addEventListener('change', () => saveAudio('intro'));
  effectsVolume?.addEventListener('change', () => saveAudio('effects'));
  renderAudio();
  audio.preload();
  homeMusic.play();
  function syncIntroAudio(): void {
    if (!introAudio) return;
    const hidden =
      model.status !== 'ready' ||
      !homeMusic.needsGesture ||
      audioVolumes.intro === 0;
    if (introAudio.hidden !== hidden) introAudio.hidden = hidden;
  }
  introAudio?.addEventListener('click', () => {
    homeMusic.enable();
    syncIntroAudio();
  });
  const qualityCookies = browserCookieStore(QUALITY_COOKIE);
  const lowPower = initialLowPower;
  let quality: QualitySetting = initialQuality;
  if (qualitySelect) qualitySelect.value = quality;
  gameView.setQuality(quality, lowPower);
  try {
    gameView.setCameraView(readCameraView(cameraCookies.read()));
  } catch {
    controlMessage.textContent =
      'Camera view could not be read; Close Behind applies for this session.';
  }
  if (game) game.dataset.quality = gameView.lowGraphics ? 'low' : quality;
  syncCameraButton();
  qualitySelect?.addEventListener('change', () => {
    quality = readQuality(qualitySelect.value);
    gameView.setQuality(quality, lowPower);
    warmedLevels.clear();
    if (game) game.dataset.quality = gameView.lowGraphics ? 'low' : quality;
    syncCameraButton();
    if (gameView.lowGraphics) renderRaceFlag(play!, 0);
    try {
      qualityCookies.write(quality);
    } catch {
      if (controlMessage)
        controlMessage.textContent =
          'Graphics setting could not be saved; it applies for this session.';
    }
  });
  const leaderboard = new Leaderboard(browserCookieStore());
  const notifications = new Notifications(hazard!);
  renderRaceFlag(play, 0);
  const raceButtonMarkup = play.innerHTML;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let lastFlagFrame = 0;
  leaderboard.load();
  let previous = performance.now();
  let frame = 0;
  let previousSpeed = 1;
  let speedPickupAt = -Infinity;
  let previousFire = 1;
  let previousLocked = false;
  let previousCollected = 0;
  let offered = false;
  let submittedScore: number | undefined;
  let previousMenu = false;
  let hudEnvironment: 'real' | 'sci-fi' | undefined;
  let playedEndJingle = false;
  let previewLevel = 0;
  let renderedReady = false;
  let loading = false;
  const warmedLevels = new Set<number>();
  let demoActive = false;
  let lastDemoLevel = 0;
  let lastDemoCamera: CameraView | undefined;
  let demoCameraBefore: CameraView | undefined;
  let lastInput = performance.now();
  let gamepadWasActive = false;
  let worldFlashTimer: number | undefined;

  function flashWorld(environment: typeof model.environment): void {
    if (!viewport) return;
    const target = viewport;
    if (worldFlashTimer !== undefined) window.clearTimeout(worldFlashTimer);
    target.dataset.worldFlash = environment;
    target.dataset.worldFlashActive = 'true';
    worldFlashTimer = window.setTimeout(
      () => {
        delete target.dataset.worldFlashActive;
        worldFlashTimer = undefined;
      },
      reducedMotion?.matches ? 35 : 70,
    );
  }

  function panelOpen(): boolean {
    return !!(
      (levelPanel && !levelPanel.hidden) ||
      (controlsPanel && !controlsPanel.hidden) ||
      (leaderboardPanel && !leaderboardPanel.hidden) ||
      (pausePanel && !pausePanel.hidden)
    );
  }

  function userActivity(event?: Event): void {
    lastInput = performance.now();
    if (
      model.status === 'playing' &&
      event &&
      [
        'keydown',
        'pointerdown',
        'touchend',
        'click',
        'gamepadconnected',
      ].includes(event.type)
    )
      audio.unlock();
    if (
      model.status === 'ready' &&
      (!event ||
        [
          'keydown',
          'pointerdown',
          'touchend',
          'click',
          'gamepadconnected',
        ].includes(event.type))
    ) {
      audio.unlock();
      homeMusic.enable();
    }
    if (!demoActive) return;
    if (event && event.type !== 'pointermove') {
      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();
    } else event?.stopImmediatePropagation();
    exitRace();
  }

  for (const type of [
    'keydown',
    'pointerdown',
    'pointermove',
    'wheel',
    'touchstart',
    'touchend',
    'click',
    'gamepadconnected',
  ])
    window.addEventListener(type, userActivity, {
      capture: true,
      passive: type === 'pointermove' || type === 'touchstart',
    });

  function startDemo(
    level = randomDemoLevel(Math.random, lastDemoLevel),
  ): void {
    if (!demoActive) demoCameraBefore = gameView.cameraView;
    demoActive = true;
    lastDemoLevel = level;
    lastDemoCamera = randomDemoCamera(
      Math.random,
      lastDemoCamera ?? gameView.cameraView,
      gameView.lowGraphics,
    );
    gameView.setCameraView(lastDemoCamera);
    syncCameraButton();
    model.demo = true;
    startRace(level);
    if (game) game.dataset.demo = 'true';
  }

  function positionMenu(): void {
    if (
      !overlay ||
      !logo ||
      !play ||
      !progress ||
      overlay.hidden ||
      logo.hidden ||
      overlay.dataset.result === 'true'
    )
      return;
    const logoBottom = logo.getBoundingClientRect().bottom;
    let infoTop = progress.getBoundingClientRect().top;
    if (title && !title.hidden)
      infoTop = Math.min(infoTop, title.getBoundingClientRect().top);
    if (summary && !summary.hidden)
      infoTop = Math.min(infoTop, summary.getBoundingClientRect().top);
    if (timeBonusPanel && !timeBonusPanel.hidden)
      infoTop = Math.min(infoTop, timeBonusPanel.getBoundingClientRect().top);
    const actionsHeight =
      play.parentElement?.getBoundingClientRect().height ||
      play.getBoundingClientRect().height ||
      120;
    const midpoint = (logoBottom + infoTop) / 2;
    const top = Math.max(
      logoBottom + actionsHeight / 2 + 8,
      Math.min(midpoint, infoTop - actionsHeight / 2 - 8),
    );
    overlay.style.setProperty('--race-top', `${top}px`);
  }
  window.addEventListener('resize', positionMenu);
  logo?.querySelector('img')?.addEventListener('load', positionMenu);

  function renderLeaderboard(): void {
    if (
      !leaderboardList ||
      !leaderboardConsent ||
      !leaderboardForm ||
      !leaderboardClear ||
      !leaderboardMessage
    )
      return;
    leaderboardList.replaceChildren();
    if (!leaderboard.entries.length) {
      const empty = document.createElement('li');
      empty.textContent = 'No scores yet.';
      leaderboardList.append(empty);
    }
    for (const entry of leaderboard.entries) {
      const row = document.createElement('li');
      row.textContent = entry.initials;
      const score = document.createElement('span');
      score.textContent = String(entry.score).padStart(6, '0');
      row.append(score);
      const date = document.createElement('small');
      const timestamp =
        entry.achievedAt === undefined
          ? '—'
          : new Date(entry.achievedAt).toLocaleString(undefined, {
              dateStyle: 'short',
              timeStyle: 'short',
            });
      date.textContent = `LEVELS ${entry.levelsPlayed ?? entry.level ?? '—'}/${LEVELS.length} • ${timestamp}`;
      if (entry.achievedAt !== undefined)
        date.title = new Date(entry.achievedAt).toISOString();
      row.append(date);
      leaderboardList.append(row);
    }
    leaderboardConsent.hidden = leaderboard.consent === 'allowed';
    leaderboardClear.hidden = leaderboard.consent !== 'allowed';
    if (leaderboardClearWarning) leaderboardClearWarning.hidden = true;
    const eligible =
      !demoActive &&
      (model.showGameOver ||
        (model.status === 'complete' && model.level === LEVELS.length)) &&
      qualifies(leaderboard.entries, model.score) &&
      submittedScore !== model.score;
    leaderboardForm.hidden = leaderboard.consent !== 'allowed' || !eligible;
    if (leaderboardScore)
      leaderboardScore.textContent = `SCORE ${formatScore(model.score)} • LEVELS ${model.levelsPlayed}/${LEVELS.length}`;
    leaderboardMessage.textContent =
      leaderboard.message ||
      (leaderboard.consent === 'allowed' && !eligible
        ? model.showGameOver ||
          (model.status === 'complete' && model.level === LEVELS.length)
          ? submittedScore === model.score
            ? 'This score is already saved.'
            : 'This score is outside the top 10; no initials needed.'
          : 'Finish a run to submit a qualifying score.'
        : '');
  }

  function openLeaderboard(): void {
    if (!leaderboardPanel) return;
    keyboard.clear();
    touch.clear();
    remote.clear();
    remote.active = false;
    leaderboardPanel.hidden = false;
    renderLeaderboard();
  }

  leaderboardButton?.addEventListener('click', openLeaderboard);
  leaderboardClose?.addEventListener('click', () => {
    if (leaderboardPanel) leaderboardPanel.hidden = true;
    const paused = !!pausePanel && !pausePanel.hidden;
    remote.active = model.status === 'playing' && !paused;
    if (paused) document.querySelector<HTMLElement>('#pause-scores')?.focus();
  });
  leaderboardAllow?.addEventListener('click', () => {
    leaderboard.allow();
    renderLeaderboard();
  });
  leaderboardDeny?.addEventListener('click', () => {
    leaderboard.deny();
    renderLeaderboard();
  });
  leaderboardClear?.addEventListener('click', () => {
    if (leaderboardClearWarning) leaderboardClearWarning.hidden = false;
  });
  leaderboardCancelClear?.addEventListener('click', () => {
    if (leaderboardClearWarning) leaderboardClearWarning.hidden = true;
  });
  leaderboardConfirmClear?.addEventListener('click', () => {
    leaderboard.deny();
    renderLeaderboard();
  });
  leaderboardForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!leaderboardInitials) return;
    if (
      leaderboard.save(
        leaderboardInitials.value,
        model.score,
        Date.now(),
        model.level,
        model.levelsPlayed,
      )
    ) {
      submittedScore = model.score;
      leaderboardInitials.value = '';
    }
    renderLeaderboard();
  });

  function startRace(level?: number): void {
    closeLevels();
    model.demo = demoActive;
    homeMusic.stop();
    if (level !== undefined) model.startLevel(level);
    else if (model.status === 'complete' && model.level < LEVELS.length)
      model.nextLevel();
    else if (model.status === 'over') model.retryLevel();
    else model.start();
    if (progress)
      progress.textContent = `LEVEL ${model.level}/${LEVELS.length} • ${model.levelConfig.name} • ${LEVEL_THEMES[model.level - 1]?.name ?? ''}`;
    offered = false;
    playedEndJingle = false;
    notifications.clear();
    keyboard.clear();
    touch.clear();
    remote.clear();
    remote.active = model.status === 'playing';
    audio.unlock();
    audio.setLevel(model.level);
    play?.blur();
    if (home) home.hidden = true;
    if (overlay) overlay.hidden = true;
    if (logo) logo.hidden = true;
    if (game) game.dataset.menu = 'false';
    renderedReady = false;
    previousSpeed = model.speedMultiplier;
    speedPickupAt = -Infinity;
    previousFire = model.fireMultiplier;
    previousLocked = model.firePowerLocked;
    previousCollected = model.fireCollected;
    if (model.level === 1) submittedScore = undefined;
    if (model.status === 'playing' && !warmedLevels.has(model.level))
      void loadLevel(model.level);
  }
  async function loadLevel(level: number): Promise<void> {
    loading = true;
    if (loadingScreen) loadingScreen.hidden = false;
    if (loadingTitle)
      loadingTitle.textContent = `LOADING LEVEL ${level} • ${model.levelConfig.name}`;
    try {
      await gameView.prewarm(level, (fraction, label) => {
        const percent = Math.round(fraction * 100);
        if (loadingFill) loadingFill.style.width = `${percent}%`;
        loadingBar?.setAttribute('aria-valuenow', String(percent));
        if (loadingDetail) loadingDetail.textContent = label;
      });
      warmedLevels.add(level);
    } catch (error) {
      console.error('Level preload failed:', error);
    } finally {
      if (loadingScreen) loadingScreen.hidden = true;
      keyboard.clear();
      touch.clear();
      remote.clear();
      previous = performance.now();
      loading = false;
    }
  }
  nextLevelPreview?.addEventListener('click', () => {
    if (model.status === 'complete' && model.nextLevelConfig) startRace();
  });
  function renderNextLevelPreview(): void {
    if (!nextLevelPreview) return;
    const next =
      model.status === 'complete' ? model.nextLevelConfig : undefined;
    nextLevelPreview.hidden = !next;
    if (resultDock) resultDock.dataset.preview = String(!!next);
    if (game) game.dataset.nextPreview = String(!!next);
    if (!next) {
      previewLevel = 0;
      return;
    }
    if (previewLevel === next.id) return;
    previewLevel = next.id;
    nextLevelPreview.dataset.level = String(next.id);
    nextLevelPreview.setAttribute(
      'aria-label',
      `Next level: ${next.id}, ${next.name}`,
    );
    if (nextLevelArt) nextLevelArt.innerHTML = trackScene(next.id, 'thumbnail');
    if (nextLevelName) nextLevelName.textContent = `${next.id} • ${next.name}`;
    if (nextLevelNote) nextLevelNote.textContent = trackNote(next.id);
  }
  function resumeRace(): void {
    if (pausePanel) pausePanel.hidden = true;
    keyboard.clear();
    touch.clear();
    remote.clear();
    remote.active = model.status === 'playing';
    pauseResume?.blur();
  }
  function exitRace(): void {
    if (demoActive && demoCameraBefore !== undefined) {
      gameView.setCameraView(demoCameraBefore);
      syncCameraButton();
    }
    demoCameraBefore = undefined;
    demoActive = false;
    lastInput = performance.now();
    model.demo = false;
    if (game) game.dataset.demo = 'false';
    model.exit();
    homeMusic.enable();
    if (pausePanel) pausePanel.hidden = true;
    if (levelPanel) levelPanel.hidden = true;
    if (levelPreview) levelPreview.hidden = true;
    if (levelList) levelList.hidden = false;
    if (leaderboardPanel) leaderboardPanel.hidden = true;
    if (controlsPanel && !controlsPanel.hidden) closeControls();
    if (home) home.hidden = true;
    notifications.clear();
    renderedReady = false;
    keyboard.clear();
    touch.clear();
    remote.clear();
    remote.active = false;
    if (play) play.innerHTML = raceButtonMarkup;
    if (overlay) overlay.hidden = false;
    if (logo) logo.hidden = false;
    if (game) game.dataset.menu = 'true';
    if (title) title.hidden = true;
    if (summary) summary.hidden = true;
    offered = false;
    playedEndJingle = false;
    if (progress)
      progress.textContent = `LEVEL 1/${LEVELS.length} • ${LEVELS[0]!.name} • ${LEVEL_THEMES[0].name}`;
    play?.focus();
    requestAnimationFrame(positionMenu);
  }
  pauseResume.addEventListener('click', resumeRace);
  pauseExit.addEventListener('click', exitRace);
  function syncFullscreen(): void {
    const active = !!document.fullscreenElement;
    const label = fullscreenLabel(active);
    const text = settingsFullscreen?.querySelector('span');
    if (text) text.textContent = label;
    settingsFullscreen?.setAttribute(
      'aria-label',
      active ? 'Switch to window' : 'Switch to full screen',
    );
    settingsFullscreen?.setAttribute('aria-pressed', String(active));
  }
  let wasFullscreen = !!document.fullscreenElement;
  document.addEventListener('fullscreenchange', () => {
    syncFullscreen();
    if (
      wasFullscreen &&
      !document.fullscreenElement &&
      model.status === 'playing' &&
      pausePanel?.hidden
    )
      handleBack();
    wasFullscreen = !!document.fullscreenElement;
  });
  let fullscreenBusy = false;
  settingsFullscreen?.addEventListener('click', () => {
    if (fullscreenBusy) return;
    fullscreenBusy = true;
    if (settingsFullscreen) settingsFullscreen.disabled = true;
    void toggleFullscreen(document, document.documentElement)
      .then(
        () => syncFullscreen(),
        (error: unknown) => {
          if (controlMessage)
            controlMessage.textContent =
              error instanceof Error
                ? error.message
                : 'Fullscreen could not be changed.';
        },
      )
      .finally(() => {
        fullscreenBusy = false;
        if (settingsFullscreen) settingsFullscreen.disabled = false;
        syncFullscreen();
      });
  });
  syncFullscreen();
  document
    .querySelector<HTMLButtonElement>('#pause-controls')
    ?.addEventListener('click', () => layout?.click());
  document
    .querySelector<HTMLButtonElement>('#pause-scores')
    ?.addEventListener('click', openLeaderboard);
  home.addEventListener('click', exitRace);
  mobileExit?.addEventListener('click', handleBack);
  function handleBack(): void {
    if (leaderboardPanel && !leaderboardPanel.hidden) {
      leaderboardPanel.hidden = true;
      if (pausePanel && !pausePanel.hidden)
        document.querySelector<HTMLElement>('#pause-scores')?.focus();
      return;
    }
    if (controlsPanel && !controlsPanel.hidden) {
      closeControls();
      return;
    }
    if (levelPanel && !levelPanel.hidden) {
      if (levelPreview && !levelPreview.hidden) {
        closeLevelPreview();
        return;
      }
      levelPanel.hidden = true;
      play?.focus({ preventScroll: true });
      return;
    }
    if (pausePanel && !pausePanel.hidden) {
      resumeRace();
      return;
    }
    if (model.status !== 'playing') return;
    keyboard.clear();
    touch.clear();
    remote.clear();
    remote.active = false;
    if (pausePanel) pausePanel.hidden = false;
    pauseResume?.focus();
  }
  function remoteMenu(action: RemoteMenuAction): void {
    if (action === 'back') {
      handleBack();
      return;
    }
    const panel = [
      leaderboardPanel,
      controlsPanel,
      pausePanel,
      levelPanel,
    ].find((item) => item && !item.hidden);
    const focusables = panel
      ? [
          ...panel.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]',
          ),
        ]
      : [play, home, layout, leaderboardButton, nextLevelPreview].filter(
          (item): item is HTMLButtonElement => !!item,
        );
    const visible = focusables.filter(
      (item) => item.getClientRects().length > 0 && !item.hidden,
    );
    if (!visible.length) return;
    const focused = document.activeElement;
    const index = visible.findIndex((item) => item === focused);
    if (action === 'select') {
      if (cursor?.active && cursor.hovered) {
        const target = cursor.hovered;
        cursor.hide();
        target.focus();
        target.click();
        return;
      }
      if (focused === leaderboardInitials && index >= 0) {
        const next = visible[index + 1];
        if (next) {
          next.focus();
          return;
        }
      }
      const target = index >= 0 ? visible[index] : visible[0];
      target?.focus();
      target?.click();
      return;
    }
    if (
      focused === leaderboardInitials &&
      focused instanceof HTMLInputElement
    ) {
      const position = focused.selectionStart ?? 0;
      if (action === 'left' || action === 'right') {
        const next = Math.max(
          0,
          Math.min(2, position + (action === 'left' ? -1 : 1)),
        );
        focused.setSelectionRange(next, next);
        return;
      }
      const edited = menuInitials(focused.value, position, action);
      focused.value = edited.value;
      focused.setSelectionRange(edited.position, edited.position);
      focused.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (focused instanceof HTMLInputElement && focused.type === 'range') {
      const direction = remoteRangeStep(action);
      if (direction) {
        const step = Number(focused.step) || 1;
        const delta = direction * step * 5;
        focused.value = String(
          Math.min(
            Number(focused.max),
            Math.max(Number(focused.min), Number(focused.value) + delta),
          ),
        );
        focused.dispatchEvent(new Event('input', { bubbles: true }));
        focused.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
    }
    if (
      focused instanceof HTMLSelectElement &&
      (action === 'left' || action === 'right')
    ) {
      const next = focused.selectedIndex + (action === 'left' ? -1 : 1);
      if (next >= 0 && next < focused.options.length) {
        focused.selectedIndex = next;
        focused.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }
    const grid =
      panel === levelPanel && focused instanceof HTMLButtonElement
        ? focused.parentElement === levelOptions
          ? visible.filter((item) => item.parentElement === levelOptions)
          : undefined
        : undefined;
    const gridIndex = grid?.findIndex((item) => item === focused) ?? -1;
    const gridTarget =
      grid && gridIndex >= 0
        ? menuGridIndex(
            grid.map((item) => {
              const rect = item.getBoundingClientRect();
              return { x: rect.x, y: rect.y };
            }),
            gridIndex,
            action,
          )
        : undefined;
    const next =
      gridTarget !== undefined && grid
        ? visible.indexOf(grid[gridTarget]!)
        : action === 'left' || action === 'up'
          ? index < 0
            ? visible.length - 1
            : (index - 1 + visible.length) % visible.length
          : (index + 1) % visible.length;
    const target = visible[next];
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  window.addEventListener('keydown', (event) => {
    if (isEscapeKey(event)) {
      if (event.repeat) return;
      event.preventDefault();
      handleBack();
      return;
    }
    if (event.defaultPrevented) return;
    if (event.key === 'Shift' && !levelPanel.hidden) {
      allowAllLevels = true;
      renderLevels();
    }
  });
  play.addEventListener('click', (event) => {
    if (model.status === 'ready' || event.shiftKey) {
      allowAllLevels = event.shiftKey;
      openLevels();
      return;
    }
    startRace();
  });
  play.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.shiftKey) {
      event.preventDefault();
      allowAllLevels = true;
      openLevels();
    }
  });
  for (const level of LEVELS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.level = String(level.id);
    button.innerHTML = `${trackScene(level.id, 'thumbnail')}<strong>${level.id} • ${level.name}</strong><small>${trackSummary(level.id)}</small>`;
    button.addEventListener('click', () => {
      openLevelPreview(level.id);
    });
    levelOptions.append(button);
  }
  renderLevels();
  levelClose.addEventListener('click', () => {
    closeLevels();
    remote.active = model.status === 'playing';
    play.focus();
  });
  levelPreviewBack.addEventListener('click', closeLevelPreview);
  levelPreviewPlay.addEventListener('click', () => {
    if (selectedLevel !== undefined) startRace(selectedLevel);
  });
  levelPreviewDemo.addEventListener('click', () => {
    if (selectedLevel === undefined) return;
    closeLevels();
    startDemo(selectedLevel);
  });
  layout.addEventListener('click', () => {
    keyboard.clear();
    touch.clear();
    remote.clear();
    remote.active = false;
    controlsPanel.hidden = false;
    const content = controlsPanel.firstElementChild;
    if (content) content.scrollTop = 0;
    renderControls();
    const selected =
      controlMode === 'touch'
        ? modeTouch
        : controlMode === 'remote'
          ? modeRemote
          : controlMode === 'gamepad'
            ? modeGamepad
            : modeKeyboard;
    selected?.focus({ preventScroll: true });
  });
  function closeControls(): void {
    if (!controlsPanel || controlsPanel.hidden) return;
    cancelBinding();
    if (audioChanged) saveAudio();
    controlsPanel.hidden = true;
    const paused = !!pausePanel && !pausePanel.hidden;
    remote.active = model.status === 'playing' && !paused;
    if (paused) document.querySelector<HTMLElement>('#pause-controls')?.focus();
    else layout?.focus();
  }
  controlsClose.addEventListener('click', closeControls);
  let controlsDragStarted = false;
  controlsPanel.addEventListener('pointerdown', (event) => {
    controlsDragStarted = event.target !== controlsPanel;
  });
  controlsPanel.addEventListener('click', (event) => {
    if (event.target === controlsPanel && !controlsDragStarted) closeControls();
    controlsDragStarted = false;
  });
  document
    .querySelector('#tilt-on')
    ?.addEventListener('click', () => void setTilt(true));
  document
    .querySelector('#tilt-off')
    ?.addEventListener('click', () => void setTilt(false));
  handLeft.addEventListener('click', () => setHand('left'));
  handRight.addEventListener('click', () => setHand('right'));
  modeKeyboard.addEventListener('click', () => setMode('keyboard'));
  modeTouch.addEventListener('click', () => setMode('touch'));
  modeRemote.addEventListener('click', () => setMode('remote'));
  modeGamepad?.addEventListener('click', () => setMode('gamepad'));
  remoteLeft.addEventListener('click', () => setRemoteOrientation('left'));
  remoteRight.addEventListener('click', () => setRemoteOrientation('right'));
  remoteUpright.addEventListener('click', () =>
    setRemoteOrientation('upright'),
  );
  keyboardArrows.addEventListener('click', () => {
    keyboard.layout = 'arrows';
    keyboard.clear();
    saveSetting(keyboardCookies, keyboard.layout);
    renderControls();
  });
  keyboardQaop.addEventListener('click', () => {
    keyboard.layout = 'qaop';
    keyboard.clear();
    saveSetting(keyboardCookies, keyboard.layout);
    renderControls();
  });
  function tick(now: number): void {
    const wallDt = (now - previous) / 1000;
    const dt = Math.min(wallDt, 0.05);
    previous = now;
    if (loading) {
      frame = requestAnimationFrame(tick);
      return;
    }
    if (document.hidden) {
      lastInput = now;
      frame = requestAnimationFrame(tick);
      return;
    }
    const pads = navigator.getGamepads?.() ?? [];
    const padActive = gamepadInput(pads);
    const menu =
      model.status === 'ready' ||
      model.status === 'complete' ||
      model.showGameOver ||
      !!panelOpen();
    keyboard.menu = menu;
    const wasBinding = !!binding;
    if (binding?.mode === 'gamepad') {
      const inputs = gamepadInputs(pads);
      for (const input of binding.blocked)
        if (!inputs.has(input)) binding.blocked.delete(input);
      const input = [...inputs].find((item) => !binding!.blocked.has(item));
      if (input) captureBinding(input);
    }
    const gamepadEvents = gamepad.poll(pads, menu && !binding);
    if (gamepad.kind !== lastGamepadKind) {
      lastGamepadKind = gamepad.kind;
      applyBindings();
      renderBindings();
    }
    if (gamepadStatus && gamepadOptions && !gamepadOptions.hidden)
      gamepadStatus.textContent = gamepad.kind
        ? `${gamepadLabel(gamepad.kind)} connected`
        : 'Connect a controller and press any button.';
    if (!binding && !wasBinding) {
      for (const event of gamepadEvents) {
        if (event === 'camera') cycleCamera();
        else if (event === 'back' && model.status === 'playing' && !panelOpen())
          handleBack();
        else if (menu) {
          if (['up', 'down', 'left', 'right'].includes(event)) cursor?.hide();
          remoteMenu(event);
        }
      }
    }
    if (menu && gamepad.kind && !binding)
      cursor?.update(gamepad.pointer.x, gamepad.pointer.y, dt);
    else cursor?.hide();
    if (padActive && !gamepadWasActive) {
      if (demoActive) userActivity();
      else lastInput = now;
    }
    gamepadWasActive = padActive;
    if (demoShouldStart(lastInput, now, model.status === 'ready', panelOpen()))
      startDemo();
    if (mobileExit) mobileExit.hidden = model.status !== 'playing';
    syncIntroAudio();
    if (home)
      home.hidden = !(model.showGameOver || model.status === 'complete');
    remote.active =
      model.status === 'playing' &&
      (!leaderboardPanel || leaderboardPanel.hidden) &&
      (!controlsPanel || controlsPanel.hidden) &&
      (!levelPanel || levelPanel.hidden) &&
      (!pausePanel || pausePanel.hidden);
    if (
      (leaderboardPanel && !leaderboardPanel.hidden) ||
      (controlsPanel && !controlsPanel.hidden) ||
      (levelPanel && !levelPanel.hidden) ||
      (pausePanel && !pausePanel.hidden)
    ) {
      model.advanceTimeBonus(wallDt);
      gameView.renderStatic();
      audio.update(model.speed * model.effectiveSpeedMultiplier, false);
      frame = requestAnimationFrame(tick);
      return;
    }
    model.step(
      dt,
      demoActive
        ? demoControls(model)
        : controlMode === 'gamepad'
          ? gamepad.controls
          : gamepad.kind
            ? mergeControls(
                controlMode === 'touch'
                  ? touch.controls
                  : controlMode === 'remote'
                    ? remote.controls
                    : keyboard.controls,
                gamepad.controls,
              )
            : controlMode === 'touch'
              ? touch.controls
              : controlMode === 'remote'
                ? remote.controls
                : keyboard.controls,
      wallDt,
    );
    if (demoActive && (model.status === 'complete' || model.showGameOver))
      exitRace();
    remote.active =
      model.status === 'playing' &&
      (!leaderboardPanel || leaderboardPanel.hidden) &&
      (!controlsPanel || controlsPanel.hidden) &&
      (!levelPanel || levelPanel.hidden) &&
      (!pausePanel || pausePanel.hidden);
    const menuVisible =
      model.status === 'ready' ||
      model.status === 'complete' ||
      model.showGameOver;
    if (overlay)
      overlay.dataset.result = String(
        model.status === 'complete' || model.showGameOver,
      );
    if (game)
      game.dataset.result = String(
        model.status === 'complete' || model.showGameOver,
      );
    if (logo) logo.hidden = !menuVisible;
    if (game) {
      game.dataset.menu = String(menuVisible);
      game.dataset.playing = String(model.status === 'playing' && !menuVisible);
      game.dataset.camera = viewport?.dataset.camera ?? '';
    }
    if (menuVisible !== previousMenu) {
      previousMenu = menuVisible;
      if (menuVisible) requestAnimationFrame(positionMenu);
    }
    renderNextLevelPreview();
    if (menuVisible && !gameView.lowGraphics && now - lastFlagFrame > 32) {
      renderRaceFlag(play!, reducedMotion?.matches ? 0 : now / 1000);
      lastFlagFrame = now;
    }
    if (touchPanel)
      touchPanel.hidden = model.status !== 'playing' || controlMode !== 'touch';
    if (gameView.environment !== model.environment) {
      if (model.events.includes('world')) flashWorld(model.environment);
      gameView.setEnvironment(
        model.environment,
        model.events.includes('world'),
        reducedMotion?.matches,
      );
    }
    if (model.status === 'ready' && renderedReady) {
      gameView.renderStatic();
    } else {
      gameView.update(model, wallDt);
      if (model.status === 'ready') renderedReady = true;
    }
    if (model.events.includes('shoot')) audio.playerFire();
    if (model.events.includes('enemy')) audio.enemyDestroyed();
    if (model.events.includes('crash')) audio.collision();
    if (model.events.includes('enemy-shoot'))
      audio.enemyFire(model.lastEnemyFire ?? 'bullet');
    if (model.events.includes('pickup')) audio.pickup();
    if (model.events.includes('cyclone')) audio.collision();
    if (model.events.includes('space-start')) audio.pickup();
    if (model.events.includes('breaker-start')) audio.pickup();
    if (model.events.includes('breaker-car')) audio.enemyFire('bullet');
    if (
      model.events.includes('breaker-row') ||
      model.events.includes('breaker-reward')
    )
      audio.pickup();
    if (model.events.includes('breaker-row'))
      notifications.push({
        key: `breaker-row:${model.breaker.clearedRows}`,
        kind: 'breaker',
        icon: '',
        label: `+${BREAKER.rowScore} BONUS`,
      });
    if (model.events.includes('breaker-miss')) audio.collision();
    if (model.events.includes('breaker-release')) audio.enemyFire('bullet');
    if (model.events.includes('breaker-hit')) audio.collision();
    if (model.events.includes('breaker-end')) {
      const breaker = model.breaker;
      const label =
        breaker.phase === 'won'
          ? `TUNNEL BREAKER CLEAR • +${breaker.score}${breaker.perfect ? ' • PERFECT' : ''} • ${model.breakerReward === 'repair' ? 'DAMAGE CLEARED' : 'FIRE BOOST'}`
          : `BONUS ENDED • ${breaker.reason === 'hits' ? '3 SHOTS HIT' : breaker.reason === 'exit' ? 'TUNNEL EXIT' : 'TIME UP'}`;
      notifications.push({
        key: `breaker-end:${model.level}`,
        kind: breaker.phase === 'won' ? 'breaker' : 'breaker-end',
        icon: 'M8 3h8l2 7v10H6V10l2-7ZM8 8h8M8 16h8',
        image:
          breaker.phase === 'won'
            ? iconUrl('breaker', model.environment)
            : breakerFailureIcon(),
        label,
      });
    }
    if (
      model.events.includes('space-collision') ||
      model.events.includes('space-hit')
    )
      audio.collision();
    if (model.events.includes('space-collision'))
      notifications.push({
        key: 'space-failed',
        kind: 'space-failed',
        icon: '',
        image: spaceShipIcon(false, true),
        label: 'SPACE BATTLE INCOMPLETE • BACK TO THE ROAD',
      });
    if (model.events.includes('space-enemy-shoot')) audio.enemyFire('bullet');
    if (model.events.includes('space-miss'))
      notifications.push({
        key: 'space-miss',
        kind: 'space-miss',
        icon: '',
        image: spaceShipIcon(true),
        label: 'SPACE LAUNCH MISSED • BACK TO THE ROAD',
      });
    if (model.events.includes('space-bonus')) {
      audio.pickup();
      notifications.push({
        key: `space-bonus:${model.space.sequence}:${model.space.bonus}`,
        kind: 'space-bonus',
        icon: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z',
        label: `SPACE BONUS • +${model.space.bonus}`,
      });
    }
    if (model.events.includes('space-repair'))
      notifications.push({
        key: 'space-repair',
        kind: 'health',
        icon: '',
        image: iconUrl('health', 'sci-fi'),
        label: 'BONUS COMPLETE • DAMAGE RESET TO 0%',
      });
    audio.setSpace(model.space.active);
    audio.setUnderground(model.breaker.active || !!model.breakerTravel);
    if (model.events.includes('pickup') && model.lastPickup) {
      const pickup = model.lastPickup;
      if (pickup.kind !== 'fire') {
        const image = iconUrl(pickup.kind, model.environment, pickup.ammoKind);
        const icon =
          pickup.kind === 'shield'
            ? 'M12 3 20 6v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z'
            : pickup.kind === 'health'
              ? 'M14 6a5 5 0 0 0-6 6l-4 4a3 3 0 0 0 4 4l4-4a5 5 0 0 0 6-6l-3 3-3-3 2-4Z'
              : pickup.kind === 'bonus'
                ? 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z'
                : '';
        notifications.push({
          key: `pickup:${pickup.kind}:${model.realElapsed.toFixed(2)}`,
          kind: pickup.kind,
          icon,
          image,
          label:
            pickup.kind === 'breaker'
              ? 'BONUS • TUNNEL BREAKER'
              : pickup.kind === 'ammo'
                ? `AMMO • ${(pickup.ammoKind ?? 'bullet').toUpperCase()}`
                : pickup.kind === 'health'
                  ? `REPAIR • -${CONFIG.healthRepair} DAMAGE`
                  : pickup.kind === 'turbo' && model.breakerTravel === 'entry'
                    ? 'TURBO • TUNNEL BREAKER'
                    : pickup.kind.toUpperCase(),
        });
      }
    }
    if (model.events.includes('collision')) audio.collision();
    if (
      !playedEndJingle &&
      (model.events.includes('complete') || model.events.includes('over'))
    ) {
      playedEndJingle = true;
      audio.jingle(
        model.status === 'complete' && model.level === LEVELS.length,
        model.status === 'over' ? 0.6 : 0,
      );
    }
    model.events = [];
    audio.update(
      model.speed * model.effectiveSpeedMultiplier,
      model.status === 'playing',
    );
    if (hudEnvironment !== model.environment) {
      hudEnvironment = model.environment;
      if (speedIcon) speedIcon.src = iconUrl('speed', hudEnvironment) ?? '';
      if (fireIcon) fireIcon.src = iconUrl('fire', hudEnvironment) ?? '';
      if (turboIcon) turboIcon.src = iconUrl('turbo', hudEnvironment) ?? '';
      notifications.refresh('fire', iconUrl('fire', hudEnvironment));
      notifications.refresh('speed', iconUrl('speed', hudEnvironment));
      notifications.refresh('turbo', iconUrl('turbo', hudEnvironment));
      notifications.refresh('shield', iconUrl('shield', hudEnvironment));
      notifications.refresh('health', iconUrl('health', hudEnvironment));
      if (model.lastPickup?.kind === 'ammo')
        notifications.refresh(
          'ammo',
          iconUrl('ammo', hudEnvironment, model.lastPickup.ammoKind),
        );
    }
    setText(damage, `${model.damage}%`);
    if (damageMeter) {
      damageMeter.style.setProperty('--meter', `${model.damage}%`);
      damageMeter.setAttribute('aria-valuenow', String(model.damage));
    }
    const damageColor = damageDialColor(model.damage);
    setText(cockpitDamage, `${model.damage}%`);
    cockpitDamageArc?.setAttribute('stroke', damageColor);
    cockpitDamageArc?.setAttribute('stroke-dasharray', '100 100');
    viewport?.style.setProperty(
      '--damage-angle',
      `${dialAngle(model.damage)}deg`,
    );
    setText(score, formatScore(model.displayedScore));
    setText(speed, `×${model.speedMultiplier}`);
    const gauge = speedometer(model.effectiveSpeedMultiplier);
    setText(cockpitSpeed, `×${Number(gauge.speed.toFixed(1))}`);
    viewport?.style.setProperty('--speed-angle', `${gauge.angle}deg`);
    if (model.speedMultiplier > previousSpeed)
      speedPickupAt = model.realElapsed;
    if (model.speedMultiplier < previousSpeed) speedPickupAt = -Infinity;
    previousSpeed = model.speedMultiplier;
    const speedBoost = Math.max(
      0,
      1 - (model.realElapsed - speedPickupAt) / CONFIG.fireBoostDuration,
    );
    if (speedMeter) {
      speedMeter.style.setProperty(
        '--meter',
        `${speedProgress(model.speedMultiplier, speedBoost)}%`,
      );
      speedMeter.style.setProperty('--boost-opacity', String(speedBoost));
      speedMeter.setAttribute('aria-valuenow', String(model.speedMultiplier));
    }
    setText(fire, `×${model.fireMultiplier}`);
    const firePct = fireProgress(
      model.fireMultiplier,
      model.fireBoosts,
      model.firePowerLocked,
    );
    setText(cockpitFire, `×${model.fireMultiplier}`);
    cockpitFireArc?.setAttribute('stroke', fireDialColor(firePct));
    cockpitFireArc?.setAttribute('stroke-dasharray', '100 100');
    viewport?.style.setProperty('--fire-angle', `${dialAngle(firePct)}deg`);
    if (fireMeter) {
      fireMeter.style.setProperty(
        '--meter',
        `${fireProgress(model.fireMultiplier, model.fireBoosts, model.firePowerLocked)}%`,
      );
      fireMeter.setAttribute('aria-valuenow', String(model.fireMultiplier));
    }
    if (touchFire)
      renderTouchFire(touchFire, model.fireMultiplier, model.firePowerLocked);
    if (turboMeter) {
      turboMeter.hidden = !model.turboActive;
      turboMeter.style.setProperty(
        '--meter',
        `${turboProgress(model.turboRemaining)}%`,
      );
      turboMeter.setAttribute('aria-valuenow', model.turboRemaining.toFixed(2));
    }
    setText(
      turboMultiplier,
      `×${Number(model.effectiveSpeedMultiplier.toFixed(1))}`,
    );
    const changed = model.fireMultiplier !== previousFire;
    const collected = model.fireCollected !== previousCollected;
    const locked = model.firePowerLocked && !previousLocked;
    if (changed || collected || locked) {
      const delta = model.fireMultiplier - previousFire;
      const label =
        delta > 0
          ? `FIRE +${delta}×`
          : delta < 0
            ? `FIRE −${Math.abs(delta)}×`
            : `FIRE ×${model.fireMultiplier}`;
      notifications.push({
        key: `fire:${model.fireCollected}:${model.fireMultiplier}`,
        kind: 'fire',
        icon: 'M13 2 4 14h7l-1 8 10-12h-7l1-8Z',
        image: iconUrl('fire', model.environment),
        label: locked ? `${label} • LOCKED` : label,
      });
    }
    previousFire = model.fireMultiplier;
    previousLocked = model.firePowerLocked;
    previousCollected = model.fireCollected;
    if (shield) shield.hidden = model.shield <= 0;
    if (game)
      game.dataset.shieldWarning = String(
        model.shield > 0 && model.shield <= CONFIG.shieldWarning,
      );
    setText(shieldTime, `${Math.ceil(model.shield)}s`);
    if (hazard) {
      const warning = getHazard(model);
      notifications.setHazard(
        warning &&
          warning.kind !== 'rear' &&
          (model.status === 'playing' || model.fallTimer > 0)
          ? {
              key: warning.id ?? `${warning.kind}:${warning.title}`,
              kind: warning.kind,
              icon: warning.icon,
              label: `${warning.title} • ${warning.detail}`,
            }
          : undefined,
      );
      if (game) {
        game.dataset.space = String(model.space.active);
        game.dataset.breaker = String(
          model.breaker.active ||
            model.breakerPickupAvailable ||
            !!model.breakerTravel,
        );
        game.dataset.breakerActive = String(model.breaker.active);
        const miniGame = miniGameStatus(model);
        game.dataset.breakerStatus = miniGame.breaker;
        game.dataset.spaceStatus = miniGame.space;
      }
    }
    if (model.showGameOver || model.status === 'complete') {
      if (model.status === 'complete' && !demoActive)
        unlockCompleted(model.level);
      overlay!.hidden = false;
      title!.hidden = false;
      summary!.hidden = false;
      title!.textContent =
        model.status === 'over'
          ? 'GAME OVER'
          : model.level === LEVELS.length
            ? 'CAMPAIGN COMPLETE'
            : 'LEVEL COMPLETE';
      setText(
        summary,
        `${model.crashReason === 'jump' ? 'JUMP FAILED • ' : ''}LEVEL SCORE: ${formatScore(model.displayedLevelScore)} • TOTAL: ${formatScore(model.displayedScore)}`,
      );
      if (progress)
        progress.textContent = `LEVEL ${model.level}/${LEVELS.length} • ${model.levelConfig.name} • ${LEVEL_THEMES[model.level - 1]?.name ?? ''}`;
      play!.textContent =
        model.status === 'over'
          ? 'RETRY LEVEL'
          : model.level < LEVELS.length
            ? 'NEXT LEVEL'
            : 'RESTART CAMPAIGN';
      if (
        !offered &&
        !demoActive &&
        (model.showGameOver || model.level === LEVELS.length) &&
        leaderboard.consent !== 'denied' &&
        qualifies(leaderboard.entries, model.score)
      ) {
        offered = true;
        if (model.status === 'complete' && model.level === LEVELS.length)
          window.setTimeout(() => {
            if (model.status === 'complete' && model.level === LEVELS.length)
              openLeaderboard();
          }, 4500);
        else openLeaderboard();
      }
    } else if (model.status === 'ready') {
      title!.hidden = true;
      summary!.hidden = true;
      if (progress)
        progress.textContent = `LEVEL 1/${LEVELS.length} • ${LEVELS[0]!.name} • ${LEVEL_THEMES[0].name}`;
      summary!.textContent = `3 minutes at normal speed. ${LEVELS.length} levels.`;
    }
    if (timeBonusPanel) {
      timeBonusPanel.hidden = model.status !== 'complete';
      if (model.status === 'complete') {
        const bonus = model.timeBonusDisplay;
        const kind =
          model.timeBonusSeconds > 0
            ? 'bonus'
            : model.timeBonusSeconds < 0
              ? 'penalty'
              : 'par';
        timeBonusPanel.dataset.kind = kind;
        setText(
          timeBonusTitle,
          kind === 'bonus'
            ? 'TIME BONUS'
            : kind === 'penalty'
              ? 'TIME PENALTY'
              : 'ON TARGET',
        );
        setText(
          timeBonusSeconds,
          `${bonus.remaining > 0 ? '+' : bonus.remaining < 0 ? '-' : ''}${Math.abs(bonus.remaining)}s`,
        );
        setText(
          timeBonusPoints,
          `${bonus.points > 0 ? '+' : ''}${bonus.points}`,
        );
        setText(
          timeBonusDetail,
          `TARGET ${formatRaceClock(CONFIG.duration)} • FINISH ${formatRaceClock(Math.round(model.realElapsed))}`,
        );
        timeBonusPanel.setAttribute(
          'aria-label',
          `${kind === 'bonus' ? 'Time bonus' : kind === 'penalty' ? 'Time penalty' : 'On target'}: ${Math.abs(model.timeBonusSeconds)} seconds, ${model.timeBonusPoints} points`,
        );
      }
    }
    setText(
      status,
      demoActive
        ? `DEMO • AUTOPILOT • PRESS ANY KEY / CLICK TO EXIT • ${formatRaceClock(CONFIG.duration - model.realElapsed)}`
        : model.status === 'ready'
          ? controlMode === 'touch'
            ? 'PRESS RACE • 3 MINUTES • ON-SCREEN CONTROLS'
            : controlMode === 'remote'
              ? 'PLAY/PAUSE TO RACE • D-PAD TO STEER • BACK TO PAUSE'
              : controlMode === 'gamepad'
                ? 'A / CROSS TO RACE • D-PAD TO SELECT • START TO PAUSE'
                : 'PRESS RACE • 3 MINUTES • ARROWS / QAOP • SPACE TO FIRE'
          : model.breaker.active
            ? `TUNNEL BREAKER • STEER TO COLLECT • ${Math.ceil(model.breaker.remaining)}s`
            : model.status === 'playing'
              ? `${controlMode === 'touch' ? (touch.tilt ? 'TILT STEER • ↑ GAS • ↓ BRAKE • HOLD FIRE' : 'JOYSTICK STEER • ↑ GAS • ↓ BRAKE • HOLD FIRE') : controlMode === 'remote' ? 'D-PAD STEER • PLAY/PAUSE FIRE • BACK PAUSE' : controlMode === 'gamepad' ? (gamepad.kind === 'meta-quest' ? 'STICK STEER • LEFT TRIGGER GAS • RIGHT TRIGGER BRAKE • A / X FIRE' : 'LEFT STICK STEER • LB / L1 GAS • RB / R1 BRAKE • A / CROSS FIRE') : keyboard.layout === 'arrows' ? '← → STEER • ↑ GAS • ↓ BRAKE • SPACE FIRE' : 'O / P STEER • Q GAS • A BRAKE • SPACE FIRE'} • ${formatRaceClock(CONFIG.duration - model.realElapsed)}`
              : model.status === 'complete' && model.level < LEVELS.length
                ? 'PRESS NEXT LEVEL TO CONTINUE'
                : 'PRESS RESTART TO RACE AGAIN',
    );
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => {
    previous = performance.now();
  });
  window.addEventListener(
    'pagehide',
    () => {
      cancelAnimationFrame(frame);
      keyboard.dispose();
      remote.dispose();
      gameView.dispose();
      audio.dispose();
      homeMusic.stop();
    },
    { once: true },
  );
}
