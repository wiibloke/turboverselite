import { roadCenter, splitProfile } from '../config/game.ts';

export function cameraTracking(
  world: number,
  bend: number,
  level: number,
  branch: number,
): { x: number; lookX: number; obscured: boolean } {
  const track = splitProfile(world, level, branch);
  const opposite = splitProfile(world, level, -branch);
  const lookX = roadCenter(world, bend, level) + track.offset;
  const obscured =
    track.active &&
    track.blend > 0.5 &&
    track.height < opposite.height - 0.1 &&
    Math.abs(track.offset) < track.lanes * 2;
  return { x: lookX + (obscured ? branch * 4 : 0), lookX, obscured };
}
