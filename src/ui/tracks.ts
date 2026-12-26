import {
  LEVEL_THEMES,
  RACE_DISTANCE,
  SPLIT_TRANSITION,
  junctionSchedule,
  levelJumpSchedule,
  levelRoadPatches,
  shoreProfile,
  splitProfile,
  splitSchedule,
  type RoadPatch,
} from '../config/game.ts';
import { trackDirection, trackPath, trackPosition } from '../config/tracks.ts';

export { trackPath } from '../config/tracks.ts';

const surfaceColors: Record<RoadPatch['kind'] | 'asphalt', string> = {
  asphalt: '#526273',
  gravel: '#b69a72',
  snow: '#dce8ef',
  water: '#43bce8',
  sand: '#e2b46e',
};

function courseSurfaces(level: number): (RoadPatch['kind'] | 'asphalt')[] {
  const kinds = new Set<RoadPatch['kind'] | 'asphalt'>(['asphalt']);
  for (const jump of levelJumpSchedule(level))
    if (jump.surface) kinds.add(jump.surface);
  for (const patch of levelRoadPatches(level)) kinds.add(patch.kind);
  return [...kinds];
}

export function trackSurface(level: number): string {
  return courseSurfaces(level).join(' • ');
}

export function trackNote(level: number): string {
  const split = splitSchedule(level)[0];
  const track = !split
    ? 'open loop'
    : `${split.lanes}-lane ${split.wrap ? 'wrap' : 'split'}`;
  const theme = LEVEL_THEMES[level - 1];
  const weather =
    theme?.lighting === 'night' ||
    theme?.lighting === 'golden' ||
    theme?.lighting === 'sunset' ||
    theme?.lighting === 'dusk'
      ? theme.lighting
      : (theme?.weather ?? 'clear');
  const scheduled = levelRoadPatches(level).filter((patch) => patch.id < 100);
  const kinds = scheduled.length
    ? [...new Set(scheduled.map((patch) => patch.kind))]
    : courseSurfaces(level).filter((kind) => kind !== 'asphalt');
  const surface = kinds.length ? `asphalt/${kinds.join('/')}` : 'asphalt';
  return `${track} • ${weather} • ${surface}`;
}

function point(level: number, world: number, offset = 0): [number, number] {
  const [x, y] = trackPosition(world, level, RACE_DISTANCE);
  const [tx, ty] = trackDirection(world, level, RACE_DISTANCE);
  return [x - ty * offset, y + tx * offset];
}

function path(points: readonly (readonly [number, number])[]): string {
  return points
    .map(
      ([x, y], index) =>
        `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`,
    )
    .join(' ');
}

function rangePath(
  level: number,
  start: number,
  end: number,
  offset: (world: number) => number = () => 0,
): string {
  const steps = Math.max(2, Math.ceil((end - start) / 10));
  return path(
    Array.from({ length: steps + 1 }, (_, index) => {
      const world = start + ((end - start) * index) / steps;
      return point(level, world, offset(world));
    }),
  );
}

