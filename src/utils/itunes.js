/**
 * Free public music catalog search & real-time duration calculator.
 * Uses public iTunes Search & Lookup endpoints (no Apple Music subscription or login required),
 * with automatic JSONP fallback for rock-solid iOS Safari compatibility.
 */

const SEARCH_ENDPOINT = 'https://itunes.apple.com/search';
const LOOKUP_ENDPOINT = 'https://itunes.apple.com/lookup';

// In-memory cache of enriched albums (collectionId -> album object with exact duration & official cover)
const albumMetaCache = new Map();

export const DISCOVER_GENRES = [
  {
    id: 'khiphop',
    label: '한국 힙합',
    tags: ['한국 힙합', '힙합', '에너지'],
    seeds: [
      '빈지노', '창모', '식케이', '키드밀리', '기리보이',
      '이센스', '비와이', '사이먼 도미닉', 'DPR LIVE', 'pH-1',
      '우원재', '로꼬', '그레이', '넉살', '저스디스',
      'ASH ISLAND', '릴러말즈', '자이언티', 'Balming Tiger', '다이나믹 듀오',
      '박재범', '코드 쿤스트', '지코', 'Coogie', '오왼'
    ]
  },
  {
    id: 'globalhiphop',
    label: '글로벌 힙합',
    tags: ['글로벌 힙합', '타격감', '힙합'],
    seeds: [
      'Kendrick Lamar', 'Travis Scott', 'Kanye West', 'Drake', 'Tyler, The Creator',
      'A$AP Rocky', 'J. Cole', 'Future', 'Metro Boomin', 'Playboi Carti',
      'Anderson .Paak', 'Kid Cudi', 'Mac Miller', 'Pusha T', '21 Savage'
    ]
  },
  {
    id: 'edm',
    label: '빠른템포 · EDM',
    tags: ['빠른템포', '에너지', '부스트'],
    seeds: [
      'Daft Punk', 'Disclosure', 'Fred again..', 'Calvin Harris', 'Peggy Gou',
      'Kaytranada', 'Justice', 'Flume', 'RÜFÜS DU SOL', 'Jamie xx',
      'The Chemical Brothers', 'Porter Robinson', 'ODESZA', 'Caribou'
    ]
  },
  {
    id: 'pop',
    label: '에너지 · 팝',
    tags: ['에너지', '리듬감', '부스트'],
    seeds: [
      'NewJeans', 'LE SSERAFIM', 'aespa', 'SEVENTEEN', 'Dua Lipa',
      'The Weeknd', 'Bruno Mars', 'Charli XCX', 'BIGBANG', 'BLACKPINK',
      '아이유', '악뮤', 'Daft Punk', 'Harry Styles', 'Beyoncé'
    ]
  },
  {
    id: 'rnb',
    label: '드라이브 · R&B',
    tags: ['드라이브', '리듬감', '집중'],
    seeds: [
      'DEAN', 'Frank Ocean', 'Crush', '백예린', 'Colde',
      'offonoff', 'Daniel Caesar', 'SZA', 'BIBI', '이하이',
      '선우정아', '죠지', 'Steve Lacy', 'Blood Orange'
    ]
  },
  {
    id: 'rock',
    label: '타격감 · 락/인디',
    tags: ['타격감', '에너지', '집중'],
    seeds: [
      '실리카겔', '혁오', '검정치마', '잔나비', 'DAY6',
      'Arctic Monkeys', 'Tame Impala', 'The Strokes', 'Linkin Park', 'Oasis',
      'Radiohead', 'Green Day', '새소년', '카더가든'
    ]
  }
];

export function upgradeArtworkUrl(url, size = 600) {
  if (!url) return '';
  return String(url)
    .replace(/^http:\/\//i, 'https://')
    .replace(/\/\d+x\d+bb\./i, `/${size}x${size}bb.`);
}

function fetchJsonp(url, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const cbName = `__albumRunJsonp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      try {
        delete window[cbName];
      } catch {
        window[cbName] = undefined;
      }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('JSONP timeout'));
    }, timeoutMs);

    window[cbName] = (data) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      reject(new Error('JSONP load error'));
    };

    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}callback=${cbName}`;
    script.async = true;
    document.head.appendChild(script);
  });
}

