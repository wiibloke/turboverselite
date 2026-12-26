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

function quadratic(a: Point, b: Point, c: Point, t: number): Point {
  const u = 1 - t;
  return [
    u * u * a[0] + 2 * u * t * b[0] + t * t * c[0],
    u * u * a[1] + 2 * u * t * b[1] + t * t * c[1],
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

const samples = new Map<
  number,
  { points: Point[]; lengths: number[]; total: number }
>();

function trackSamples(level: number): {
  points: Point[];
  lengths: number[];
  total: number;
} {
  const cached = samples.get(level);
  if (cached) return cached;
  const points = layouts[level - 1] ?? layouts[0]!;
  const sampled: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    const current = points[i]!;
    const previous = points[(i + points.length - 1) % points.length]!;
    const next = points[(i + 1) % points.length]!;
    const entry = pointAt(current, previous, 0.18);
    const exit = pointAt(current, next, 0.18);
    for (let step = i === 0 ? 0 : 1; step <= 36; step++)
      sampled.push(quadratic(entry, current, exit, step / 36));
    const nextPoint = points[(i + 1) % points.length]!;
    const nextEntry = pointAt(nextPoint, current, 0.18);
    for (let step = 1; step <= 12; step++)
      sampled.push(pointAt(exit, nextEntry, step / 12));
  }
  const first = sampled[0]!;
  const last = sampled[sampled.length - 1]!;
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 0.000001)
    sampled.push(first);
  const lengths = [0];
  for (let i = 1; i < sampled.length; i++) {
    const a = sampled[i - 1]!;
    const b = sampled[i]!;
    lengths.push(lengths[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const result = {
    points: sampled,
    lengths,
    total: lengths[lengths.length - 1]!,
  };
  samples.set(level, result);
  return result;
}

export function trackPosition(
  distance: number,
  level: number,
  totalDistance: number,
): Point {
  const track = trackSamples(level);
  const progress =
    (((distance % totalDistance) + totalDistance) % totalDistance) /
    totalDistance;
  const target = progress * track.total;
  let low = 1;
  let high = track.lengths.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (track.lengths[mid]! < target) low = mid + 1;
    else high = mid;
  }
  const index = low;
  const start = track.lengths[index - 1]!;
  const end = track.lengths[index]!;
  const t = (target - start) / Math.max(0.0001, end - start);
  const a = track.points[index - 1]!;
  const b = track.points[index]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function trackSample(
  distance: number,
  level: number,
  totalDistance: number,
): { point: Point; tangent: Point; scale: number } {
  const point = trackPosition(distance, level, totalDistance);
  const before = trackPosition(distance - 4, level, totalDistance);
  const after = trackPosition(distance + 4, level, totalDistance);
  const dx = after[0] - before[0];
  const dy = after[1] - before[1];
  const length = Math.hypot(dx, dy) || 1;
  return {
    point,
    tangent: [dx / length, dy / length],
    scale: totalDistance / trackSamples(level).total,
  };
}

export function trackCenter(
  distance: number,
  level: number,
  totalDistance: number,
): number {
  return (
    (trackSample(distance, level, totalDistance).point[0] -
      trackSamples(level).points[0]![0]) *
    2.2
  );
}

export function trackDirection(
  distance: number,
  level: number,
  totalDistance: number,
): Point {
  return trackSample(distance, level, totalDistance).tangent;
}

export function straightSections(
  level: number,
  totalDistance: number,
): { start: number; end: number; length: number }[] {
  const step = 8;
  const sections: { start: number; end: number; length: number }[] = [];
  let start: number | undefined;
  for (let world = 0; world <= totalDistance; world += step) {
    const before = trackSample(world - 6, level, totalDistance).tangent;
    const after = trackSample(world + 6, level, totalDistance).tangent;
    const angle = Math.abs(
      Math.atan2(
        before[0] * after[1] - before[1] * after[0],
        before[0] * after[0] + before[1] * after[1],
      ),
    );
    const straight = angle / 12 < 0.0015;
    if (straight && start === undefined) start = world;
    if (!straight && start !== undefined) {
      sections.push({ start, end: world, length: world - start });
      start = undefined;
    }
  }
  if (start !== undefined)
    sections.push({ start, end: totalDistance, length: totalDistance - start });
  return sections.filter((section) => section.length >= 120);
}

export function trackFrame(
  distance: number,
  reference: number,
  level: number,
  totalDistance: number,
): { x: number; forward: number; heading: number } {
  const current = trackSample(reference, level, totalDistance);
  const target = trackSample(distance, level, totalDistance);
  const dx = target.point[0] - current.point[0];
  const dy = target.point[1] - current.point[1];
  const right = [-current.tangent[1], current.tangent[0]];
  const x = (dx * right[0]! + dy * right[1]!) * current.scale;
  const forward =
    (dx * current.tangent[0] + dy * current.tangent[1]) * current.scale;
  const tangentX =
    target.tangent[0] * right[0]! + target.tangent[1] * right[1]!;
  const tangentForward =
    target.tangent[0] * current.tangent[0] +
    target.tangent[1] * current.tangent[1];
  return { x, forward, heading: -Math.atan2(tangentX, tangentForward) };
}