function scenery(level: number): string {
  const theme = LEVEL_THEMES[level - 1] ?? LEVEL_THEMES[0];
  const color = (value: number) => `#${value.toString(16).padStart(6, '0')}`;
  const items: string[] = [];
  const shores: string[] = [];
  for (let index = 0; index < 18; index++) {
    const world = (index / 18) * RACE_DISTANCE + 35;
    const side = index % 2 === 0 ? -1 : 1;
    const [x, y] = point(level, world, side * (7 + (index % 3) * 1.2));
    const size = index % 3 === 0 ? 1.15 : 0.85;
    if (theme.terrain === 'snow' || theme.terrain === 'grass') {
      items.push(
        `<g class="course-scenery" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${size})"><path d="M0 3V-2" stroke="#59483c" stroke-width="1"/><path d="M0-6-3 0h6ZM0-3-4 3h8Z" fill="${color(theme.tree)}" stroke="#102b35" stroke-width=".35"/>${theme.terrain === 'snow' ? '<path d="M0-6-2-2h4ZM0-3-2 0h4Z" fill="#e6f3f7"/>' : ''}</g>`,
      );
    } else if (theme.terrain === 'sand') {
      items.push(
        `<g class="course-scenery" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${size})"><path d="M0 3Q1 0 0-3" stroke="#6b4934" stroke-width=".8" fill="none"/><path d="M0-3Q-3-6-5-3M0-3Q3-6 5-3M0-3Q-2-1-4-1M0-3Q2-1 4-1" stroke="${color(theme.tree)}" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>`,
      );
    } else {
      items.push(
        `<g class="course-scenery" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${size})"><path d="M-3 2-2-2 1-3 4 0 3 3Z" fill="${color(theme.hill)}" stroke="#33434a" stroke-width=".5"/><path d="M-2-2 1-3 2 0Z" fill="#b5a28a" opacity=".7"/></g>`,
      );
    }
  }
  if (theme.river) {
    let shore: [number, number][] = [];
    const flush = () => {
      if (shore.length < 2) return;
      const d = path(shore);
      shores.push(
        `<path class="course-shore" d="${d}" fill="none" stroke="${color(theme.sand)}" stroke-width="4.2" stroke-linecap="round" opacity=".85"/><path class="course-water" d="${d}" fill="none" stroke="${color(theme.water)}" stroke-width="2.8" stroke-linecap="round"/>`,
      );
      shore = [];
    };
    for (let world = 0; world <= RACE_DISTANCE; world += 24) {
      if (shoreProfile(world, level).water > 0.2)
        shore.push(point(level, world, -8));
      else flush();
    }
    flush();
  }
  return shores.join('') + items.join('');
}

function surfaces(level: number): string {
  const items: string[] = [];
  const draw = (
    kind: RoadPatch['kind'],
    start: number,
    end: number,
    name: string,
  ) => {
    const d = rangePath(level, start, end);
    items.push(
      `<path class="course-surface surface-${kind}" data-start="${Math.round(start)}" data-end="${Math.round(end)}" d="${d}" fill="none" stroke="#071326" stroke-width="5.3" stroke-linecap="round"/><path class="course-surface surface-${kind}" d="${d}" fill="none" stroke="${surfaceColors[kind]}" stroke-width="3.8" stroke-linecap="round"/><title>${name}: ${Math.round((start / RACE_DISTANCE) * 100)}–${Math.round((end / RACE_DISTANCE) * 100)}%</title>`,
    );
  };
  for (const jump of levelJumpSchedule(level)) {
    if (jump.surface)
      draw(jump.surface, jump.at, jump.at + jump.length, `${jump.surface} gap`);
    const [x, y] = point(level, jump.at);
    items.push(
      `<path class="jump-marker" d="M${x.toFixed(2)} ${(y - 2).toFixed(2)}l2 2-2 2-2-2Z" fill="#ffda69" stroke="#071326" stroke-width=".6"/>`,
    );
  }
  for (const patch of levelRoadPatches(level))
    draw(patch.kind, patch.at, patch.at + patch.length, patch.kind);
  return items.join('');
}

function splits(level: number): string {
  const items: string[] = [];
  for (const zone of splitSchedule(level)) {
    const start = zone.at - SPLIT_TRANSITION;
    const end = zone.at + zone.length + SPLIT_TRANSITION;
    for (const side of [-1, 1]) {
      const d = rangePath(
        level,
        start,
        end,
        (world) => splitProfile(world, level, side).offset * 0.42,
      );
      const lower =
        zone.wrap &&
        splitProfile(zone.at + zone.length / 2, level, side).height < 0;
      items.push(
        `<path class="course-split" data-start="${Math.round(zone.at)}" data-end="${Math.round(zone.at + zone.length)}" d="${d}" fill="none" stroke="#071326" stroke-width="5" stroke-linecap="round" opacity="${lower ? 0.65 : 1}"/><path class="course-split" d="${d}" fill="none" stroke="#718da5" stroke-width="3.3" stroke-linecap="round" opacity="${lower ? 0.65 : 1}"/><path d="${d}" fill="none" stroke="#a8f3ff" stroke-width=".65" stroke-dasharray="${lower ? '1 1.3' : '2 1.5'}" opacity=".9"/>`,
      );
    }
    const [x, y] = point(level, zone.at);
    items.push(
      `<circle class="split-marker" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="2" fill="#68eaff" stroke="#071326" stroke-width=".7"/>`,
    );
  }
  return items.join('');
}

