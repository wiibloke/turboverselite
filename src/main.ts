import { GameModel } from './game/model.ts';
import { Keyboard, isEscapeKey, keyboardKeys } from './input/keyboard.ts';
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
  remoteRangeStep,
  type RemoteMenuAction,
  type RemoteOrientation,
} from './input/remote.ts';
import {
  CONTROL_COOKIE,
  CONTROL_MODE_COOKIE,
  TouchControls,
  readHandedness,
  readControlMode,
  type Handedness,
  type ControlMode,
} from './input/touch.ts';
import { GameView } from './core/view.ts';
import { ArcadeAudio } from './audio/arcade.ts';
import {
  AUDIO_COOKIE,
  DEFAULT_AUDIO_VOLUMES,
  readAudioVolumes,
  serializeAudioVolumes,
  volumeLevel,
} from './audio/settings.ts';
import { CONFIG, LEVELS, LEVEL_THEMES } from './config/game.ts';
import { getHazard } from './ui/hazard.ts';
import {
  Leaderboard,
  browserCookieStore,
  qualifies,
} from './ui/leaderboard.ts';
import { Notifications } from './ui/notifications.ts';
import { fireProgress, speedProgress, turboProgress } from './ui/meters.ts';
import { iconUrl } from './ui/icons.ts';
import { trackNote, trackScene } from './ui/tracks.ts';
import { PROGRESS_COOKIE, readUnlocked, unlockLevel } from './ui/progress.ts';
import { renderRaceFlag } from './ui/flag.ts';
import { remoteDiagram } from './ui/remotes.ts';
import './style.css';

const viewport = document.querySelector<HTMLDivElement>('#viewport');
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
const qualitySelect =
  document.querySelector<HTMLSelectElement>('#quality-select');
const musicVolume = document.querySelector<HTMLInputElement>('#music-volume');
const effectsVolume =
  document.querySelector<HTMLInputElement>('#effects-volume');
const musicValue = document.querySelector('#music-value');
const effectsValue = document.querySelector('#effects-value');
const modeKeyboard =
  document.querySelector<HTMLButtonElement>('#mode-keyboard');
const modeTouch = document.querySelector<HTMLButtonElement>('#mode-touch');
const modeRemote = document.querySelector<HTMLButtonElement>('#mode-remote');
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
const levelOptions = document.querySelector<HTMLElement>('#level-options');
const levelClose = document.querySelector<HTMLButtonElement>('#level-close');
const levelMessage = document.querySelector('#level-message');
const pausePanel = document.querySelector<HTMLElement>('#pause-panel');
const pauseResume = document.querySelector<HTMLButtonElement>('#pause-resume');
const pauseExit = document.querySelector<HTMLButtonElement>('#pause-exit');
const overlay = document.querySelector<HTMLElement>('#overlay');
const title = document.querySelector<HTMLElement>('#overlay-title');
const summary = document.querySelector<HTMLElement>('#overlay-summary');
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
const pickupBadge = document.querySelector<HTMLElement>('#pickup-badge');
const pickupIcon = document.querySelector<HTMLImageElement>('#pickup-icon');
const pickupLabel = document.querySelector('#pickup-label');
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
  !levelOptions ||
  !levelClose ||
  !levelMessage ||
  !pausePanel ||
  !pauseResume ||
  !pauseExit ||
  !overlay ||
  !title ||
  !summary
) {
  throw new Error('The application markup is missing.');
}

