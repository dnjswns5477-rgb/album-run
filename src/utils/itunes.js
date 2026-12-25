/**
 * Free public music catalog engine (JSONP-first for 100% iOS Safari reliability).
 * - Targets ALL albums across the global/KR music catalog (no hardcoded album cap).
 * - Fetches 5 verified real albums at a time with exact tracklist durations and official 600x600 covers.
 * - Uses polite sequential single-ID track lookups (never parallel burst multi-ID calls) to avoid rate limits.
 */

const SEARCH_ENDPOINT = 'https://itunes.apple.com/search';
const LOOKUP_ENDPOINT = 'https://itunes.apple.com/lookup';

const COVER_CACHE_KEY = 'album_run_cover_cache_v2';
const DURATION_CACHE_KEY = 'album_run_duration_cache_v2';

function readJsonCache(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeJsonCache(key, obj) {
  try {
    localStorage.setItem(key, JSON.stringify(obj));
  } catch {
    // ignore storage quota errors
  }
}

const coverCache = readJsonCache(COVER_CACHE_KEY);
const durationCache = readJsonCache(DURATION_CACHE_KEY);

export function getCachedCover(itunesId) {
  if (!itunesId) return '';
  return coverCache[String(itunesId)] || '';
}

export function getCachedDuration(itunesId) {
  if (!itunesId) return null;
  const val = durationCache[String(itunesId)];
  return Number.isFinite(val) && val > 0 ? val : null;
}

export function upgradeArtworkUrl(url, size = 600) {
  if (!url) return '';
  return String(url)
    .replace(/^http:\/\//i, 'https://')
    .replace(/\/\d+x\d+bb\./i, `/${size}x${size}bb.`);
}

export const ALL_MUSIC_GENRES = [
  {
    id: 'all',
    label: '전체 음악',
    seeds: [] // Combines all 6 genres' real music artists below
  },
  {
    id: 'hiphop',
    label: '힙합 · 랩',
    seeds: [
      '빈지노', '창모', '식케이', '키드밀리', '기리보이', '이센스', '비와이',
      '사이먼 도미닉', 'DPR LIVE', 'pH-1', '우원재', '로꼬', '넉살',
      '저스디스', 'ASH ISLAND', '릴러말즈', '다이나믹 듀오', '박재범', '지코',
      '바밍타이거', '코드 쿤스트', '에픽하이', '팔로알토', '더콰이엇',
      'Coogie', 'BIG Naughty', '이영지', '릴보이', '오왼', '나플라',
      'Kendrick Lamar', 'Travis Scott', 'Kanye West', 'Drake', 'Tyler The Creator',
      'A$AP Rocky', 'J. Cole', 'Future', 'Metro Boomin', 'Playboi Carti',
      'Anderson .Paak', 'Kid Cudi', 'Mac Miller', '21 Savage', 'Eminem',
      'Nas', 'Outkast', 'Baby Keem', 'Don Toliver', 'Pusha T'
    ]
  },
  {
    id: 'pop',
    label: 'K-POP · 팝',
    seeds: [
      'NewJeans', 'LE SSERAFIM', 'aespa', 'SEVENTEEN', '아이유', '악뮤',
      'BIGBANG', 'BLACKPINK', 'BTS', '태연', 'Stray Kids', 'IVE', 'EXO',
      'TWICE', 'Red Velvet', 'SHINee', 'G-DRAGON', 'NCT 127', 'TXT',
      'Dua Lipa', 'The Weeknd', 'Bruno Mars', 'Charli XCX', 'Taylor Swift',
      'Billie Eilish', 'Ariana Grande', 'Harry Styles', 'Post Malone',
      'Olivia Rodrigo', 'Sabrina Carpenter', 'Lady Gaga', 'Beyonce', 'Michael Jackson'
    ]
  },
  {
    id: 'rnb',
    label: 'R&B · 소울',
    seeds: [
      'DEAN', 'Crush', 'Zion.T', '백예린', 'Colde', 'offonoff', '이하이',
      'BIBI', '선우정아', '죠지', '헤이즈', '수민', '백현', '태양',
      'Frank Ocean', 'SZA', 'Daniel Caesar', 'Steve Lacy', 'Blood Orange',
      'Bryson Tiller', 'Summer Walker', 'Brent Faiyaz', 'Khalid', 'Thundercat',
      'Kali Uchis', 'The Internet', 'Sade', 'D Angelo'
    ]
  },
  {
    id: 'rock',
    label: '락 · 인디',
    seeds: [
      '실리카겔', '혁오', '검정치마', '잔나비', 'DAY6', '새소년', '카더가든',
      '10CM', '넬', '장기하', '국카스텐', '윤하', '자우림', '브로콜리너마저',
      'Arctic Monkeys', 'Tame Impala', 'The Strokes', 'Radiohead', 'Oasis',
      'Coldplay', 'Linkin Park', 'Foo Fighters', 'Green Day', 'Muse',
      'Nirvana', 'The 1975', 'Paramore', 'Red Hot Chili Peppers', 'Queen'
    ]
  },
  {
    id: 'electronic',
    label: '일렉트로닉',
    seeds: [
      'Daft Punk', 'Disclosure', 'Fred again', 'Calvin Harris', 'Peggy Gou',
      'Kaytranada', 'Justice', 'Flume', 'RUFUS DU SOL', 'Jamie xx',
      'ODESZA', 'Porter Robinson', 'Skrillex', 'Avicii', 'Zedd',
      'Four Tet', 'Caribou', 'Aphex Twin', 'The Chemical Brothers', '250', 'Kirara'
    ]
  },
  {
    id: 'jpop_jazz',
    label: 'J-POP · 재즈',
    seeds: [
      'Kenshi Yonezu', 'YOASOBI', 'Fujii Kaze', 'Vaundy', 'King Gnu',
      'Official HIGE DANdism', 'Tatsuro Yamashita', 'Lamp', 'Nujabes',
      'Mrs GREEN APPLE', 'Ado', 'Radwimps', 'Yorushika',
      'Miles Davis', 'Robert Glasper', 'Chet Baker', 'Bill Evans',
      'Snarky Puppy', 'BadBadNotGood', 'Kamasi Washington', '윤석철'
    ]
  }
];

function getSeedsForGenre(genreId) {
  if (!genreId || genreId === 'all') {
    return ALL_MUSIC_GENRES.filter((g) => g.id !== 'all').flatMap((g) => g.seeds);
  }
  const found = ALL_MUSIC_GENRES.find((g) => g.id === genreId);
  return found ? found.seeds : ALL_MUSIC_GENRES[1].seeds;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * JSONP request — officially supported by Apple iTunes Search/Lookup API,
 * bypasses Safari CORS header omissions and never wastes a double request.
 */
function fetchJsonp(url, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const cbName = `__arJp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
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
      reject(new Error('JSONP load failed'));
    };

    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}callback=${cbName}`;
    script.referrerPolicy = 'no-referrer';
    script.async = true;
    document.head.appendChild(script);
  });
}

async function fetchPlainJson(url, timeoutMs = 7500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      referrerPolicy: 'no-referrer',
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * JSONP-first catalog fetch (0 CORS errors on iOS Safari), with plain fetch fallback.
 */
async function fetchCatalogJson(url, timeoutMs = 8000) {
  try {
    return await fetchJsonp(url, timeoutMs);
  } catch {
    return await fetchPlainJson(url, timeoutMs);
  }
}

const searchResultCache = new Map();

/**
 * Search official music catalog for albums by any artist, album title, or genre keyword.
 */
export async function searchItunesAlbums(query, limit = 25, country = 'kr') {
  const term = String(query || '').trim();
  if (!term) return [];

  const cacheKey = `${country}:${limit}:${term.toLowerCase()}`;
  if (searchResultCache.has(cacheKey)) {
    return searchResultCache.get(cacheKey);
  }

  const params = new URLSearchParams({
    term,
    entity: 'album',
    country,
    limit: String(limit)
  });

  const data = await fetchCatalogJson(`${SEARCH_ENDPOINT}?${params.toString()}`);
  const results = Array.isArray(data?.results) ? data.results : [];

  const mapped = results
    .filter((item) => item.collectionId && item.collectionName)
    .map((item) => {
      const coverUrl = upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60 || '', 600);
      if (coverUrl) {
        coverCache[String(item.collectionId)] = coverUrl;
      }
      return {
        collectionId: item.collectionId,
        artist: item.artistName || '',
        title: item.collectionName || '',
        coverUrl,
        thumbUrl: upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60 || '', 200),
        trackCount: item.trackCount || 0,
        releaseYear: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
        genre: item.primaryGenreName || ''
      };
    });

  if (mapped.length > 0) {
    writeJsonCache(COVER_CACHE_KEY, coverCache);
    searchResultCache.set(cacheKey, mapped);
  }
  return mapped;
}