function junctions(level: number): string {
  return junctionSchedule(level)
    .map((junction) => {
      const [x, y] = point(level, junction.at, junction.side * 3);
      return `<circle class="world-junction" data-world="${junction.branch}" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.5" fill="${junction.branch === 'sci-fi' ? '#8befff' : '#ffd477'}" stroke="#071326" stroke-width=".5"/>`;
    })
    .join('');
}

export function trackScene(level: number): string {
  const theme = LEVEL_THEMES[level - 1] ?? LEVEL_THEMES[0];
  const color = (value: number) => `#${value.toString(16).padStart(6, '0')}`;
  const weather =
    theme.lighting === 'night'
      ? '<g fill="#e6f4ff"><circle class="night-star" cx="12" cy="8" r=".8"/><circle class="night-star" cx="29" cy="15" r=".6"/><circle class="night-star" cx="52" cy="6" r=".8"/><circle class="night-star" cx="73" cy="18" r=".7"/><circle class="night-star" cx="88" cy="7" r=".6"/></g><circle cx="78" cy="10" r="5" fill="#dcecff"/><circle cx="80" cy="8" r="5" fill="#07142d"/>'
      : theme.lighting === 'sunset' ||
          theme.lighting === 'dusk' ||
          theme.lighting === 'golden'
        ? '<circle cx="78" cy="15" r="7" fill="#ffb66a"/><circle cx="78" cy="15" r="10" fill="#ffb66a" opacity=".2"/>'
        : theme.weather === 'snow'
          ? '<g fill="#fff"><circle cx="12" cy="10" r="1"/><circle cx="80" cy="18" r="1.2"/><circle cx="22" cy="28" r=".8"/><circle cx="70" cy="8" r=".8"/></g>'
          : theme.weather === 'rain'
            ? '<path d="M10 8l-3 7m18-9-3 7m57-3-3 7m10 6-3 7" stroke="#b8e8ff" stroke-width=".8"/>'
            : theme.weather === 'mist'
              ? '<path d="M0 20Q24 12 48 20T96 20M0 29Q24 21 48 29T96 29" fill="none" stroke="#d8eef4" stroke-opacity=".5" stroke-width="3"/>'
              : theme.weather === 'heat'
                ? '<circle cx="80" cy="12" r="7" fill="#ffd36b"/><circle cx="80" cy="12" r="10" fill="#ffd36b" opacity=".2"/>'
                : '<path d="M8 15q5-7 10 0q6-5 10 0M68 10q5-7 10 0q6-5 10 0" fill="none" stroke="#e8f7ff" stroke-width="2" opacity=".8"/>';
  const [startX, startY] = point(level, 0, -3);
  return `<svg viewBox="0 0 96 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="96" height="64" fill="${color(theme.sky)}"/><path d="M0 38 18 28 34 36 52 24 72 34 96 26V64H0Z" fill="${color(theme.hill)}" opacity=".25"/><path d="M0 44 20 38 40 46 60 38 80 44 96 40V64H0Z" fill="${color(theme.ground)}" opacity=".35"/>${weather}<g transform="translate(16 0)">${scenery(level)}<path d="${trackPath(level)}" fill="none" stroke="#071326" stroke-width="7" stroke-linejoin="round"/><path d="${trackPath(level)}" fill="none" stroke="${surfaceColors.asphalt}" stroke-width="4.5" stroke-linejoin="round"/>${splits(level)}${surfaces(level)}<path d="${trackPath(level)}" fill="none" stroke="#edf5ff" stroke-width=".65" stroke-dasharray="2 2" opacity=".75"/>${junctions(level)}<g class="start-marker" transform="translate(${startX.toFixed(2)} ${startY.toFixed(2)})"><rect x="-1.5" y="-1.5" width="3" height="3" fill="#fff" stroke="#071326" stroke-width=".4"/><path d="M0-1.5v3M-1.5 0h3" stroke="#071326" stroke-width=".7"/></g></g></svg>`;
}
