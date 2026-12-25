import { createSampleAlbums } from './data/sampleAlbums.js';
import { generateCoverDataUrl, pickDeterministicPaletteId } from './utils/coverGenerator.js';
import { generateId, getTodayISO } from './utils/format.js';

const STORAGE_KEYS = {
  ALBUMS: 'album_run_v1_albums',
  THEME: 'album_run_v1_theme',
  VIEW_MODE: 'album_run_v1_view_mode'
};

function sanitizeAlbum(raw) {
  const artist = String(raw?.artist || '').trim();
  const title = String(raw?.title || '').trim();
  const durationMin = Math.max(1, Math.min(300, Math.round(Number(raw?.durationMin) || 30)));
  const status = raw?.status === 'completed' ? 'completed' : 'planned';
  const tags = Array.isArray(raw?.tags)
    ? [...new Set(raw.tags.map((t) => String(t).trim()).filter(Boolean))].slice(0, 10)
    : [];
  const coverPalette = raw?.coverPalette || pickDeterministicPaletteId(`${artist}-${title}`);
  const coverUrl = String(raw?.coverUrl || '').trim();

  const parsedDist = raw?.distanceKm !== '' && raw?.distanceKm !== null && raw?.distanceKm !== undefined
    ? Number(raw.distanceKm)
    : null;
  const distanceKm = status === 'completed' && Number.isFinite(parsedDist) && parsedDist > 0
    ? Math.round(parsedDist * 100) / 100
    : null;

  const runDate = status === 'completed'
    ? (String(raw?.runDate || '').trim() || getTodayISO())
    : '';
  const note = status === 'completed' ? String(raw?.note || '').trim() : '';

  return {
    id: String(raw?.id || generateId()),
    artist,
    title,
    durationMin,
    status,
    tags,
    coverUrl,
    coverPalette,
    runDate,
    distanceKm,
    note,
    createdAt: Number(raw?.createdAt) || Date.now()
  };
}

export function resolveCoverSrc(album) {
  if (album?.coverUrl && album.coverUrl.trim()) {
    return album.coverUrl.trim();
  }
  return generateCoverDataUrl({
    title: album?.title,
    artist: album?.artist,
    paletteId: album?.coverPalette || 'ember'
  });
}

class AlbumStore {
  constructor() {
    this.albums = this._loadAlbums();
    this.theme = this._loadTheme();
    this.archiveViewMode = this._loadViewMode();
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    for (const fn of this.listeners) fn();
  }

  _loadAlbums() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ALBUMS);
      if (raw === null) {
        const seeded = createSampleAlbums();
        this._persistAlbums(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        const seeded = createSampleAlbums();
        this._persistAlbums(seeded);
        return seeded;
      }
      return parsed.map(sanitizeAlbum);
    } catch {
      return createSampleAlbums();
    }
  }

  _persistAlbums(list) {
    try {
      localStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(list));
    } catch {
      // Ignore quota errors cleanly
    }
  }

  _loadTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  }

  _loadViewMode() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.VIEW_MODE);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  }

  getAlbums() {
    return this.albums;
  }

  getAlbumById(id) {
    return this.albums.find((a) => a.id === id) || null;
  }

  getTheme() {
    return this.theme;
  }

  setTheme(theme) {
    this.theme = theme === 'light' ? 'light' : 'dark';
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, this.theme);
    } catch {
      // ignore
    }
    this._emit();
  }

  toggleTheme() {
    this.setTheme(this.theme === 'dark' ? 'light' : 'dark');
  }

  getArchiveViewMode() {
    return this.archiveViewMode;
  }

  toggleArchiveViewMode() {
    this.archiveViewMode = this.archiveViewMode === 'grid' ? 'list' : 'grid';
    try {
      localStorage.setItem(STORAGE_KEYS.VIEW_MODE, this.archiveViewMode);
    } catch {
      // ignore
    }
    this._emit();
  }

  addAlbum(input) {
    const album = sanitizeAlbum({ ...input, id: generateId(), createdAt: Date.now() });
    this.albums = [album, ...this.albums];
    this._persistAlbums(this.albums);
    this._emit();
    return album;
  }

  updateAlbum(id, patch) {
    const existing = this.getAlbumById(id);
    if (!existing) return null;
    const updated = sanitizeAlbum({ ...existing, ...patch, id: existing.id, createdAt: existing.createdAt });
    this.albums = this.albums.map((a) => (a.id === id ? updated : a));
    this._persistAlbums(this.albums);
    this._emit();
    return updated;
  }

  markCompleted(id, { runDate, distanceKm, note }) {
    return this.updateAlbum(id, {
      status: 'completed',
      runDate: runDate || getTodayISO(),
      distanceKm,
      note
    });
  }

  deleteAlbum(id) {
    this.albums = this.albums.filter((a) => a.id !== id);
    this._persistAlbums(this.albums);
    this._emit();
  }

  resetToSamples() {
    this.albums = createSampleAlbums();
    this._persistAlbums(this.albums);
    this._emit();
  }

  getSummaryStats() {
    const completed = this.albums.filter((a) => a.status === 'completed');
    const now = new Date();
    const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const thisMonthCount = completed.filter(
      (a) => a.runDate && a.runDate.startsWith(currentYM)
    ).length;

    const totalDistance = completed.reduce(
      (sum, a) => sum + (Number.isFinite(a.distanceKm) ? a.distanceKm : 0),
      0
    );

    return {
      completedCount: completed.length,
      plannedCount: this.albums.length - completed.length,
      thisMonthCount,
      totalDistanceKm: Math.round(totalDistance * 10) / 10
    };
  }

  getAllMoodTags() {
    const set = new Set();
    for (const album of this.albums) {
      for (const tag of album.tags || []) {
        set.add(tag);
      }
    }
    return [...set];
  }

  exportBackupJson() {
    const payload = {
      app: 'ALBUM RUN',
      version: 1,
      exportedAt: new Date().toISOString(),
      albums: this.albums
    };
    return JSON.stringify(payload, null, 2);
  }

  importBackupJson(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error('올바른 JSON 파일 형식이 아닙니다.');
    }

    const list = Array.isArray(parsed) ? parsed : parsed?.albums;
    if (!Array.isArray(list)) {
      throw new Error('ALBUM RUN 백업 데이터(albums 배열)를 찾을 수 없습니다.');
    }

    const valid = list
      .filter((item) => item && (item.artist || item.title))
      .map(sanitizeAlbum);

    if (valid.length === 0 && list.length > 0) {
      throw new Error('유효한 앨범 항목이 없습니다.');
    }

    this.albums = valid;
    this._persistAlbums(this.albums);
    this._emit();
    return valid.length;
  }
}

export const store = new AlbumStore();