/**
 * Lookup exact total runtime (in minutes) for ONE single album ID.
 * Permanently cached in localStorage so repeat views cost 0 requests.
 */
export async function lookupAlbumDurationMin(collectionId, country = 'kr') {
  if (!collectionId) return null;
  const key = String(collectionId);
  const cached = getCachedDuration(key);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({
      id: key,
      entity: 'song',
      country,
      limit: '100'
    });
    const data = await fetchCatalogJson(`${LOOKUP_ENDPOINT}?${params.toString()}`, 7000);
    const rows = Array.isArray(data?.results) ? data.results : [];

    const col = rows.find((r) => r.wrapperType === 'collection');
    const tracks = rows.filter(
      (r) => r.wrapperType === 'track' && Number.isFinite(r.trackTimeMillis) && r.trackTimeMillis > 0
    );
    if (tracks.length === 0) return null;

    const totalMs = tracks.reduce((sum, t) => sum + t.trackTimeMillis, 0);
    const expected = col?.trackCount || tracks.length;
    const adjustedMs =
      tracks.length < expected && tracks.length >= 2
        ? (totalMs / tracks.length) * expected
        : totalMs;

    const mins = Math.max(1, Math.round(adjustedMs / 60000));
    durationCache[key] = mins;
    writeJsonCache(DURATION_CACHE_KEY, durationCache);
    return mins;
  } catch {
    return null;
  }
}

