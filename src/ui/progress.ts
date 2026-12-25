import { LEVELS } from '../config/game.ts';

export const PROGRESS_COOKIE = 'turboVerseLiteProgress';

export function readUnlocked(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= LEVELS.length
    ? parsed
    : 1;
}

export function unlockLevel(current: number, completed: number): number {
  return Math.max(current, Math.min(LEVELS.length, completed + 1));
}
