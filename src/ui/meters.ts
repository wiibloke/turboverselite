import { CONFIG } from '../config/game.ts';

export function speedProgress(multiplier: number): number {
  return (
    ((Math.min(CONFIG.maxSpeedMultiplier, Math.max(1, multiplier)) - 1) /
      (CONFIG.maxSpeedMultiplier - 1)) *
    100
  );
}

export function fireProgress(multiplier: number): number {
  return (Math.log2(Math.min(8, Math.max(1, multiplier))) * 100) / 3;
}