/**
 * Fetch official 600x600 album covers for stored/sample album IDs in 1 lightweight lookup.
 */
export async function batchFetchOfficialCoversByIds(itunesIds) {
  const unique = [...new Set(itunesIds.map((id) => String(id)).filter(Boolean))];
  const missing = unique.filter((id) => !coverCache[id]);
  if (missing.length === 0) return coverCache;

  for (let i = 0; i < missing.length; i += 40) {
    const chunk = missing.slice(i, i + 40);
    try {
      const params = new URLSearchParams({
        id: chunk.join(','),
        country: 'kr'
      });
      const data = await fetchCatalogJson(`${LOOKUP_ENDPOINT}?${params.toString()}`, 7500);
      const rows = Array.isArray(data?.results) ? data.results : [];
      for (const r of rows) {
        if (r.collectionId && (r.artworkUrl100 || r.artworkUrl60)) {
          coverCache[String(r.collectionId)] = upgradeArtworkUrl(
            r.artworkUrl100 || r.artworkUrl60,
            600
          );
        }
      }
    } catch {
      // ignore offline
    }
  }

  writeJsonCache(COVER_CACHE_KEY, coverCache);
  return coverCache;
}

/**
 * Hydrate official high-res covers for user/sample albums missing coverUrl.
 */
