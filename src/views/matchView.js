import { resolveCoverSrc } from '../store.js';
import {
  buildSpotifySearchUrl,
  DEFAULT_MOOD_TAGS,
  escapeHtml,
  TIME_FILTER_OPTIONS
} from '../utils/format.js';
import { DISCOVER_GENRES, discoverLiveAlbums } from '../utils/itunes.js';

/**
 * Tab 1: 매칭 (오늘 뛸 앨범 고르기)
 * - Mode 1 ('discover'): Real-time all-music discovery across global/KR public catalog
 *   with exact tracklist runtime calculation, real official album covers, Spotify launch,
 *   and 1-tap save / complete to personal archive.
 * - Mode 2 ('shelf'): Filter & match inside user's personal 진열장 archive.
 */
export function renderMatchView(
  container,
  { store, state, onOpenComplete, onOpenDetail, onShowToast }
) {
  const source = state.matchSource === 'shelf' ? 'shelf' : 'discover';
  const timeOption =
    TIME_FILTER_OPTIONS.find((opt) => opt.id === state.matchTime) || TIME_FILTER_OPTIONS[2];

  const triggerLiveDiscovery = async ({ append = false } = {}) => {
    const token = (state.discoverReqToken || 0) + 1;
    state.discoverReqToken = token;
    state.discoverLoading = true;
    state.discoverError = '';
    if (!append) {
      state.discoverPool = [];
      state.matchSelectedId = null;
    }
    renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });

    try {
      const { albums, usedSeeds } = await discoverLiveAlbums({
        query: state.discoverQuery,
        genreId: state.discoverGenre,
        recentSeeds: state.discoverRecentSeeds
      });

      if (state.discoverReqToken !== token) return;

      for (const s of usedSeeds) state.discoverRecentSeeds.add(s);
      if (state.discoverRecentSeeds.size > 16) state.discoverRecentSeeds.clear();

      if (append) {
        const existingIds = new Set(state.discoverPool.map((a) => a.id));
        const fresh = albums.filter((a) => !existingIds.has(a.id));
        state.discoverPool = [...state.discoverPool, ...fresh];
        if (fresh.length === 0 && albums.length === 0) {
          onShowToast('더 이상 새로운 앨범이 없습니다. 다른 키워드나 장르를 선택해보세요.');
        } else if (fresh.length > 0) {
          onShowToast(`실제 앨범 ${fresh.length}장을 추가로 불러왔습니다.`);
        }
      } else {
        state.discoverPool = albums;
        state.discoverLoadedOnce = true;
      }

      state.discoverLoading = false;
      state.discoverError = '';
    } catch {
      if (state.discoverReqToken !== token) return;
      state.discoverLoading = false;
      state.discoverLoadedOnce = true;
      state.discoverError =
        '음원 DB에 연결할 수 없습니다. 인터넷 연결을 확인하거나 "내 진열장" 매칭을 이용해보세요.';
    }

    renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
  };

  // Auto-load live real albums the first time user enters Discover mode
  if (source === 'discover' && !state.discoverLoadedOnce && !state.discoverLoading) {
    triggerLiveDiscovery({ append: false });
    return;
  }

  // Compute filtered list for active source
  let matches = [];
  if (source === 'discover') {
    matches = (state.discoverPool || []).filter((album) => {
      if (!timeOption.match(album.durationMin)) return false;
      if (state.matchUnfinishedOnly) {
        const existing = store.findExistingMatch(album);
        if (existing && existing.status === 'completed') return false;
      }
      return true;
    });
  } else {
    matches = store.getAlbums().filter((album) => {
      if (!timeOption.match(album.durationMin)) return false;
      if (state.matchUnfinishedOnly && album.status !== 'planned') return false;
      if (state.matchMood && !(album.tags || []).includes(state.matchMood)) return false;
      return true;
    });
  }

  let selected = matches.find((a) => a.id === state.matchSelectedId) || matches[0] || null;
  state.matchSelectedId = selected ? selected.id : null;

  const isPulsing = Boolean(state.matchPulse);
  state.matchPulse = false;

  const availableMoods = [...new Set([...store.getAllMoodTags(), ...DEFAULT_MOOD_TAGS])];

  const renderHero = (album) => {
    const cover = resolveCoverSrc(album);
    const spotifyUrl = buildSpotifySearchUrl(album.artist, album.title);
    const existingInShelf = album.isLiveDiscovery ? store.findExistingMatch(album) : album;
    const isCompleted = existingInShelf?.status === 'completed';
    const isSaved = Boolean(existingInShelf);
    const subMetaParts = [
      album.trackCount ? `${album.trackCount}곡` : null,
      album.releaseYear || null
    ].filter(Boolean);

    return `
      <article class="surface-card match-hero ${isPulsing ? 'is-pulsing' : ''}" aria-label="선택된 추천 앨범">
        <div class="match-hero-top">
          <button
            type="button"
            class="cover-frame"
            id="btn-hero-detail"
            data-hero-action="${isSaved ? 'detail' : 'none'}"
            data-album-id="${escapeHtml(existingInShelf ? existingInShelf.id : album.id)}"
            aria-label="${escapeHtml(album.title)} 커버"
          >
            <img
              src="${escapeHtml(cover)}"
              alt="${escapeHtml(album.title)} 공식 앨범 표지"
              data-fallback-title="${escapeHtml(album.title)}"
              data-fallback-artist="${escapeHtml(album.artist)}"
              data-fallback-palette="${escapeHtml(album.coverPalette || 'ember')}"
            />
          </button>
          <div class="match-hero-info">
            <div class="match-hero-badges">
              <span class="runtime-pill">${album.durationMin}분</span>
              ${
                isCompleted
                  ? `<span class="status-badge status-badge--completed">완주 완료</span>`
                  : isSaved
                    ? `<span class="status-badge status-badge--planned">진열장 담김</span>`
                    : `<span class="status-badge status-badge--planned">${escapeHtml(subMetaParts.join(' · ') || '실시간 추천')}</span>`
              }
            </div>
            <h2 class="match-hero-title">${escapeHtml(album.title)}</h2>
            <p class="match-hero-artist">${escapeHtml(album.artist)}</p>
            ${
              subMetaParts.length > 0 && isSaved
                ? `<span class="section-meta">${escapeHtml(subMetaParts.join(' · '))}</span>`
                : ''
            }
            ${
              (album.tags || []).length > 0
                ? `<div class="match-hero-tags">
                     ${album.tags.slice(0, 3).map((t) => `<span class="tag-pill">#${escapeHtml(t)}</span>`).join('')}
                   </div>`
                : ''
            }
          </div>
        </div>

        <div class="match-hero-actions">
          <a
            id="btn-match-spotify"
            class="btn btn--primary btn--full"
            href="${escapeHtml(spotifyUrl)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span class="spotify-dot" aria-hidden="true"></span>
            Spotify에서 듣기
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
              <polyline points="15 3 21 3 21 9"/>
              <line x1="10" y1="14" x2="21" y2="3"/>
            </svg>
          </a>

          <button
            id="btn-match-complete"
            type="button"
            class="btn btn--secondary btn--full"
            data-complete-hero="true"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            오늘 이 앨범으로 완주 기록하기
          </button>

          ${
            album.isLiveDiscovery
              ? isSaved
                ? `<button id="btn-hero-open-saved" type="button" class="btn btn--ghost btn--full" data-open-saved-id="${escapeHtml(existingInShelf.id)}">내 진열장에서 보기 ✓</button>`
                : `<button id="btn-hero-save-planned" type="button" class="btn btn--ghost btn--full">+ 내 진열장에 담기 (뛸 예정)</button>`
              : ''
          }
        </div>
      </article>
    `;
  };

  const discoverTotal = (state.discoverPool || []).length;

  container.innerHTML = `
    <div class="view-stack">
      <!-- Source Switcher: All-Music Live Catalog vs Personal Shelf -->
      <div class="segmented-control" role="tablist" aria-label="매칭 대상 선택">
        <button
          id="match-src-discover"
          type="button"
          class="segment-btn ${source === 'discover' ? 'is-active' : ''}"
          role="tab"
          aria-selected="${source === 'discover'}"
          data-match-source="discover"
        >
          전체 음원 탐색
        </button>
        <button
          id="match-src-shelf"
          type="button"
          class="segment-btn ${source === 'shelf' ? 'is-active' : ''}"
          role="tab"
          aria-selected="${source === 'shelf'}"
          data-match-source="shelf"
        >
          내 진열장 <span class="segment-count">${store.getAlbums().length}</span>
        </button>
      </div>

      ${
        source === 'discover'
          ? `
            <!-- Free-Text All-Music Search Input -->
            <form id="discover-search-form" class="search-row" aria-label="아티스트 또는 장르 전체 검색">
              <input
                id="input-discover-query"
                type="search"
                class="field-input"
                placeholder="아티스트·장르 자유 검색 (예: 빈지노, 켄드릭, 락)"
                value="${escapeHtml(state.discoverQuery || '')}"
                autocomplete="off"
              />
              <button
                id="btn-discover-search"
                type="submit"
                class="btn btn--secondary"
                style="flex-shrink: 0; padding: 0 15px;"
                ${state.discoverLoading ? 'disabled' : ''}
              >
                ${state.discoverLoading ? '검색…' : '검색'}
              </button>
            </form>
          `
          : ''
      }

      <!-- Target Runtime Chips -->
      <section aria-label="목표 러닝타임 선택">
        <div class="section-header">
          <h2 class="section-label">목표 러닝타임</h2>
          <span class="section-meta">${escapeHtml(timeOption.rangeText)}</span>
        </div>
        <div class="time-chip-grid" role="radiogroup" aria-label="목표 러닝타임">
          ${TIME_FILTER_OPTIONS.map(
            (opt) => `
              <button
                id="time-chip-${escapeHtml(opt.id)}"
                type="button"
                class="time-chip ${state.matchTime === opt.id ? 'is-selected' : ''}"
                role="radio"
                aria-checked="${state.matchTime === opt.id}"
                data-time="${escapeHtml(opt.id)}"
              >
                ${escapeHtml(opt.label)}
              </button>
            `
          ).join('')}
        </div>
      </section>

      ${
        source === 'discover'
          ? `
            <!-- Genre / Mood Quick Discovery Strip -->
            <section aria-label="장르 및 무드 빠른 탐색">
              <div class="section-header">
                <h2 class="section-label">장르 · 무드 탐색</h2>
                ${
                  state.discoverQuery
                    ? `<button id="btn-clear-discover-query" type="button" class="section-meta" style="color: var(--accent-text); font-weight: 600;">검색어 지우기</button>`
                    : `<span class="section-meta">실제 발매 앨범 기준</span>`
                }
              </div>
              <div class="mood-scroll" role="group" aria-label="장르 탐색 목록">
                ${DISCOVER_GENRES.map(
                  (g) => `
                    <button
                      type="button"
                      class="mood-chip ${!state.discoverQuery && state.discoverGenre === g.id ? 'is-selected' : ''}"
                      data-discover-genre="${escapeHtml(g.id)}"
                    >
                      ${escapeHtml(g.label)}
                    </button>
                  `
                ).join('')}
              </div>
            </section>
          `
          : `
            <!-- Personal Mood Tag Filter -->
            <section aria-label="무드 태그 필터">
              <div class="section-header">
                <h2 class="section-label">무드 태그</h2>
                ${
                  state.matchMood
                    ? `<button id="btn-clear-mood" type="button" class="section-meta" style="color: var(--accent-text); font-weight: 600;">초기화</button>`
                    : `<span class="section-meta">선택 시 필터링</span>`
                }
              </div>
              <div class="mood-scroll" role="group" aria-label="무드 태그 목록">
                <button
                  type="button"
                  class="mood-chip ${!state.matchMood ? 'is-selected' : ''}"
                  data-mood=""
                >
                  전체
                </button>
                ${availableMoods
                  .map(
                    (tag) => `
                      <button
                        type="button"
                        class="mood-chip ${state.matchMood === tag ? 'is-selected' : ''}"
                        data-mood="${escapeHtml(tag)}"
                      >
                        #${escapeHtml(tag)}
                      </button>
                    `
                  )
                  .join('')}
              </div>
            </section>
          `
      }

      <!-- Unfinished Toggle + Random Recommendation -->
      <div class="match-controls-bar">
        <button
          id="toggle-unfinished-only"
          type="button"
          class="toggle-row"
          role="switch"
          aria-checked="${state.matchUnfinishedOnly}"
        >
          <span class="switch-track" aria-hidden="true">
            <span class="switch-thumb"></span>
          </span>
          <span class="toggle-label">미완주 앨범만 보기</span>
        </button>

        <div style="display: flex; gap: 6px; flex-shrink: 0;">
          <button
            id="btn-random-pick"
            type="button"
            class="btn-random"
            ${matches.length === 0 && source === 'shelf' ? 'disabled' : ''}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/>
              <polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>
              <line x1="4" y1="4" x2="9" y2="9"/>
            </svg>
            랜덤 추천
          </button>
        </div>
      </div>

      <!-- Loading / Error / Matched Results -->
      ${
        source === 'discover' && state.discoverLoading && matches.length === 0
          ? `
            <div class="surface-card empty-state">
              <div class="loading-spinner" aria-hidden="true"></div>
              <p class="empty-title">실제 앨범과 재생 시간을 불러오는 중…</p>
              <p class="empty-desc">각 앨범의 실제 트랙 길이를 합산해 정확한 러닝타임을 계산하고 있습니다.</p>
            </div>
          `
          : source === 'discover' && state.discoverError && matches.length === 0
            ? `
              <div class="surface-card empty-state">
                <p class="empty-title">실시간 음원 검색에 실패했습니다</p>
                <p class="empty-desc">${escapeHtml(state.discoverError)}</p>
                <div style="display: flex; gap: 8px; flex-wrap: wrap; justify-content: center;">
                  <button id="btn-discover-retry" type="button" class="btn btn--secondary btn--compact">다시 시도</button>
                  <button id="btn-switch-to-shelf" type="button" class="btn btn--ghost btn--compact">내 진열장에서 고르기</button>
                </div>
              </div>
            `
            : selected
              ? `
                <section aria-label="매칭 결과">
                  <div class="section-header">
                    <h2 class="section-label">오늘의 매칭</h2>
                    <span class="section-meta">${matches.length}장 일치${source === 'discover' && discoverTotal > matches.length ? ` (탐색 ${discoverTotal}장 중)` : ''}</span>
                  </div>
                  ${renderHero(selected)}
                </section>

                ${
                  matches.length > 1 || source === 'discover'
                    ? `
                      <section aria-label="조건에 맞는 다른 앨범">
                        <div class="section-header">
                          <h2 class="section-label">조건 일치 목록</h2>
                          <span class="section-meta">탭해서 선택</span>
                        </div>
                        <div class="candidate-list">
                          ${matches
                            .map((album) => {
                              const cover = resolveCoverSrc(album);
                              const isCurrent = album.id === selected.id;
                              const existing = album.isLiveDiscovery ? store.findExistingMatch(album) : album;
                              return `
                                <button
                                  type="button"
                                  class="candidate-row ${isCurrent ? 'is-selected' : ''}"
                                  data-select-id="${escapeHtml(album.id)}"
                                >
                                  <div class="cover-frame">
                                    <img
                                      src="${escapeHtml(cover)}"
                                      alt="${escapeHtml(album.title)} 공식 앨범 표지"
                                      loading="lazy"
                                      data-fallback-title="${escapeHtml(album.title)}"
                                      data-fallback-artist="${escapeHtml(album.artist)}"
                                      data-fallback-palette="${escapeHtml(album.coverPalette || 'ember')}"
                                    />
                                  </div>
                                  <div class="candidate-info">
                                    <div class="candidate-title">${escapeHtml(album.title)}</div>
                                    <div class="candidate-artist">${escapeHtml(album.artist)}${album.trackCount ? ` · ${album.trackCount}곡` : ''}</div>
                                  </div>
                                  <div class="candidate-right">
                                    <span class="candidate-time">${album.durationMin}분</span>
                                    ${
                                      existing
                                        ? `<span class="status-badge ${existing.status === 'completed' ? 'status-badge--completed' : 'status-badge--planned'}">${existing.status === 'completed' ? '완주' : '예정'}</span>`
                                        : album.releaseYear
                                          ? `<span class="section-meta">${escapeHtml(album.releaseYear)}</span>`
                                          : ''
                                    }
                                  </div>
                                </button>
                              `;
                            })
                            .join('')}
                        </div>

                        ${
                          source === 'discover' && !state.discoverQuery
                            ? `
                              <button
                                id="btn-discover-more"
                                type="button"
                                class="btn btn--secondary btn--full"
                                style="margin-top: 10px;"
                                ${state.discoverLoading ? 'disabled' : ''}
                              >
                                ${state.discoverLoading ? '새로운 앨범 불러오는 중…' : '다른 실제 앨범 더 불러오기'}
                              </button>
                            `
                            : ''
                        }
                      </section>
                    `
                    : ''
                }
              `
              : `
                <div class="surface-card empty-state">
                  <div class="empty-icon" aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                    </svg>
                  </div>
                  <p class="empty-title">${timeOption.label} 범위에 일치하는 앨범이 없습니다</p>
                  <p class="empty-desc">
                    ${
                      source === 'discover' && discoverTotal > 0
                        ? `검색된 ${discoverTotal}장 중 ${timeOption.rangeText} 앨범이 없습니다. 시간대를 '전체'로 보거나 다른 앨범을 더 불러와 보세요.`
                        : '러닝타임 범위를 넓히거나 다른 아티스트·장르를 검색해보세요.'
                    }
                  </p>
                  <div style="display: flex; gap: 8px; flex-wrap: wrap; justify-content: center;">
                    ${
                      source === 'discover' && !state.discoverQuery
                        ? `<button id="btn-empty-discover-more" type="button" class="btn btn--primary btn--compact">다른 앨범 더 찾기</button>`
                        : ''
                    }
                    <button id="btn-reset-match-filters" type="button" class="btn btn--secondary btn--compact">전체 시간으로 보기</button>
                  </div>
                </div>
              `
      }
    </div>
  `;

  // Source switchers
  container.querySelectorAll('[data-match-source]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.matchSource = btn.dataset.matchSource;
      state.matchSelectedId = null;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  });

  // Live Discover free-text search
  const queryInput = container.querySelector('#input-discover-query');
  queryInput?.addEventListener('input', (e) => {
    state.discoverQuery = e.target.value;
  });

  container.querySelector('#discover-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    triggerLiveDiscovery({ append: false });
  });

  container.querySelector('#btn-clear-discover-query')?.addEventListener('click', () => {
    state.discoverQuery = '';
    triggerLiveDiscovery({ append: false });
  });

  // Genre chips (Discover mode)
  container.querySelectorAll('[data-discover-genre]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.discoverGenre = btn.dataset.discoverGenre;
      state.discoverQuery = '';
      triggerLiveDiscovery({ append: false });
    });
  });

  // Runtime chips
  container.querySelectorAll('[data-time]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.matchTime = btn.dataset.time;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  });

  // Personal shelf mood chips
  container.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mood = btn.dataset.mood;
      state.matchMood = state.matchMood === mood ? '' : mood;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  });

  container.querySelector('#btn-clear-mood')?.addEventListener('click', () => {
    state.matchMood = '';
    renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
  });

  // Unfinished-only toggle
  container.querySelector('#toggle-unfinished-only')?.addEventListener('click', () => {
    state.matchUnfinishedOnly = !state.matchUnfinishedOnly;
    renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
  });

  // Random recommendation
  container.querySelector('#btn-random-pick')?.addEventListener('click', () => {
    if (matches.length === 0) {
      if (source === 'discover') {
        triggerLiveDiscovery({ append: true });
      }
      return;
    }
    if (matches.length === 1) {
      if (source === 'discover' && !state.discoverQuery) {
        triggerLiveDiscovery({ append: true });
        return;
      }
      state.matchPulse = true;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
      onShowToast('현재 조건에 맞는 유일한 앨범입니다.');
      return;
    }
    const others = matches.filter((a) => a.id !== state.matchSelectedId);
    const picked = others[Math.floor(Math.random() * others.length)];
    state.matchSelectedId = picked.id;
    state.matchPulse = true;
    renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    onShowToast(`추천: ${picked.artist} — ${picked.title} (${picked.durationMin}분)`);
  });

  // Select candidate row
  container.querySelectorAll('[data-select-id]').forEach((row) => {
    row.addEventListener('click', () => {
      state.matchSelectedId = row.dataset.selectId;
      state.matchPulse = true;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  });

  // Hero cover click -> detail if saved
  const heroDetailBtn = container.querySelector('#btn-hero-detail');
  if (heroDetailBtn && heroDetailBtn.dataset.heroAction === 'detail') {
    heroDetailBtn.addEventListener('click', () => {
      onOpenDetail(heroDetailBtn.dataset.albumId);
    });
  }

  // Hero "오늘 이 앨범으로 완주 기록하기"
  container.querySelector('#btn-match-complete')?.addEventListener('click', () => {
    if (!selected) return;
    if (selected.isLiveDiscovery) {
      const existing = store.findExistingMatch(selected);
      onOpenComplete(existing ? existing.id : selected);
    } else {
      onOpenComplete(selected.id);
    }
  });

  // Hero "+ 내 진열장에 담기 (뛸 예정)"
  container.querySelector('#btn-hero-save-planned')?.addEventListener('click', () => {
    if (!selected) return;
    const saved = store.addAlbum({
      itunesId: selected.itunesId,
      trackCount: selected.trackCount,
      releaseYear: selected.releaseYear,
      artist: selected.artist,
      title: selected.title,
      durationMin: selected.durationMin,
      status: 'planned',
      tags: selected.tags || ['힙합', '에너지'],
      coverUrl: selected.coverUrl || ''
    });
    onShowToast(`'${saved.title}' 앨범을 진열장(뛸 예정)에 담았습니다.`);
  });

  container.querySelector('#btn-hero-open-saved')?.addEventListener('click', (e) => {
    onOpenDetail(e.currentTarget.dataset.openSavedId);
  });

  // Load more / Retry / Reset
  container.querySelector('#btn-discover-more')?.addEventListener('click', () => {
    triggerLiveDiscovery({ append: true });
  });
  container.querySelector('#btn-empty-discover-more')?.addEventListener('click', () => {
    triggerLiveDiscovery({ append: true });
  });
  container.querySelector('#btn-discover-retry')?.addEventListener('click', () => {
    triggerLiveDiscovery({ append: false });
  });
  container.querySelector('#btn-switch-to-shelf')?.addEventListener('click', () => {
    state.matchSource = 'shelf';
    renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
  });
  container.querySelector('#btn-reset-match-filters')?.addEventListener('click', () => {
    state.matchTime = 'all';
    state.matchMood = '';
    state.matchUnfinishedOnly = false;
    renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
  });
}
