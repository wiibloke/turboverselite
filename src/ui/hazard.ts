import type { GameModel } from '../game/model.ts';
import { CONFIG } from '../config/game.ts';

export interface Hazard {
  kind:
    | 'jump'
    | 'danger'
    | 'snow'
    | 'gravel'
    | 'water'
    | 'sand'
    | 'rear'
    | 'junction'
    | 'split'
    | 'bonus';
  title: string;
  detail: string;
  icon: string;
}

export const WARNING_ICON = 'M12 3 2 22h20L12 3Z M12 9v6 M12 18v1';

const icons = {
  jump: 'M3 23h8l5-11 5 11h6 M16 12V3m-4 4 4-4 4 4',
  danger: WARNING_ICON,
  snow: 'M12 2v20 M3.3 7l17.4 10 M3.3 17 20.7 7 M8 4l4 4 4-4 M8 20l4-4 4 4 M3 11l5-1-1-5 M21 13l-5 1 1 5',
  gravel: 'M3 21h18 M5 17l3-6 4 6 M13 17l3-9 4 9 M3 9l2-3 2 3',
  water: 'M2 8c3-4 5 4 8 0s5 4 8 0 4 0 4 0 M2 15c3-4 5 4 8 0s5 4 8 0 4 0 4 0',
  sand: 'M2 20c4-8 7-8 11 0s7 8 11 0 M4 13c3-6 6-6 9 0s6 6 9 0',
  rear: WARNING_ICON,
  junction: 'M12 22V10 M12 10 5 3 M12 10l7-7 M5 3h5 M5 3v5 M19 3h-5 M19 3v5',
  split: 'M12 22V12 M12 12 4 4 M12 12l8-8 M4 4h5 M4 4v5 M20 4h-5 M20 4v5',
  bonus: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z',
};

export function getHazard(model: GameModel): Hazard | undefined {
  if (model.fallTimer > 0)
    return {
      kind: 'danger',
      title: 'JUMP FAILED',
      detail: 'FALLING INTO THE GAP',
      icon: icons.danger,
    };
  if (model.respawnTimer > 0)
    return {
      kind: 'danger',
      title: 'CRASH',
      detail: 'RECOVERING • POWER HALVED',
      icon: icons.danger,
    };
  if (model.jump)
    return {
      kind: 'jump',
      title: 'AIRBORNE',
      detail: 'HOLD ACCELERATE',
      icon: icons.jump,
    };
  if (model.landingSurface === 'water')
    return {
      kind: 'water',
      title: 'WATER',
      detail: 'SLOW • LOW GRIP',
      icon: icons.water,
    };
  if (model.landingSurface === 'sand')
    return {
      kind: 'sand',
      title: 'SAND',
      detail: 'DRAG • CORRECT STEERING',
      icon: icons.sand,
    };
  if (model.landingSurface === 'gravel')
    return {
      kind: 'gravel',
      title: 'GRAVEL',
      detail: 'LOW GRIP • CORRECT',
      icon: icons.gravel,
    };
  const jump = model.upcomingJump;
  if (jump)
    return {
      kind: 'jump',
      title: 'JUMP AHEAD',
      detail: `${jump.required}×+ SPEED • HOLD GAS • ${Math.ceil((jump.at - (model.distance - CONFIG.playerZ)) / model.raceSpeed)}s`,
      icon: icons.jump,
    };
  if (model.snowActive)
    return {
      kind: 'snow',
      title: 'SNOW',
      detail: 'LOW GRIP • WATCH THE EDGE',
      icon: icons.snow,
    };
  if (model.gravelActive)
    return {
      kind: 'gravel',
      title: 'GRAVEL',
      detail: 'CORRECT YOUR STEERING',
      icon: icons.gravel,
    };
  if (model.offRoad)
    return {
      kind: 'danger',
      title: 'OFF ROAD',
      detail: 'STEER BACK NOW',
      icon: icons.danger,
    };
  if (model.rearWarning > 0)
    return {
      kind: 'rear',
      title: 'REAR FIRE',
      detail: 'DODGE THE SHOTS',
      icon: icons.rear,
    };
  const split = model.upcomingSplit;
  if (split)
    return {
      kind: 'split',
      title: 'ROAD SPLIT AHEAD',
      detail: `CHOOSE LEFT OR RIGHT • ${split.lanes} LANES`,
      icon: icons.split,
    };
  const junction = model.upcomingJunction;
  if (junction) {
    const branchChanges = junction.branch !== model.environment;
    const mainChanges = junction.main !== model.environment;
    if (!branchChanges && !mainChanges) return undefined;
    const direction = branchChanges
      ? junction.side < 0
        ? 'LEFT'
        : 'RIGHT'
      : 'STRAIGHT';
    const target = branchChanges ? junction.branch : junction.main;
    return {
      kind: 'junction',
      title: `${target.toUpperCase()} AHEAD`,
      detail: `${direction} LANE`,
      icon: icons.junction,
    };
  }
  if (model.bonusTimer > 0)
    return {
      kind: 'bonus',
      title: 'BONUS',
      detail: '+150 POINTS',
      icon: icons.bonus,
    };
  return undefined;
}