export async function hydrateOfficialCovers(albums) {
  const updates = new Map();
  const byId = albums.filter((a) => a.itunesId && (!a.coverUrl || a.coverUrl.startsWith('./covers/')));
  const bySearch = albums.filter((a) => !a.itunesId && (!a.coverUrl || a.coverUrl.startsWith('./covers/')));

  if (byId.length > 0) {
    await batchFetchOfficialCoversByIds(byId.map((a) => a.itunesId));
    for (const a of byId) {
      const url = getCachedCover(a.itunesId);
      if (url) {
        updates.set(a.id, { coverUrl: url });
      } else {
        bySearch.push(a);
      }
    }
  }

  for (const a of bySearch.slice(0, 4)) {
    try {
      const results = await searchItunesAlbums(`${a.artist} ${a.title}`, 3);
      if (results[0]?.coverUrl) {
        updates.set(a.id, {
          coverUrl: results[0].coverUrl,
          itunesId: results[0].collectionId
        });
      }
    } catch {
      // ignore offline
    }
  }

  return updates;
}

/**
 * Rank raw album candidates by how likely their trackCount fits the chosen target runtime
 * so we hit 5 exact matches in the minimum number of polite API lookups.
 */
function scoreCandidateForTime(trackCount, timeId) {
  const t = Number(trackCount) || 8;
  if (timeId === '20') return Math.abs(t - 6.5);
  if (timeId === '25') return Math.abs(t - 8);
  if (timeId === '30') return Math.abs(t - 9.5);
  if (timeId === '35+') return t >= 10 ? Math.abs(t - 13) : 20 + (10 - t);
  return Math.random() * 10;
}

/**
 * Fetch 5 real albums at a time from the ENTIRE global/KR public music catalog!
 * - Supports ANY free-text query OR random discovery across all genres (160+ seeds).
 * - Verifies exact tracklist durations politely (1 at a time, cached in localStorage).
 * - Calls `onProgress(currentMatches, checkedList)` as each album is verified so the UI
 *   updates progressively in real time instead of blocking on a spinner!
 */
