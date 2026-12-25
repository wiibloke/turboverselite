import { LEVEL_THEMES, splitSchedule } from '../config/game.ts';

type Point = readonly [number, number];

const layouts: readonly (readonly Point[])[] = [
  [
    [14, 18],
    [46, 18],
    [54, 26],
    [54, 38],
    [46, 46],
    [14, 46],
    [6, 38],
    [6, 26],
  ],
  [
    [12, 18],
    [34, 18],
    [38, 22],
    [44, 18],
    [54, 26],
    [52, 40],
    [42, 46],
    [16, 46],
    [6, 36],
    [6, 26],
  ],
  [
    [12, 16],
    [40, 16],
    [48, 22],
    [54, 22],
    [56, 34],
    [48, 44],
    [34, 46],
    [24, 40],
    [14, 44],
    [6, 34],
    [6, 24],
  ],
  [
    [10, 18],
    [28, 14],
    [44, 18],
    [54, 28],
    [52, 40],
    [42, 48],
    [28, 44],
    [20, 48],
    [8, 38],
    [6, 28],
  ],
  [
    [10, 16],
    [30, 16],
    [36, 22],
    [46, 16],
    [56, 26],
    [52, 38],
    [44, 44],
    [34, 38],
    [24, 46],
    [12, 42],
    [6, 30],
  ],
  [
    [12, 14],
    [30, 14],
    [36, 20],
    [46, 14],
    [56, 24],
    [54, 36],
    [44, 44],
    [34, 38],
    [26, 48],
    [14, 44],
    [6, 32],
    [6, 24],
  ],
  [
    [10, 16],
    [26, 12],
    [36, 18],
    [46, 12],
    [56, 24],
    [52, 34],
    [42, 40],
    [34, 34],
    [26, 42],
    [16, 48],
    [6, 38],
    [6, 26],
  ],
  [
    [10, 14],
    [28, 14],
    [34, 20],
    [44, 14],
    [56, 24],
    [54, 34],
    [46, 40],
    [38, 34],
    [30, 44],
    [20, 48],
    [10, 40],
    [6, 30],
    [6, 22],
  ],
  [
    [10, 14],
    [26, 12],
    [34, 18],
    [44, 12],
    [56, 22],
    [54, 32],
    [46, 38],
    [38, 32],
    [30, 40],
    [22, 46],
    [12, 42],
    [6, 32],
    [8, 22],
  ],
  [
    [10, 12],
    [26, 12],
    [34, 18],
    [44, 12],
    [56, 22],
    [54, 30],
    [46, 36],
    [38, 30],
    [30, 38],
    [22, 46],
    [12, 42],
    [6, 32],
    [8, 22],
    [18, 22],
  ],
];

function pointAt(from: Point, to: Point, amount: number): Point {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
  ];
}

export function trackPath(level: number): string {
  const points = layouts[level - 1] ?? layouts[0]!;
  const commands: string[] = [];
  for (let i = 0; i < points.length; i++) {
    const current = points[i]!;
    const previous = points[(i + points.length - 1) % points.length]!;
    const next = points[(i + 1) % points.length]!;
    const entry = pointAt(current, previous, 0.18);
    const exit = pointAt(current, next, 0.18);
    if (i === 0)
      commands.push(`M${entry[0].toFixed(1)} ${entry[1].toFixed(1)}`);
    else commands.push(`L${entry[0].toFixed(1)} ${entry[1].toFixed(1)}`);
    commands.push(
      `Q${current[0]} ${current[1]} ${exit[0].toFixed(1)} ${exit[1].toFixed(1)}`,
    );
  }
  return `${commands.join(' ')} Z`;
}

export function trackSurface(level: number): string {
  return level === 4
    ? 'gravel'
    : level === 6
      ? 'snow'
      : level === 8
        ? 'sand'
        : 'asphalt';
}

export function trackNote(level: number): string {
  const split = splitSchedule(level)[0];
  const track = !split
    ? 'open loop'
    : `${split.lanes}-lane ${split.wrap ? 'wrap' : 'split'}`;
  const weather = LEVEL_THEMES[level - 1]?.weather ?? 'clear';
  const surface = trackSurface(level);
  return `${track} • ${weather}${weather === surface ? '' : ` • ${surface}`}`;
}

export function trackScene(level: number): string {
  const theme = LEVEL_THEMES[level - 1] ?? LEVEL_THEMES[0];
  const color = (value: number) => `#${value.toString(16).padStart(6, '0')}`;
  const surface = trackSurface(level);
  const road =
    surface === 'gravel'
      ? '#b69a72'
      : surface === 'snow'
        ? '#dce8ef'
        : surface === 'sand'
          ? '#d8b477'
          : '#526273';
  const weather =
    theme.weather === 'snow'
      ? '<g fill="#fff"><circle cx="12" cy="10" r="1"/><circle cx="80" cy="18" r="1.2"/><circle cx="22" cy="28" r="0.8"/><circle cx="70" cy="8" r="0.8"/></g>'
      : theme.weather === 'rain'
        ? '<path d="M10 8l-3 7m18-9-3 7m57-3-3 7m10 6-3 7" stroke="#b8e8ff" stroke-width="0.8"/>'
        : theme.weather === 'mist'
          ? '<path d="M0 20Q24 12 48 20T96 20M0 29Q24 21 48 29T96 29" fill="none" stroke="#d8eef4" stroke-opacity=".5" stroke-width="3"/>'
          : theme.weather === 'heat'
            ? '<circle cx="80" cy="12" r="7" fill="#ffd36b"/><circle cx="80" cy="12" r="10" fill="#ffd36b" opacity=".2"/>'
            : '<path d="M8 15q5-7 10 0q6-5 10 0M68 10q5-7 10 0q6-5 10 0" fill="none" stroke="#e8f7ff" stroke-width="2" opacity=".8"/>';
  const river = theme.river
    ? '<path d="M0 48Q18 36 26 48T52 48T78 48T96 48" fill="none" stroke="#4aabc8" stroke-width="5" opacity=".8"/>'
    : '';
  const beach = theme.beach
    ? '<path d="M0 54Q18 42 26 54T52 54T78 54T96 54" fill="none" stroke="#d8bd86" stroke-width="3" opacity=".8"/>'
    : '';
  return `<svg viewBox="0 0 96 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="96" height="64" fill="${color(theme.sky)}"/><path d="M0 38 18 28 34 36 52 24 72 34 96 26V64H0Z" fill="${color(theme.hill)}"/><path d="M0 44 20 38 40 46 60 38 80 44 96 40V64H0Z" fill="${color(theme.ground)}"/>${river}${beach}${weather}<g transform="translate(16 0)"><path d="${trackPath(level)}" fill="none" stroke="#071326" stroke-width="7" stroke-linejoin="round"/><path d="${trackPath(level)}" fill="none" stroke="${road}" stroke-width="4.5" stroke-linejoin="round"/><path d="${trackPath(level)}" fill="none" stroke="#edf5ff" stroke-width=".7" stroke-dasharray="2 2" opacity=".8"/></g></svg>`;
}
