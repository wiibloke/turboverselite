import { RACE_DISTANCE, roadCenter, splitProfile } from '../config/game.ts';
import { trackDirection } from '../config/tracks.ts';

export function cameraFraming(
  width: number,
  height: number,
): { zoom: number; y: number; z: number } {
  const aspect = width / Math.max(1, height);
  const zoom = Math.min(2.4, Math.max(1, 0.95 / Math.max(0.1, aspect)));
  return { zoom, y: 1 + 15 * zoom, z: 8 + 20 * zoom };
}

export function cameraTracking(
  world: number,
  bend: number,
  level: number,
  branch: number,
  cameraY = 16,
): { x: number; lookX: number; obscured: boolean } {
  const track = splitProfile(world, level, branch);
  const opposite = splitProfile(world, level, -branch);
  const lookX = roadCenter(world, bend, level) + track.offset;
  const overlap = Math.max(
    0,
    1 - Math.abs(track.offset) / Math.max(1, track.lanes * 2),
  );
  const heightGap = opposite.height - track.height;
  const obscured =
    track.active && track.blend > 0.5 && heightGap > 0.1 && overlap > 0;
  const shift = obscured
    ? Math.min(
        80,
        ((track.lanes * 2 + 2) * (cameraY - track.height)) /
          Math.max(0.5, heightGap),
      ) *
      overlap *
      Math.min(1, heightGap) *
      Math.min(1, (track.blend - 0.5) / 0.2)
    : 0;
  return { x: lookX + branch * shift, lookX, obscured };
}

export function sunPosition(
  world: number,
  level: number,
  cameraX: number,
  cameraY: number,
  cameraZ: number,
): { x: number; y: number; z: number; visible: boolean } {
  const [tx, ty] = trackDirection(world, level, RACE_DISTANCE);
  const sunX = 0.65;
  const sunY = -0.76;
  const lateral = sunX * -ty + sunY * tx;
  const forward = sunX * tx + sunY * ty;
  return {
    x: cameraX + lateral * 180,
    y: cameraY + 20,
    z: cameraZ - forward * 180,
    visible: forward > 0.05,
  };
}
