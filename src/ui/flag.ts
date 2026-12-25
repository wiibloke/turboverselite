const columns = 12;
const rows = 5;
const left = 24;
const width = 238;

function point(u: number, v: number, time: number): [number, number] {
  const phase = u * 11 - time * 4;
  const fold = Math.sin(phase) * 6 * u + Math.sin(u * 19 - time * 6) * u;
  const top = 22 + Math.sin(u * Math.PI * 2) * 4;
  const bottom = 112 - Math.sin(u * Math.PI) * 7;
  return [
    left + u * width + Math.sin(phase + 0.6) * u * 1.2,
    top + (bottom - top) * v + fold * (0.75 + Math.sin(v * Math.PI) * 0.25),
  ];
}

function coordinate(value: number): string {
  return value.toFixed(2);
}

function shade(u: number, time: number, dark: boolean): string {
  const phase = u * 11 - time * 4;
  const light = Math.cos(phase) * 0.12 + Math.sin(u * 19 - time * 6) * 0.04;
  const base = dark ? 12 : 255;
  const target = dark ? 48 : 170;
  const amount = dark ? Math.max(0, light) * 3 : Math.max(0, -light) * 3;
  const value = Math.round(base + (target - base) * Math.min(1, amount));
  return `rgb(${value},${value},${Math.min(255, value + (dark ? 8 : 0))})`;
}

export function flagArtwork(time: number): {
  cells: { d: string; fill: string }[];
  outline: string;
} {
  const cells: { d: string; fill: string }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const start = column / columns;
      const end = (column + 1) / columns;
      const top = row / rows;
      const bottom = (row + 1) / rows;
      const vertices: [number, number][] = [];
      for (let i = 0; i <= 4; i++)
        vertices.push(point(start + (end - start) * (i / 4), top, time));
      for (let i = 4; i >= 0; i--)
        vertices.push(point(start + (end - start) * (i / 4), bottom, time));
      const d =
        vertices
          .map(
            ([x, y], index) =>
              `${index === 0 ? 'M' : 'L'}${coordinate(x)} ${coordinate(y)}`,
          )
          .join(' ') + 'Z';
      cells.push({
        d,
        fill: shade((start + end) / 2, time, (row + column) % 2 === 1),
      });
    }
  }
  const outline: [number, number][] = [];
  for (let i = 0; i <= 48; i++) outline.push(point(i / 48, 0, time));
  for (let i = 48; i >= 0; i--) outline.push(point(i / 48, 1, time));
  return {
    cells,
    outline:
      outline
        .map(
          ([x, y], index) =>
            `${index === 0 ? 'M' : 'L'}${coordinate(x)} ${coordinate(y)}`,
        )
        .join(' ') + 'Z',
  };
}

export function renderRaceFlag(button: HTMLButtonElement, time: number): void {
  const group = button.querySelector<SVGGElement>('#flag-cells');
  const outline = button.querySelector<SVGPathElement>('#flag-outline');
  if (!group || !outline) return;
  const artwork = flagArtwork(time);
  if (group.children.length !== artwork.cells.length) {
    group.replaceChildren();
    for (const cell of artwork.cells) {
      const path = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'path',
      );
      path.setAttribute('stroke-width', '0.4');
      path.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('d', cell.d);
      path.setAttribute('fill', cell.fill);
      path.setAttribute('stroke', cell.fill);
      group.append(path);
    }
  } else {
    for (const [index, cell] of artwork.cells.entries()) {
      const path = group.children[index];
      if (!path) continue;
      path.setAttribute('d', cell.d);
      path.setAttribute('fill', cell.fill);
      path.setAttribute('stroke', cell.fill);
    }
  }
  outline.setAttribute('d', artwork.outline);
}
