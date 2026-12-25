/**
 * Free iTunes Search API client for auto-filling album metadata & cover art.
 * Endpoint: https://itunes.apple.com/search?entity=album&country=kr
 */

const SEARCH_ENDPOINT = 'https://itunes.apple.com/search';
const LOOKUP_ENDPOINT = 'https://itunes.apple.com/lookup';

function upgradeArtworkUrl(url) {
  if (!url) return '';
  return url.replace(/\/\d+x\d+bb\./i, '/600x600bb.');
}

async function fetchJsonWithTimeout(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Search Korean iTunes Store albums by artist or album name.
 */
export async function searchItunesAlbums(query) {
  const term = String(query || '').trim();
  if (!term) return [];

  const params = new URLSearchParams({
    term,
    entity: 'album',
    country: 'kr',
    limit: '8'
  });

  const data = await fetchJsonWithTimeout(`${SEARCH_ENDPOINT}?${params.toString()}`);
  const results = Array.isArray(data?.results) ? data.results : [];

  return results.map((item) => ({
    collectionId: item.collectionId,
    artist: item.artistName || '',
    title: item.collectionName || '',
    coverUrl: upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60 || ''),
    thumbUrl: item.artworkUrl100 || item.artworkUrl60 || '',
    trackCount: item.trackCount || 0,
    releaseYear: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
    genre: item.primaryGenreName || ''
  }));
}

/**
 * Optional follow-up lookup to estimate total album runtime in minutes.
 * Returns null gracefully if unavailable or offline.
 */
export async function lookupAlbumDurationMin(collectionId) {
  if (!collectionId) return null;
  try {
    const params = new URLSearchParams({
      id: String(collectionId),
      entity: 'song',
      country: 'kr'
    });
    const data = await fetchJsonWithTimeout(`${LOOKUP_ENDPOINT}?${params.toString()}`, 5000);
    const tracks = (data?.results || []).filter(
      (r) => r.wrapperType === 'track' && Number.isFinite(r.trackTimeMillis)
    );
    if (!tracks.length) return null;
    const totalMs = tracks.reduce((sum, t) => sum + t.trackTimeMillis, 0);
    const mins = Math.round(totalMs / 60000);
    return mins > 0 ? mins : null;
  } catch {
    return null;
  }
}