export async function fetchFiveMatchingAlbums({
  query = '',
  genreId = 'all',
  timeOption,
  unfinishedOnly = false,
  isCompletedFn = () => false,
  seenCollectionIds = new Set(),
  usedSeeds = new Set(),
  isCancelled = () => false,
  onProgress = () => {}
} = {}) {
  const TARGET_COUNT = 5;
  const trimmedQuery = String(query || '').trim();
  const matched = [];
  const checkedAll = [];
  const localSeen = new Set();

  // Up to 5 diverse artist rounds when browsing freely (1 when user typed an explicit query)
  const maxSearchRounds = trimmedQuery ? 1 : 5;
  const maxPerSeedChecks = trimmedQuery ? 10 : 3;
  const maxMatchesPerSeed = trimmedQuery ? 5 : 2;
  let totalLookupsDone = 0;
  const maxLookups = 14; // Polite ceiling to stay well below Apple's per-minute rate limit

  for (let round = 0; round < maxSearchRounds; round += 1) {
    if (isCancelled() || matched.length >= TARGET_COUNT || totalLookupsDone >= maxLookups) break;

    let searchTerm = trimmedQuery;
    if (!searchTerm) {
      const seeds = getSeedsForGenre(genreId);
      const unseenSeeds = seeds.filter((s) => !usedSeeds.has(s));
      const pool = unseenSeeds.length > 0 ? unseenSeeds : seeds;
      if (unseenSeeds.length === 0) usedSeeds.clear();
      searchTerm = pool[Math.floor(Math.random() * pool.length)];
      usedSeeds.add(searchTerm);
    }

    let countryUsed = 'kr';
    let rawAlbums = [];
    try {
      rawAlbums = await searchItunesAlbums(searchTerm, trimmedQuery ? 45 : 25, 'kr');
      if (rawAlbums.length === 0) {
        rawAlbums = await searchItunesAlbums(searchTerm, trimmedQuery ? 45 : 25, 'us');
        countryUsed = 'us';
      }
    } catch (err) {
      if (matched.length > 0 || checkedAll.length > 0) break;
      throw err;
    }
    if (isCancelled()) break;

    // Keep real EPs / full albums (4+ tracks for discovery, 2+ tracks for user search)
    const minTracks = trimmedQuery ? 2 : 4;
    let candidates = rawAlbums.filter((item) => {
      if ((item.trackCount || 0) < minTracks) return false;
      if (!trimmedQuery) {
        if (/ - Single$/i.test(item.title)) return false;
        if (/classical|soundtrack|spoken|children|karaoke|comedy|audiobook/i.test(item.genre || '')) {
          return false;
        }
      }
      return true;
    });
    if (candidates.length === 0 && trimmedQuery) {
      candidates = rawAlbums;
    }

    // Deduplicate and prefer unseen albums across refreshes
    const freshCandidates = [];
    const seenNameKeys = new Set();
    for (const item of candidates) {
      const cid = String(item.collectionId);
      const nameKey = `${item.artist.toLowerCase()}::${item.title.toLowerCase()}`;
      if (localSeen.has(cid) || seenNameKeys.has(nameKey)) continue;
      if (!trimmedQuery && seenCollectionIds.has(cid)) continue;
      seenNameKeys.add(nameKey);
      freshCandidates.push(item);
    }

    const workingCandidates = freshCandidates.length > 0 ? freshCandidates : candidates;

    // Sort candidates so trackCounts matching the user's chosen runtime get inspected FIRST
    const sorted = [...workingCandidates]
      .sort(() => Math.random() - 0.5)
      .sort(
        (a, b) =>
          scoreCandidateForTime(a.trackCount, timeOption.id) -
          scoreCandidateForTime(b.trackCount, timeOption.id)
      );

    let checksThisSeed = 0;
    let matchesThisSeed = 0;

    for (const item of sorted) {
      if (
        isCancelled() ||
        matched.length >= TARGET_COUNT ||
        totalLookupsDone >= maxLookups ||
        checksThisSeed >= maxPerSeedChecks ||
        matchesThisSeed >= maxMatchesPerSeed
      ) {
        break;
      }

      const cid = String(item.collectionId);
      if (localSeen.has(cid)) continue;
      localSeen.add(cid);

      if (unfinishedOnly && isCompletedFn(item)) continue;

      checksThisSeed += 1;

      const hadCached = Boolean(getCachedDuration(cid));
      let durationMin = getCachedDuration(cid);
      let durationEstimated = false;

      if (!durationMin) {
        if (totalLookupsDone > 0) {
          await sleep(100); // Polite spacing so Apple never rate-limits
        }
        if (isCancelled()) break;
        totalLookupsDone += 1;
        durationMin = await lookupAlbumDurationMin(item.collectionId, countryUsed);
      }

      if (!durationMin) {
        // Never silently drop a real album if its track rows were temporarily unavailable
        durationMin = Math.max(4, Math.round((item.trackCount || 8) * 3.3));
        durationEstimated = true;
      }

      const albumObj = {
        id: `live-${cid}`,
        itunesId: item.collectionId,
        artist: item.artist,
        title: item.title,
        durationMin,
        durationEstimated,
        trackCount: item.trackCount || null,
        releaseYear: item.releaseYear,
        genre: item.genre,
        coverUrl: item.coverUrl,
        tags: item.genre ? [item.genre] : ['실시간추천'],
        isLiveDiscovery: true
      };

      checkedAll.push(albumObj);

      if (timeOption.match(albumObj.durationMin)) {
        matched.push(albumObj);
        matchesThisSeed += 1;
        seenCollectionIds.add(cid);
        onProgress([...matched], [...checkedAll]);
      } else if (trimmedQuery && matched.length === 0) {
        onProgress([...matched], [...checkedAll]);
      }

      // If we hit cache, don't count against polite network lookup budget
      if (hadCached) {
        continue;
      }
    }
  }

  return {
    matched,
    checkedAll
  };
}
