import { resolveCoverSrc } from '../store.js';
import {
  buildSpotifySearchUrl,
  DEFAULT_MOOD_TAGS,
  escapeHtml,
  TIME_FILTER_OPTIONS
} from '../utils/format.js';

/**
 * Tab 1: 매칭 (오늘 뛸 앨범 고르기)
 * - Target runtime chips: 20분 / 25분 / 30분 / 35분+ / 전체 (±5분)
 * - Mood tag filter strip + '미완주 앨범만 보기' toggle
 * - Random recommendation button
 * - Featured card with 'Spotify에서 검색' & '오늘 이 앨범으로 완주 기록하기'
 */
export function renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast }) {
  const allAlbums = store.getAlbums();
  const timeOption =
    TIME_FILTER_OPTIONS.find((opt) => opt.id === state.matchTime) || TIME_FILTER_OPTIONS[2];

  // Collect mood tags from user's library first, then preset defaults
  const availableMoods = [...new Set([...store.getAllMoodTags(), ...DEFAULT_MOOD_TAGS])];

  // Filter albums
  const matches = allAlbums.filter((album) => {
    if (!timeOption.match(album.durationMin)) return false;
    if (state.matchUnfinishedOnly && album.status !== 'planned') return false;
    if (state.matchMood && !(album.tags || []).includes(state.matchMood)) return false;
    return true;
  });

  // Ensure selectedAlbumId stays within current match pool
  let selected = matches.find((a) => a.id === state.matchSelectedId) || matches[0] || null;
  state.matchSelectedId = selected ? selected.id : null;

  const isPulsing = Boolean(state.matchPulse);
  state.matchPulse = false;

  const renderHero = (album) => {
    const cover = resolveCoverSrc(album);
    const spotifyUrl = buildSpotifySearchUrl(album.artist, album.title);
    const isCompleted = album.status === 'completed';

    return `
      <article class="surface-card match-hero ${isPulsing ? 'is-pulsing' : ''}" aria-label="선택된 추천 앨범">
        <div class="match-hero-top">
          <button
            type="button"
            class="cover-frame"
            id="btn-hero-detail"
            data-album-id="${escapeHtml(album.id)}"
            aria-label="${escapeHtml(album.title)} 상세 보기"
          >
            <img
              src="${escapeHtml(cover)}"
              alt="${escapeHtml(album.title)} 커버"
              data-fallback-title="${escapeHtml(album.title)}"
              data-fallback-artist="${escapeHtml(album.artist)}"
              data-fallback-palette="${escapeHtml(album.coverPalette || 'ember')}"
            />
          </button>
          <div class="match-hero-info">
            <div class="match-hero-badges">
              <span class="runtime-pill">${album.durationMin}분</span>
              <span class="status-badge ${isCompleted ? 'status-badge--completed' : 'status-badge--planned'}">
                ${isCompleted ? '완주 완료' : '뛸 예정'}
              </span>
            </div>
            <h2 class="match-hero-title">${escapeHtml(album.title)}</h2>
            <p class="match-hero-artist">${escapeHtml(album.artist)}</p>
            ${
              (album.tags || []).length > 0
                ? `<div class="match-hero-tags">
                     ${album.tags.slice(0, 4).map((t) => `<span class="tag-pill">#${escapeHtml(t)}</span>`).join('')}
                   </div>`
                : ''
            }
          </div>
        </div>

        <div class="match-hero-actions">
          <button
            id="btn-match-complete"
            type="button"
            class="btn btn--primary btn--full"
            data-complete-id="${escapeHtml(album.id)}"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            오늘 이 앨범으로 완주 기록하기
          </button>

          <a
            id="btn-match-spotify"
            class="btn btn--secondary btn--full"
            href="${escapeHtml(spotifyUrl)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span class="spotify-dot" aria-hidden="true"></span>
            Spotify에서 검색
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
              <polyline points="15 3 21 3 21 9"/>
              <line x1="10" y1="14" x2="21" y2="3"/>
            </svg>
          </a>
        </div>
      </article>
    `;
  };

  container.innerHTML = `
    <div class="view-stack">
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

      <!-- Mood Tag Filter -->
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

        <button
          id="btn-random-pick"
          type="button"
          class="btn-random"
          ${matches.length === 0 ? 'disabled' : ''}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/>
            <polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>
            <line x1="4" y1="4" x2="9" y2="9"/>
          </svg>
          랜덤 추천
        </button>
      </div>

      <!-- Matched Results -->
      ${
        selected
          ? `
            <section aria-label="매칭 결과">
              <div class="section-header">
                <h2 class="section-label">오늘의 매칭</h2>
                <span class="section-meta">${matches.length}장 일치</span>
              </div>
              ${renderHero(selected)}
            </section>

            ${
              matches.length > 1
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
                          return `
                            <button
                              type="button"
                              class="candidate-row ${isCurrent ? 'is-selected' : ''}"
                              data-select-id="${escapeHtml(album.id)}"
                            >
                              <div class="cover-frame">
                                <img
                                  src="${escapeHtml(cover)}"
                                  alt="${escapeHtml(album.title)} 커버"
                                  loading="lazy"
                                  data-fallback-title="${escapeHtml(album.title)}"
                                  data-fallback-artist="${escapeHtml(album.artist)}"
                                  data-fallback-palette="${escapeHtml(album.coverPalette || 'ember')}"
                                />
                              </div>
                              <div class="candidate-info">
                                <div class="candidate-title">${escapeHtml(album.title)}</div>
                                <div class="candidate-artist">${escapeHtml(album.artist)}</div>
                              </div>
                              <div class="candidate-right">
                                <span class="candidate-time">${album.durationMin}분</span>
                                <span class="status-badge ${album.status === 'completed' ? 'status-badge--completed' : 'status-badge--planned'}">
                                  ${album.status === 'completed' ? '완주' : '예정'}
                                </span>
                              </div>
                            </button>
                          `;
                        })
                        .join('')}
                    </div>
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
              <p class="empty-title">조건에 맞는 앨범이 없습니다</p>
              <p class="empty-desc">러닝타임 범위를 넓히거나 무드·미완주 필터를 조정해보세요.</p>
              <button id="btn-reset-match-filters" type="button" class="btn btn--secondary btn--compact">필터 전체 초기화</button>
            </div>
          `
      }
    </div>
  `;

  // Bind runtime chip clicks
  container.querySelectorAll('[data-time]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.matchTime = btn.dataset.time;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  });

  // Bind mood tag clicks
  container.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mood = btn.dataset.mood;
      state.matchMood = state.matchMood === mood ? '' : mood;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  });

  const clearMoodBtn = container.querySelector('#btn-clear-mood');
  if (clearMoodBtn) {
    clearMoodBtn.addEventListener('click', () => {
      state.matchMood = '';
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  }

  // Unfinished-only toggle
  const unfinishedToggle = container.querySelector('#toggle-unfinished-only');
  if (unfinishedToggle) {
    unfinishedToggle.addEventListener('click', () => {
      state.matchUnfinishedOnly = !state.matchUnfinishedOnly;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  }

  // Random recommendation
  const randomBtn = container.querySelector('#btn-random-pick');
  if (randomBtn) {
    randomBtn.addEventListener('click', () => {
      if (matches.length === 0) return;
      if (matches.length === 1) {
        state.matchPulse = true;
        renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
        onShowToast('조건에 맞는 유일한 앨범입니다.');
        return;
      }
      const others = matches.filter((a) => a.id !== state.matchSelectedId);
      const picked = others[Math.floor(Math.random() * others.length)];
      state.matchSelectedId = picked.id;
      state.matchPulse = true;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
      onShowToast(`추천: ${picked.artist} — ${picked.title}`);
    });
  }

  // Select from candidate list
  container.querySelectorAll('[data-select-id]').forEach((row) => {
    row.addEventListener('click', () => {
      state.matchSelectedId = row.dataset.selectId;
      state.matchPulse = true;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  });

  // Hero cover opens detail sheet
  const heroDetailBtn = container.querySelector('#btn-hero-detail');
  if (heroDetailBtn) {
    heroDetailBtn.addEventListener('click', () => {
      onOpenDetail(heroDetailBtn.dataset.albumId);
    });
  }

  // Quick complete button
  const completeBtn = container.querySelector('#btn-match-complete');
  if (completeBtn) {
    completeBtn.addEventListener('click', () => {
      onOpenComplete(completeBtn.dataset.completeId);
    });
  }

  // Reset filters from empty state
  const resetBtn = container.querySelector('#btn-reset-match-filters');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.matchTime = 'all';
      state.matchMood = '';
      state.matchUnfinishedOnly = false;
      renderMatchView(container, { store, state, onOpenComplete, onOpenDetail, onShowToast });
    });
  }
}