async function fetchCatalogJson(url, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    // Fallback to JSONP for Safari CORS quirks
    return await fetchJsonp(url, timeoutMs);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Search official music catalog by artist or album name.
 */
export async function searchItunesAlbums(query, limit = 12) {
  const term = String(query || '').trim();
  if (!term) return [];

  const params = new URLSearchParams({
    term,
    entity: 'album',
    country: 'kr',
    limit: String(limit)
  });

  const data = await fetchCatalogJson(`${SEARCH_ENDPOINT}?${params.toString()}`);
  const results = Array.isArray(data?.results) ? data.results : [];

  return results
    .filter((item) => item.collectionId && item.collectionName)
    .map((item) => ({
      collectionId: item.collectionId,
      artist: item.artistName || '',
      title: item.collectionName || '',
      coverUrl: upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60 || '', 600),
      thumbUrl: upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60 || '', 200),
      trackCount: item.trackCount || 0,
      releaseYear: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
      genre: item.primaryGenreName || ''
    }));
}

/**
 * Lookup exact total runtime (in minutes) and official cover for a single album ID.
 */
export async function lookupAlbumDurationMin(collectionId) {
  if (!collectionId) return null;
  const cached = albumMetaCache.get(String(collectionId));
  if (cached?.durationMin) return cached.durationMin;

  try {
    const map = await batchLookupAlbumsWithDurations([collectionId]);
    const info = map.get(String(collectionId));
    return info?.durationMin || null;
  } catch {
    return null;
  }
}

/**
 * Batch lookup up to 20 albums in ONE request to compute exact tracklist durations
 * and retrieve official 600x600 album covers.
 */
export async function batchLookupAlbumsWithDurations(collectionIds) {
  const uniqueIds = [...new Set(collectionIds.map((id) => String(id)).filter(Boolean))];
  const resultMap = new Map();
  const missing = [];

  for (const id of uniqueIds) {
    if (albumMetaCache.has(id)) {
      resultMap.set(id, albumMetaCache.get(id));
    } else {
      missing.push(id);
    }
  }

  if (missing.length === 0) return resultMap;

  // Chunk into small parallel batches of 8 albums so the 200-item API cap never truncates tracks
  const chunks = [];
  for (let i = 0; i < missing.length; i += 8) {
    chunks.push(missing.slice(i, i + 8));
  }

  await Promise.all(
    chunks.map(async (chunk) => {
      const params = new URLSearchParams({
        id: chunk.join(','),
        entity: 'song',
        country: 'kr',
        limit: '200'
      });

      const data = await fetchCatalogJson(`${LOOKUP_ENDPOINT}?${params.toString()}`, 8500);
      const rows = Array.isArray(data?.results) ? data.results : [];

      const collections = new Map();
      const trackSums = new Map();
      const trackCounts = new Map();

      for (const row of rows) {
        const cid = String(row.collectionId || '');
        if (!cid) continue;
        if (row.wrapperType === 'collection') {
          collections.set(cid, row);
        } else if (row.wrapperType === 'track' && Number.isFinite(row.trackTimeMillis)) {
          trackSums.set(cid, (trackSums.get(cid) || 0) + row.trackTimeMillis);
          trackCounts.set(cid, (trackCounts.get(cid) || 0) + 1);
        }
      }

      for (const [cid, col] of collections.entries()) {
        const totalMs = trackSums.get(cid) || 0;
        const countedTracks = trackCounts.get(cid) || 0;
        const expectedTracks = col.trackCount || countedTracks;
        // Guard against incomplete track rows: only accept duration when tracks are complete
        if (totalMs <= 0 || (expectedTracks > 0 && countedTracks < Math.max(1, expectedTracks - 1))) {
          continue;
        }
        const durationMin = Math.max(1, Math.round(totalMs / 60000));

        const enriched = {
          collectionId: Number(cid),
          artist: col.artistName || '',
          title: col.collectionName || '',
          coverUrl: upgradeArtworkUrl(col.artworkUrl100 || col.artworkUrl60 || '', 600),
          trackCount: expectedTracks || countedTracks,
          releaseYear: col.releaseDate ? String(col.releaseDate).slice(0, 4) : '',
          genre: col.primaryGenreName || '',
          durationMin
        };

        albumMetaCache.set(cid, enriched);
        resultMap.set(cid, enriched);
      }
    })
  );

  return resultMap;
}

/**
 * Hydrate official high-res covers (and exact duration if missing) for stored albums
 * that have an itunesId or missing coverUrl.
 */
