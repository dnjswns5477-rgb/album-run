/**
 * Formatting, URL builders, clipboard helper, and runtime matching utilities.
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRelativeDateISO(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatKoreanDate(iso) {
  if (!iso) return '-';
  const parts = String(iso).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

export function formatDistance(km) {
  const num = Number(km);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Number.isInteger(num) ? `${num}` : num.toFixed(1).replace(/\.0$/, '');
}

/**
 * Build Spotify search URL in requested format:
 * https://open.spotify.com/search/아티스트+앨범명
 */
export function buildSpotifySearchUrl(artist, title) {
  const a = String(artist || '').trim();
  const t = String(title || '').trim();
  const joined = [a, t]
    .filter(Boolean)
    .map((part) => encodeURIComponent(part).replace(/%20/g, '+'))
    .join('+');
  return `https://open.spotify.com/search/${joined}`;
}

/**
 * Format one-line memo text for clipboard:
 * [앨범런] 아티스트 - 앨범명 (러닝타임 / 거리km) | 한 줄 감상
 */
export function formatMemoLine(album) {
  const artist = album.artist?.trim() || '아티스트 미상';
  const title = album.title?.trim() || '제목 없음';
  const runtime = `${album.durationMin}분`;
  const distStr = formatDistance(album.distanceKm);
  const distLabel = distStr ? `${distStr}km` : '거리 미기록';
  const note = album.note?.trim()
    ? album.note.trim()
    : album.status === 'planned'
      ? '뛸 예정'
      : '완주 기록';

  return `[앨범런] ${artist} - ${title} (${runtime} / ${distLabel}) | ${note}`;
}

/**
 * Copy text to clipboard with iOS Safari fallback.
 */
export async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const TIME_FILTER_OPTIONS = [
  { id: '20', label: '20분', rangeText: '15–25분 (±5분)', match: (m) => m >= 15 && m <= 25 },
  { id: '25', label: '25분', rangeText: '20–30분 (±5분)', match: (m) => m >= 20 && m <= 30 },
  { id: '30', label: '30분', rangeText: '25–35분 (±5분)', match: (m) => m >= 25 && m <= 35 },
  { id: '35+', label: '35분+', rangeText: '35분 이상', match: (m) => m >= 35 },
  { id: 'all', label: '전체', rangeText: '전체 러닝타임', match: () => true }
];

export const DEFAULT_MOOD_TAGS = [
  '에너지',
  '타격감',
  '빠른템포',
  '힙합',
  '리듬감',
  '부스트',
  '드라이브',
  '집중'
];

export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `alb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
