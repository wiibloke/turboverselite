import type { RemoteOrientation } from '../input/remote.ts';

export function remoteDiagram(
  device: 'fire-tv' | 'apple-tv',
  orientation: RemoteOrientation,
): string {
  const rotation =
    orientation === 'left' ? -90 : orientation === 'right' ? 90 : 0;
  const apple = device === 'apple-tv';
  return `<svg viewBox="0 0 160 220" role="img" aria-label="${apple ? 'Apple TV' : 'Fire TV'} remote ${orientation} orientation" data-orientation="${orientation}">
    <g transform="translate(80 110) rotate(${rotation}) scale(${rotation ? 0.75 : 1}) translate(-80 -110)">
      <rect x="48" y="12" width="64" height="196" rx="${apple ? 18 : 24}" fill="#14243b" stroke="#83f1fa" stroke-width="3"/>
      <circle cx="80" cy="53" r="${apple ? 23 : 21}" fill="#203d60" stroke="#83f1fa" stroke-width="2"/>
      <path d="M80 35v10m0 16v10M62 53h10m16 0h10" stroke="#e6fbff" stroke-width="3" stroke-linecap="round"/>
      <circle cx="80" cy="53" r="6" fill="#ffdb65"/>
      <rect x="66" y="92" width="28" height="18" rx="6" fill="#327da1" stroke="#83f1fa"/>
      <path d="M76 96l8 5-8 5Zm10 0v10" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>
      ${apple ? '<circle cx="80" cy="131" r="8" fill="#203d60" stroke="#83f1fa"/><path d="M75 131h10" stroke="#e6fbff" stroke-width="2"/>' : '<circle cx="66" cy="130" r="7" fill="#203d60" stroke="#83f1fa"/><circle cx="94" cy="130" r="7" fill="#203d60" stroke="#83f1fa"/><path d="M62 130h8m20 0h8" stroke="#e6fbff" stroke-width="2"/>'}
      <rect x="72" y="155" width="16" height="5" rx="2.5" fill="#83f1fa"/>
      <circle cx="80" cy="182" r="4" fill="#ffdb65"/>
    </g>
  </svg>`;
}