export async function hydrateOfficialCovers(albums) {
  const updates = new Map();
  const byId = albums.filter((a) => a.itunesId && (!a.coverUrl || a.coverUrl.startsWith('./covers/')));
  const bySearch = albums.filter((a) => !a.itunesId && (!a.coverUrl || a.coverUrl.startsWith('./covers/')));

  if (byId.length > 0) {
    try {
      const params = new URLSearchParams({
        id: byId.map((a) => String(a.itunesId)).join(','),
        country: 'kr'
      });
      const data = await fetchCatalogJson(`${LOOKUP_ENDPOINT}?${params.toString()}`, 7000);
      const rows = Array.isArray(data?.results) ? data.results : [];
      const foundByCid = new Map();
      for (const r of rows) {
        if (r.collectionId && (r.artworkUrl100 || r.artworkUrl60)) {
          foundByCid.set(String(r.collectionId), upgradeArtworkUrl(r.artworkUrl100 || r.artworkUrl60, 600));
        }
      }
      for (const a of byId) {
        const url = foundByCid.get(String(a.itunesId));
        if (url) {
          updates.set(a.id, { coverUrl: url });
        } else {
          bySearch.push(a);
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  // Fallback search by artist + title for any album whose ID wasn't returned
  for (const a of bySearch.slice(0, 6)) {
    try {
      const results = await searchItunesAlbums(`${a.artist} ${a.title}`, 3);
      if (results[0]?.coverUrl) {
        updates.set(a.id, {
          coverUrl: results[0].coverUrl,
          itunesId: results[0].collectionId
        });
      }
    } catch {
      // Ignore offline errors cleanly
    }
  }

  return updates;
}

function pickRandomSeeds(seeds, count = 2, exclude = new Set()) {
  const pool = seeds.filter((s) => !exclude.has(s));
  const source = pool.length >= count ? pool : [...seeds];
  const shuffled = [...source].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

/**
 * Live all-music discovery: searches the global/KR public catalog by free-text query
 * OR mood/genre seeds, computes exact real runtimes from tracklists, and returns
 * real albums with official cover photos.
 */
export async function discoverLiveAlbums({ query = '', genreId = 'khiphop', recentSeeds = new Set() } = {}) {
  const trimmed = String(query || '').trim();
  const genre = DISCOVER_GENRES.find((g) => g.id === genreId) || DISCOVER_GENRES[0];

  let queries = [];
  let usedSeeds = [];
  if (trimmed) {
    queries = [trimmed];
  } else {
    usedSeeds = pickRandomSeeds(genre.seeds, 3, recentSeeds);
    queries = usedSeeds;
  }

  // Fetch album candidates across selected queries in parallel
  const searchBatches = await Promise.all(
    queries.map((q) => searchItunesAlbums(q, trimmed ? 25 : 10).catch(() => []))
  );

  // Filter out 1-3 track singles so album-run recommendations are real EPs / full albums
  const seenIds = new Set();
  const candidateIds = [];
  for (const batch of searchBatches) {
    for (const item of batch) {
      const cid = String(item.collectionId);
      if (seenIds.has(cid)) continue;
      // Keep EPs and full albums (4+ tracks); allow 3+ tracks only on explicit user search
      const minTracks = trimmed ? 3 : 4;
      if ((item.trackCount || 0) < minTracks) continue;
      if (/ - Single$/i.test(item.title)) continue;
      seenIds.add(cid);
      candidateIds.push(cid);
      if (candidateIds.length >= 24) break;
    }
    if (candidateIds.length >= 24) break;
  }

  if (candidateIds.length === 0) {
    return { albums: [], usedSeeds };
  }

  const enrichedMap = await batchLookupAlbumsWithDurations(candidateIds);
  const albums = [];

  for (const cid of candidateIds) {
    const meta = enrichedMap.get(cid);
    if (!meta || !meta.durationMin || !meta.coverUrl) continue;
    // Filter out tiny <12m mini-singles unless explicitly searched
    if (!trimmed && meta.durationMin < 14) continue;

    const derivedTags = trimmed
      ? [...new Set([meta.genre || '추천', '실시간매칭'].filter(Boolean))]
      : [...new Set([...genre.tags, meta.genre].filter(Boolean))].slice(0, 4);

    albums.push({
      id: `live-${meta.collectionId}`,
      itunesId: meta.collectionId,
      artist: meta.artist,
      title: meta.title,
      durationMin: meta.durationMin,
      trackCount: meta.trackCount,
      releaseYear: meta.releaseYear,
      genre: meta.genre,
      coverUrl: meta.coverUrl,
      tags: derivedTags,
      isLiveDiscovery: true
    });
  }

  // Deduplicate by normalized artist + title (avoid Deluxe + Standard duplicates cluttering list)
  const deduped = [];
  const nameKeys = new Set();
  for (const alb of albums) {
    const key = `${alb.artist.toLowerCase()}::${alb.title.toLowerCase()}`;
    if (nameKeys.has(key)) continue;
    nameKeys.add(key);
    deduped.push(alb);
  }

  return { albums: deduped, usedSeeds };
}