let view: GameView | undefined;
try {
  view = new GameView(viewport);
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
  const model = new GameModel();
  const keyboard = new Keyboard();
  const touch = new TouchControls(touchPad, touchFire);
  const remote = new RemoteControls(remoteMenu);
  const controlCookies = browserCookieStore(CONTROL_COOKIE);
  const modeCookies = browserCookieStore(CONTROL_MODE_COOKIE);
  const orientationCookies = browserCookieStore(REMOTE_ORIENTATION_COOKIE);
  const device = detectDevice({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    coarse: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    width: window.innerWidth,
  });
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
  const progressCookies = browserCookieStore(PROGRESS_COOKIE);
  let unlockedLevel = 1;
  let allowAllLevels = false;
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
      if (note)
        note.textContent = `${trackNote(level)}${locked ? ' • LOCKED' : ''}`;
    }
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
  function renderControls(): void {
    if (touchPanel) touchPanel.dataset.hand = handedness;
    if (touchPanel) touchPanel.dataset.mode = controlMode;
    modeKeyboard?.setAttribute(
      'aria-pressed',
      String(controlMode === 'keyboard'),
    );
    modeTouch?.setAttribute('aria-pressed', String(controlMode === 'touch'));
    modeRemote?.setAttribute('aria-pressed', String(controlMode === 'remote'));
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
      controlMode === 'remote'
        ? [
            glyph(remoteMap.accelerate),
            glyph(remoteMap.brake),
            glyph(remoteMap.left),
            glyph(remoteMap.right),
          ]
        : controlMode === 'touch' || keyboard.layout === 'arrows'
          ? ['↑', '↓', '←', '→']
          : [qaop[2] ?? '', qaop[3] ?? '', qaop[0] ?? '', qaop[1] ?? ''];
    if (keyUp) keyUp.textContent = keys[0] ?? '';
    if (keyDown) keyDown.textContent = keys[1] ?? '';
    if (keyLeft) keyLeft.textContent = keys[2] ?? '';
    if (keyRight) keyRight.textContent = keys[3] ?? '';
    if (keyFire)
      keyFire.textContent =
        controlMode === 'touch'
          ? 'FIRE'
          : controlMode === 'remote'
            ? 'PLAY/PAUSE'
            : 'SPACE';
    if (status && model.status === 'ready')
      status.textContent =
        controlMode === 'touch'
          ? 'PRESS RACE • 3 MINUTES • ON-SCREEN CONTROLS'
          : controlMode === 'remote'
            ? 'PLAY/PAUSE TO RACE • D-PAD TO STEER • BACK TO PAUSE'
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
  }
  function setMode(value: ControlMode): void {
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
    if (effectsVolume) effectsVolume.value = String(audioVolumes.effects);
    if (musicValue) musicValue.textContent = `${audioVolumes.music}%`;
    if (effectsValue) effectsValue.textContent = `${audioVolumes.effects}%`;
    audio.setVolumes(audioVolumes);
  }
  function changeAudio(channel: 'music' | 'effects', value: string): void {
    audioVolumes = { ...audioVolumes, [channel]: volumeLevel(Number(value)) };
    audioChanged = true;
    audio.unlock();
    renderAudio();
  }
  function saveAudio(channel?: 'music' | 'effects'): void {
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
    if (channel) audio.preview(channel);
  }
  musicVolume?.addEventListener('input', () =>
    changeAudio('music', musicVolume.value),
  );
  effectsVolume?.addEventListener('input', () =>
    changeAudio('effects', effectsVolume.value),
  );
  musicVolume?.addEventListener('change', () => saveAudio('music'));
  effectsVolume?.addEventListener('change', () => saveAudio('effects'));
  renderAudio();
  const qualityCookies = browserCookieStore(QUALITY_COOKIE);
  const lowPower = isLowPower({
    fireTv: device === 'fire-tv',
    cores: navigator.hardwareConcurrency,
    memory: (navigator as { deviceMemory?: number }).deviceMemory,
  });
  let quality: QualitySetting = 'auto';
  try {
    quality = readQuality(qualityCookies.read());
  } catch {
    // Defaults to automatic detection for this session.
  }
  if (qualitySelect) qualitySelect.value = quality;
  gameView.setQuality(quality, lowPower);
  qualitySelect?.addEventListener('change', () => {
    quality = readQuality(qualitySelect.value);
    gameView.setQuality(quality, lowPower);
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
  let previousHazard = '';
  let offered = false;
  let submittedScore: number | undefined;
  let previousMenu = false;
  let hudEnvironment: 'real' | 'sci-fi' | undefined;
  let playedEndJingle = false;

  function positionMenu(): void {
    if (
      !overlay ||
      !logo ||
      !play ||
      !progress ||
      overlay.hidden ||
      logo.hidden
    )
      return;
    const logoBottom = logo.getBoundingClientRect().bottom;
    let infoTop = progress.getBoundingClientRect().top;
    if (title && !title.hidden)
      infoTop = Math.min(infoTop, title.getBoundingClientRect().top);
    if (summary && !summary.hidden)
      infoTop = Math.min(infoTop, summary.getBoundingClientRect().top);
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
      date.textContent = `LEVEL ${entry.level ?? '—'}/${LEVELS.length} • ${timestamp}`;
      if (entry.achievedAt !== undefined)
        date.title = new Date(entry.achievedAt).toISOString();
      row.append(date);
      leaderboardList.append(row);
    }
    leaderboardConsent.hidden = leaderboard.consent === 'allowed';
    leaderboardClear.hidden = leaderboard.consent !== 'allowed';
    if (leaderboardClearWarning) leaderboardClearWarning.hidden = true;
    const eligible =
      (model.showGameOver ||
        (model.status === 'complete' && model.level === LEVELS.length)) &&
      qualifies(leaderboard.entries, model.score) &&
      submittedScore !== model.score;
    leaderboardForm.hidden = leaderboard.consent !== 'allowed' || !eligible;
    if (leaderboardScore)
      leaderboardScore.textContent = `SCORE ${String(model.score).padStart(6, '0')} • LEVEL ${model.level}/${LEVELS.length}`;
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
    remote.active = model.status === 'playing';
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
      )
    ) {
      submittedScore = model.score;
      leaderboardInitials.value = '';
    }
    renderLeaderboard();
  });

  function startRace(level?: number): void {
    if (level !== undefined) model.startLevel(level);
    else if (model.status === 'complete' && model.level < LEVELS.length)
      model.nextLevel();
    else if (model.status === 'over') model.retryLevel();
    else model.start();
    offered = false;
    playedEndJingle = false;
    notifications.clear();
    keyboard.clear();
    touch.clear();
    remote.clear();
    remote.active = model.status === 'playing';
    audio.unlock();
    play?.blur();
    if (home) home.hidden = true;
    if (overlay) overlay.hidden = true;
    if (logo) logo.hidden = true;
    if (game) game.dataset.menu = 'false';
    previousSpeed = model.speedMultiplier;
    speedPickupAt = -Infinity;
    previousFire = model.fireMultiplier;
    previousLocked = model.firePowerLocked;
    previousCollected = model.fireCollected;
    if (model.level === 1) submittedScore = undefined;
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
    model.exit();
    if (pausePanel) pausePanel.hidden = true;
    if (levelPanel) levelPanel.hidden = true;
    if (leaderboardPanel) leaderboardPanel.hidden = true;
    if (controlsPanel && !controlsPanel.hidden) closeControls();
    if (home) home.hidden = true;
    notifications.clear();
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
  }
  pauseResume.addEventListener('click', resumeRace);
  pauseExit.addEventListener('click', exitRace);
  home.addEventListener('click', exitRace);
  mobileExit?.addEventListener('click', handleBack);
  function handleBack(): void {
    if (pausePanel && !pausePanel.hidden) {
      resumeRace();
      return;
    }
    if (leaderboardPanel && !leaderboardPanel.hidden) {
      leaderboardPanel.hidden = true;
      return;
    }
    if (controlsPanel && !controlsPanel.hidden) {
      closeControls();
      return;
    }
    if (levelPanel && !levelPanel.hidden) {
      levelPanel.hidden = true;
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
      pausePanel,
      leaderboardPanel,
      controlsPanel,
      levelPanel,
    ].find((item) => item && !item.hidden);
    const focusables = panel
      ? [
          ...panel.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), [tabindex="0"]',
          ),
        ]
      : [play, home, layout, leaderboardButton].filter(
          (item): item is HTMLButtonElement => !!item,
        );
    const visible = focusables.filter(
      (item) => item.getClientRects().length > 0 && !item.hidden,
    );
    if (!visible.length) return;
    const focused = document.activeElement;
    const index = visible.findIndex((item) => item === focused);
    if (action === 'select') {
      const target = index >= 0 ? visible[index] : visible[0];
      target?.focus();
      target?.click();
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
    const next =
      action === 'left' || action === 'up'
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
      renderLevels();
      levelPanel.hidden = false;
      remote.active = false;
      return;
    }
    startRace();
  });
  play.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.shiftKey) {
      event.preventDefault();
      allowAllLevels = true;
      renderLevels();
      levelPanel.hidden = false;
    }
  });
  for (const level of LEVELS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.level = String(level.id);
    button.innerHTML = `${trackScene(level.id)}<strong>${level.id} • ${level.name}</strong><small>${trackNote(level.id)}</small>`;
    button.addEventListener('click', () => {
      levelPanel.hidden = true;
      startRace(level.id);
    });
    levelOptions.append(button);
  }
  renderLevels();
  levelClose.addEventListener('click', () => {
    levelPanel.hidden = true;
    remote.active = model.status === 'playing';
    play.focus();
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
          : modeKeyboard;
    selected.focus({ preventScroll: true });
  });
  function closeControls(): void {
    if (!controlsPanel || controlsPanel.hidden) return;
    if (audioChanged) saveAudio();
    controlsPanel.hidden = true;
    remote.active = model.status === 'playing';
    layout?.focus();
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
  handLeft.addEventListener('click', () => setHand('left'));
  handRight.addEventListener('click', () => setHand('right'));
  modeKeyboard.addEventListener('click', () => setMode('keyboard'));
  modeTouch.addEventListener('click', () => setMode('touch'));
  modeRemote.addEventListener('click', () => setMode('remote'));
  remoteLeft.addEventListener('click', () => setRemoteOrientation('left'));
  remoteRight.addEventListener('click', () => setRemoteOrientation('right'));
  remoteUpright.addEventListener('click', () =>
    setRemoteOrientation('upright'),
  );
  keyboardArrows.addEventListener('click', () => {
    keyboard.layout = 'arrows';
    keyboard.clear();
    renderControls();
  });
  keyboardQaop.addEventListener('click', () => {
    keyboard.layout = 'qaop';
    keyboard.clear();
    renderControls();
  });
  function tick(now: number): void {
    const wallDt = (now - previous) / 1000;
    const dt = Math.min(wallDt, 0.05);
    previous = now;
    if (mobileExit) mobileExit.hidden = model.status !== 'playing';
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
      gameView.update(model, 0);
      audio.update(model.speed * model.effectiveSpeedMultiplier, false);
      frame = requestAnimationFrame(tick);
      return;
    }
    model.step(
      dt,
      controlMode === 'touch'
        ? touch.controls
        : controlMode === 'remote'
          ? remote.controls
          : keyboard.controls,
    );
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
    if (logo) logo.hidden = !menuVisible;
    if (game) game.dataset.menu = String(menuVisible);
    if (menuVisible !== previousMenu) {
      previousMenu = menuVisible;
    }
    if (menuVisible) requestAnimationFrame(positionMenu);
    if (menuVisible && now - lastFlagFrame > 32) {
      renderRaceFlag(play!, reducedMotion?.matches ? 0 : now / 1000);
      lastFlagFrame = now;
    }
    if (touchPanel)
      touchPanel.hidden = model.status !== 'playing' || controlMode !== 'touch';
    if (gameView.environment !== model.environment)
      gameView.setEnvironment(
        model.environment,
        model.events.includes('world'),
        reducedMotion?.matches,
      );
    gameView.update(model, wallDt);
    if (model.events.includes('shoot')) audio.playerFire();
    if (model.events.includes('enemy-shoot'))
      audio.enemyFire(model.lastEnemyFire ?? 'bullet');
    if (model.events.includes('pickup')) audio.pickup();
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
    }
    if (damage) damage.textContent = `${model.damage}%`;
    if (damageMeter) {
      damageMeter.style.setProperty('--meter', `${model.damage}%`);
      damageMeter.setAttribute('aria-valuenow', String(model.damage));
    }
    if (score) score.textContent = String(model.score).padStart(6, '0');
    if (speed) speed.textContent = `×${model.speedMultiplier}`;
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
    if (fire) fire.textContent = `×${model.fireMultiplier}`;
    if (fireMeter) {
      fireMeter.style.setProperty(
        '--meter',
        `${fireProgress(model.fireMultiplier, model.fireBoosts, model.firePowerLocked)}%`,
      );
      fireMeter.setAttribute('aria-valuenow', String(model.fireMultiplier));
    }
    if (turboMeter) {
      turboMeter.hidden = !model.turboActive;
      turboMeter.style.setProperty(
        '--meter',
        `${turboProgress(model.turboRemaining)}%`,
      );
      turboMeter.setAttribute('aria-valuenow', model.turboRemaining.toFixed(2));
    }
    if (pickupBadge)
      pickupBadge.hidden =
        !model.lastPickup ||
        (!['speed', 'fire', 'turbo'].includes(model.lastPickup.kind) &&
          model.lastPickup.kind !== 'ammo') ||
        model.pickupNotice <= 0;
    if (model.lastPickup && pickupIcon && pickupLabel) {
      const kind = model.lastPickup.kind;
      const url = iconUrl(kind, model.environment, model.lastPickup.ammoKind);
      if (url) pickupIcon.src = url;
      pickupIcon.hidden = !url;
      pickupLabel.textContent =
        kind === 'ammo'
          ? model.lastPickup.ammoKind === 'mine'
            ? 'LANDMINE'
            : model.lastPickup.ammoKind === 'missile'
              ? 'MISSILE'
              : 'BULLET'
          : kind.toUpperCase();
    }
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
    if (shieldTime) shieldTime.textContent = `${Math.ceil(model.shield)}s`;
    if (hazard) {
      const warning = getHazard(model);
      if (warning && (model.status === 'playing' || model.fallTimer > 0)) {
        const key = `${warning.kind}:${warning.title}`;
        if (key !== previousHazard && warning.kind !== 'rear')
          notifications.push({
            key,
            kind: warning.kind,
            icon: warning.icon,
            label: `${warning.title} • ${warning.detail}`,
          });
        previousHazard = key;
      } else {
        previousHazard = '';
      }
    }
    if (model.showGameOver || model.status === 'complete') {
      if (model.status === 'complete') unlockCompleted(model.level);
      overlay!.hidden = false;
      title!.hidden = false;
      summary!.hidden = false;
      title!.textContent =
        model.status === 'over'
          ? 'GAME OVER'
          : model.level === LEVELS.length
            ? 'CAMPAIGN COMPLETE'
            : 'LEVEL COMPLETE';
      summary!.textContent = `${model.crashReason === 'jump' ? 'JUMP FAILED • ' : ''}LEVEL SCORE: ${String(model.levelScore).padStart(6, '0')} • TOTAL: ${String(model.score).padStart(6, '0')}`;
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
      summary!.textContent = '3 minutes at normal speed. Ten levels.';
    }
    status!.textContent =
      model.status === 'ready'
        ? controlMode === 'touch'
          ? 'PRESS RACE • 3 MINUTES • ON-SCREEN CONTROLS'
          : controlMode === 'remote'
            ? 'PLAY/PAUSE TO RACE • D-PAD TO STEER • BACK TO PAUSE'
            : 'PRESS RACE • 3 MINUTES • ARROWS / QAOP • SPACE TO FIRE'
        : model.status === 'playing'
          ? `${controlMode === 'touch' ? 'JOYSTICK STEER • ↑ GAS • ↓ BRAKE • HOLD FIRE' : controlMode === 'remote' ? 'D-PAD STEER • PLAY/PAUSE FIRE • BACK PAUSE' : keyboard.layout === 'arrows' ? '← → STEER • ↑ GAS • ↓ BRAKE • SPACE FIRE' : 'O / P STEER • Q GAS • A BRAKE • SPACE FIRE'} • ${Math.floor(Math.ceil(CONFIG.duration - model.elapsed) / 60)}:${String(Math.ceil(CONFIG.duration - model.elapsed) % 60).padStart(2, '0')}`
          : model.status === 'complete' && model.level < LEVELS.length
            ? 'PRESS NEXT LEVEL TO CONTINUE'
            : 'PRESS RESTART TO RACE AGAIN';
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  window.addEventListener(
    'pagehide',
    () => {
      cancelAnimationFrame(frame);
      keyboard.dispose();
      remote.dispose();
      gameView.dispose();
      audio.dispose();
    },
    { once: true },
  );
}
