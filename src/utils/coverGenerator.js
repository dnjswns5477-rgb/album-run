/**
 * Minimalist solid/gradient default album cover generator (offline-safe SVG data URL).
 */

export const COVER_PALETTES = [
  {
    id: 'ember',
    name: '트랙 엠버',
    bg1: '#181414',
    bg2: '#5B2212',
    accent: '#F25C2A',
    ink: '#F5F5F2'
  },
  {
    id: 'asphalt',
    name: '아스팔트',
    bg1: '#141518',
    bg2: '#2C2F36',
    accent: '#D4D4DC',
    ink: '#F5F5F2'
  },
  {
    id: 'amber',
    name: '미드나잇 앰버',
    bg1: '#1B160F',
    bg2: '#634117',
    accent: '#F2A93B',
    ink: '#FAF6EE'
  },
  {
    id: 'cobalt',
    name: '야간 코발트',
    bg1: '#0E1726',
    bg2: '#1E3A5F',
    accent: '#60A5FA',
    ink: '#F0F6FF'
  },
  {
    id: 'pine',
    name: '포레스트 트랙',
    bg1: '#0F1B16',
    bg2: '#1F4736',
    accent: '#4ADE80',
    ink: '#ECFDF5'
  },
  {
    id: 'sand',
    name: '웜 페이퍼',
    bg1: '#DED9CE',
    bg2: '#B8B0A0',
    accent: '#C93F14',
    ink: '#18181B'
  }
];

function escapeSvgText(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function truncate(str, max) {
  const s = String(str ?? '').trim();
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1)}…`;
}

export function getPaletteById(paletteId) {
  return COVER_PALETTES.find((p) => p.id === paletteId) || COVER_PALETTES[0];
}

export function pickDeterministicPaletteId(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return COVER_PALETTES[hash % COVER_PALETTES.length].id;
}

/**
 * Generate a crisp 600x600 minimalist geometric vinyl/track SVG cover as a data URI.
 */
export function generateCoverDataUrl({ title = '', artist = '', paletteId = 'ember' } = {}) {
  const pal = getPaletteById(paletteId);
  const safeTitle = escapeSvgText(truncate(title || 'ALBUM RUN', 16));
  const safeArtist = escapeSvgText(truncate(artist || 'RUNNER ARCHIVE', 20));
  const monogram = escapeSvgText((title || artist || 'AR').trim().slice(0, 2).toUpperCase());

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${pal.bg1}"/>
      <stop offset="100%" stop-color="${pal.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="600" height="600" fill="url(#g)"/>
  <g opacity="0.16" fill="none" stroke="${pal.ink}">
    <circle cx="300" cy="255" r="185" stroke-width="2"/>
    <circle cx="300" cy="255" r="145" stroke-width="1.5"/>
    <circle cx="300" cy="255" r="105" stroke-width="1.5"/>
  </g>
  <path d="M 96 362 C 165 256, 252 248, 326 226 C 402 204, 460 156, 504 90" fill="none" stroke="${pal.accent}" stroke-width="22" stroke-linecap="round" opacity="0.9"/>
  <circle cx="300" cy="255" r="46" fill="${pal.bg1}" stroke="${pal.ink}" stroke-opacity="0.24" stroke-width="2"/>
  <text x="300" y="268" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="30" font-weight="800" letter-spacing="2" fill="${pal.ink}">${monogram}</text>
  <rect x="44" y="458" width="52" height="4" rx="2" fill="${pal.accent}"/>
  <text x="44" y="505" font-family="-apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, sans-serif" font-size="34" font-weight="700" fill="${pal.ink}">${safeTitle}</text>
  <text x="44" y="544" font-family="-apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, sans-serif" font-size="22" font-weight="500" fill="${pal.ink}" opacity="0.72">${safeArtist}</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
