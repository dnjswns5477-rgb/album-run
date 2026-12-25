import { COVER_PALETTES, generateCoverDataUrl } from '../utils/coverGenerator.js';
import { DEFAULT_MOOD_TAGS, escapeHtml, getTodayISO } from '../utils/format.js';
import { lookupAlbumDurationMin, searchItunesAlbums } from '../utils/itunes.js';

export function createInitialAddDraft(defaultStatus = 'completed') {
  return {
    mode: 'search', // 'search' (default 3-tap flow) | 'selected' (picked from search) | 'manual' (offline/custom)
    query: '',
    searching: false,
    searchMessage: '',
    searchError: false,
    results: [],
    loadingDuration: false,
    showDurationEdit: false,
    itunesId: null,
    trackCount: null,
    releaseYear: '',
    coverMode: 'url', // 'url' | 'generated' (only exposed in manual mode)
    coverUrl: '',
    coverPalette: 'ember',
    status: defaultStatus === 'planned' ? 'planned' : 'completed',
    artist: '',
    title: '',
    durationMin: '30',
    tags: ['에너지', '힙합'],
    customTagInput: '',
    runDate: getTodayISO(),
    distanceKm: '',
    note: ''
  };
}

const QUICK_DISTANCES = ['3', '5', '7', '10'];
const QUICK_MINS = [20, 25, 30, 35, 40];

/**
 * Tab 3: 추가 (+ 버튼)
 * Streamlined 3-tap runner flow:
 * 1. Search real album (official cover + artist + title + exact tracklist runtime auto-filled)
 * 2. Pick album -> immediately enter distance (km) + one-line impression (or switch to 뛸 예정)
 * 3. Save straight to 진열장!
 * Manual / offline cover generator is cleanly tucked behind "직접 입력하기".
 */
export function renderAddView(container, { store, state, onAlbumSaved, onShowToast }) {
  if (!state.addDraft) {
    state.addDraft = createInitialAddDraft();
  }
  const draft = state.addDraft;

  const getPreviewSrc = () => {
    if (draft.coverMode === 'url' && draft.coverUrl.trim()) {
      return draft.coverUrl.trim();
    }
    return generateCoverDataUrl({
      title: draft.title || 'ALBUM RUN',
      artist: draft.artist || '아티스트',
      paletteId: draft.coverPalette
    });
  };

  const presetTags = [...new Set([...DEFAULT_MOOD_TAGS, ...draft.tags])];

  const renderCompletionInputs = () => `
    <div class="field-group">
      <label class="field-label" for="input-distance">달린 거리 (km)</label>
      <input
        id="input-distance"
        type="number"
        inputmode="decimal"
        step="0.1"
        min="0"
        max="200"
        class="field-input"
        placeholder="예: 5.2"
        value="${escapeHtml(draft.distanceKm)}"
      />
      <div class="quick-mins" aria-label="빠른 거리 선택">
        ${QUICK_DISTANCES.map(
          (km) => `
            <button
              type="button"
              class="mini-chip ${String(draft.distanceKm) === km ? 'is-selected' : ''}"
              data-quick-km="${km}"
            >
              ${km}km
            </button>
          `
        ).join('')}
      </div>
    </div>

    <div class="field-group">
      <label class="field-label" for="input-note">한 줄 감상 (라이너 노트)</label>
      <textarea
        id="input-note"
        class="field-textarea"
        placeholder="달리면서 좋았던 트랙이나 호흡, 느낌을 짧게 남겨보세요."
      >${escapeHtml(draft.note)}</textarea>
    </div>

    <div class="field-group">
      <label class="field-label" for="input-run-date">뛴 날짜</label>
      <input
        id="input-run-date"
        type="date"
        class="field-input"
        value="${escapeHtml(draft.runDate)}"
      />
    </div>
  `;

  // =========================================================================
  // VIEW 1: SEARCH-FIRST LANDING (Zero clutter!)
  // =========================================================================
  if (draft.mode === 'search') {
    container.innerHTML = `
      <div class="view-stack">
        <section class="surface-card search-panel" aria-label="앨범 검색해서 기록하기">
          <div class="section-header" style="margin-bottom: 0;">
            <h2 class="section-label">앨범 검색해서 바로 기록</h2>
            <span class="section-meta">공식 표지 · 재생시간 자동</span>
          </div>

          <form id="itunes-search-form" class="search-row">
            <input
              id="input-itunes-query"
              type="search"
              class="field-input"
              placeholder="방금 뛴 앨범·아티스트 검색 (예: 빈지노)"
              value="${escapeHtml(draft.query)}"
              autocomplete="off"
            />
            <button
              id="btn-itunes-search"
              type="submit"
              class="btn btn--primary"
              style="flex-shrink: 0; padding: 0 18px;"
              ${draft.searching ? 'disabled' : ''}
            >
              ${draft.searching ? '검색…' : '검색'}
            </button>
          </form>

          ${
            draft.searching
              ? `
                <div class="empty-state" style="padding: 24px 12px;">
                  <div class="loading-spinner" aria-hidden="true"></div>
                  <p class="empty-desc">공식 앨범 정보를 찾고 있습니다…</p>
                </div>
              `
              : draft.searchMessage
                ? `<div class="search-status ${draft.searchError ? 'is-error' : ''}">${escapeHtml(draft.searchMessage)}</div>`
                : `<p class="search-status" style="margin: 2px 0 0;">앨범을 검색해 고르면 <strong>공식 표지·재생시간</strong>이 바로 채워지고, 거리(km)와 한 줄 감상만 남기면 끝입니다.</p>`
          }

          ${
            draft.results.length > 0
              ? `
                <div class="itunes-results" style="max-height: 460px;" role="list" aria-label="검색된 앨범 목록">
                  ${draft.results
                    .map(
                      (item, idx) => `
                        <button
                          type="button"
                          class="itunes-item"
                          role="listitem"
                          data-itunes-index="${idx}"
                        >
                          <div class="cover-frame" style="width: 52px; height: 52px;">
                            <img
                              src="${escapeHtml(item.thumbUrl || item.coverUrl)}"
                              alt="${escapeHtml(item.title)} 공식 표지"
                              loading="lazy"
                              data-fallback-title="${escapeHtml(item.title)}"
                              data-fallback-artist="${escapeHtml(item.artist)}"
                              data-fallback-palette="asphalt"
                            />
                          </div>
                          <div class="itunes-meta">
                            <div class="itunes-title">${escapeHtml(item.title)}</div>
                            <div class="itunes-sub">
                              ${escapeHtml(item.artist)}${item.releaseYear ? ` · ${escapeHtml(item.releaseYear)}` : ''}${item.trackCount ? ` · ${item.trackCount}곡` : ''}
                            </div>
                          </div>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0;" aria-hidden="true">
                            <polyline points="9 18 15 12 9 6"/>
                          </svg>
                        </button>
                      `
                    )
                    .join('')}
                </div>
              `
              : ''
          }
        </section>

        <button id="btn-open-manual-add" type="button" class="btn btn--ghost btn--full">
          검색되지 않거나 오프라인인가요? 직접 입력하기
        </button>
      </div>
    `;
  }
  // =========================================================================
  // VIEW 2: ALBUM SELECTED -> IMMEDIATE DISTANCE & IMPRESSION ENTRY
  // =========================================================================
  else if (draft.mode === 'selected') {
    const metaSub = [
      draft.loadingDuration ? '재생시간 계산 중…' : `${draft.durationMin}분`,
      draft.trackCount ? `${draft.trackCount}곡` : null,
      draft.releaseYear || null
    ]
      .filter(Boolean)
      .join(' · ');

    container.innerHTML = `
      <div class="view-stack">
        <form id="add-album-form" class="surface-card form-card" novalidate>
          <!-- Selected Official Album Header -->
          <div class="selected-album-banner">
            <div class="cover-frame" style="width: 72px; height: 72px; border-radius: 9px;">
              <img
                id="add-cover-preview"
                src="${escapeHtml(getPreviewSrc())}"
                alt="${escapeHtml(draft.title)} 공식 앨범 표지"
                data-fallback-title="${escapeHtml(draft.title)}"
                data-fallback-artist="${escapeHtml(draft.artist)}"
                data-fallback-palette="${escapeHtml(draft.coverPalette)}"
              />
            </div>
            <div class="selected-album-info">
              <div class="selected-album-title">${escapeHtml(draft.title)}</div>
              <div class="selected-album-artist">${escapeHtml(draft.artist)}</div>
              <div class="selected-album-meta">
                <span id="selected-runtime-pill" class="runtime-pill">${escapeHtml(metaSub)}</span>
              </div>
            </div>
            <button id="btn-reselect-album" type="button" class="btn btn--ghost btn--compact" style="flex-shrink: 0; padding: 0 11px;">
              변경
            </button>
          </div>

          <!-- Status Segmented Control (Default: 완주 완료 so km & note appear immediately) -->
          <div class="segmented-control" role="radiogroup" aria-label="저장 상태">
            <button
              id="status-completed"
              type="button"
              class="segment-btn ${draft.status === 'completed' ? 'is-active' : ''}"
              data-status="completed"
            >
              완주 완료
            </button>
            <button
              id="status-planned"
              type="button"
              class="segment-btn ${draft.status === 'planned' ? 'is-active' : ''}"
              data-status="planned"
            >
              뛸 예정
            </button>
          </div>

          <!-- Immediate Distance & One-Line Impression when 완주 완료 -->
          ${draft.status === 'completed' ? renderCompletionInputs() : ''}

          <!-- Compact Mood Tags -->
          <div class="field-group">
            <span class="field-label">무드 태그 (선택)</span>
            <div class="tag-picker">
              ${presetTags
                .map(
                  (tag) => `
                    <button
                      type="button"
                      class="mini-chip ${draft.tags.includes(tag) ? 'is-selected' : ''}"
                      data-toggle-tag="${escapeHtml(tag)}"
                    >
                      #${escapeHtml(tag)}
                    </button>
                  `
                )
                .join('')}
            </div>
          </div>

          <!-- Optional Runtime Override (tucked cleanly unless tapped) -->
          ${
            draft.showDurationEdit
              ? `
                <div class="field-group">
                  <label class="field-label" for="input-duration">재생 시간 직접 조정 (분)</label>
                  <input
                    id="input-duration"
                    type="number"
                    inputmode="numeric"
                    min="1"
                    max="300"
                    class="field-input"
                    value="${escapeHtml(draft.durationMin)}"
                  />
                </div>
              `
              : `
                <button id="btn-toggle-duration-edit" type="button" class="btn btn--ghost btn--compact" style="align-self: flex-start; border: 0; padding: 0 4px; color: var(--text-tertiary);">
                  재생 시간 수정 (${escapeHtml(draft.durationMin)}분)
                </button>
              `
          }

          <button id="btn-submit-album" type="submit" class="btn btn--primary btn--full" style="min-height: 50px;">
            ${draft.status === 'completed' ? '완주 기록 저장하기' : '진열장에 담기 (뛸 예정)'}
          </button>
        </form>
      </div>
    `;
  }
  // =========================================================================
  // VIEW 3: MANUAL / OFFLINE FALLBACK FORM (Hidden unless explicitly opened)
  // =========================================================================
  else {
    container.innerHTML = `
      <div class="view-stack">
        <button id="btn-back-to-search" type="button" class="btn btn--ghost btn--full">
          ← 앨범 검색으로 돌아가기
        </button>

        <form id="add-album-form" class="surface-card form-card" novalidate>
          <div class="section-header" style="margin-bottom: -4px;">
            <h2 class="section-label">직접 입력 (오프라인 / 미등록 앨범)</h2>
          </div>

          <div class="field-group">
            <label class="field-label" for="input-artist">아티스트 *</label>
            <input
              id="input-artist"
              type="text"
              class="field-input"
              placeholder="예: 빈지노 (Beenzino)"
              value="${escapeHtml(draft.artist)}"
              required
            />
          </div>

          <div class="field-group">
            <label class="field-label" for="input-title">앨범명 *</label>
            <input
              id="input-title"
              type="text"
              class="field-input"
              placeholder="예: 2 4 : 2 6"
              value="${escapeHtml(draft.title)}"
              required
            />
          </div>

          <div class="field-group">
            <label class="field-label" for="input-duration">재생 시간 (분) *</label>
            <input
              id="input-duration"
              type="number"
              inputmode="numeric"
              min="1"
              max="300"
              class="field-input"
              placeholder="30"
              value="${escapeHtml(draft.durationMin)}"
              required
            />
            <div class="quick-mins">
              ${QUICK_MINS.map(
                (m) => `
                  <button
                    type="button"
                    class="mini-chip ${Number(draft.durationMin) === m ? 'is-selected' : ''}"
                    data-quick-min="${m}"
                  >
                    ${m}분
                  </button>
                `
              ).join('')}
            </div>
          </div>

          <!-- Cover Option (Image URL or Fallback Gradient) -->
          <div class="cover-editor-stack">
            <div class="cover-editor">
              <div class="cover-frame">
                <img
                  id="add-cover-preview"
                  src="${escapeHtml(getPreviewSrc())}"
                  alt="앨범 커버 미리보기"
                  data-fallback-title="${escapeHtml(draft.title || 'ALBUM RUN')}"
                  data-fallback-artist="${escapeHtml(draft.artist || '아티스트')}"
                  data-fallback-palette="${escapeHtml(draft.coverPalette)}"
                />
              </div>
              <div class="cover-editor-controls">
                <div class="mode-pills" role="tablist" aria-label="커버 이미지 방식">
                  <button
                    id="btn-cover-url"
                    type="button"
                    class="mode-pill ${draft.coverMode === 'url' ? 'is-active' : ''}"
                    data-cover-mode="url"
                  >
                    이미지 URL
                  </button>
                  <button
                    id="btn-cover-generated"
                    type="button"
                    class="mode-pill ${draft.coverMode === 'generated' ? 'is-active' : ''}"
                    data-cover-mode="generated"
                  >
                    단색/그라데이션
                  </button>
                </div>
                <span class="section-meta">${draft.coverMode === 'url' ? '공식 표지 이미지 주소를 붙여넣으세요' : '오프라인용 기본 커버 색상 선택'}</span>
              </div>
            </div>

            ${
              draft.coverMode === 'generated'
                ? `
                  <div class="palette-row" role="radiogroup" aria-label="기본 커버 색상">
                    ${COVER_PALETTES.map(
                      (p) => `
                        <button
                          type="button"
                          class="palette-swatch ${draft.coverPalette === p.id ? 'is-selected' : ''}"
                          style="background-image: linear-gradient(135deg, ${p.bg1}, ${p.bg2});"
                          aria-label="${escapeHtml(p.name)}"
                          title="${escapeHtml(p.name)}"
                          data-palette="${escapeHtml(p.id)}"
                        ></button>
                      `
                    ).join('')}
                  </div>
                `
                : `
                  <input
                    id="input-cover-url"
                    type="url"
                    class="field-input"
                    placeholder="https://... 이미지 URL"
                    value="${escapeHtml(draft.coverUrl)}"
                  />
                `
            }
          </div>

          <div class="field-group">
            <span class="field-label">상태</span>
            <div class="segmented-control" role="radiogroup" aria-label="앨범 상태">
              <button
                id="status-completed"
                type="button"
                class="segment-btn ${draft.status === 'completed' ? 'is-active' : ''}"
                data-status="completed"
              >
                완주 완료
              </button>
              <button
                id="status-planned"
                type="button"
                class="segment-btn ${draft.status === 'planned' ? 'is-active' : ''}"
                data-status="planned"
              >
                뛸 예정
              </button>
            </div>
          </div>

          ${draft.status === 'completed' ? renderCompletionInputs() : ''}

          <div class="field-group">
            <span class="field-label">무드 태그</span>
            <div class="tag-picker">
              ${presetTags
                .map(
                  (tag) => `
                    <button
                      type="button"
                      class="mini-chip ${draft.tags.includes(tag) ? 'is-selected' : ''}"
                      data-toggle-tag="${escapeHtml(tag)}"
                    >
                      #${escapeHtml(tag)}
                    </button>
                  `
                )
                .join('')}
            </div>
            <div class="custom-tag-row">
              <input
                id="input-custom-tag"
                type="text"
                class="field-input"
                placeholder="태그 직접 추가 (예: 야간러닝)"
                value="${escapeHtml(draft.customTagInput)}"
              />
              <button
                id="btn-add-tag"
                type="button"
                class="btn btn--secondary btn--compact"
                style="flex-shrink: 0;"
              >
                추가
              </button>
            </div>
          </div>

          <button id="btn-submit-album" type="submit" class="btn btn--primary btn--full" style="min-height: 50px;">
            ${draft.status === 'completed' ? '완주 기록 저장하기' : '진열장에 담기 (뛸 예정)'}
          </button>
        </form>
      </div>
    `;
  }

  // =========================================================================
  // EVENT BINDINGS
  // =========================================================================

  const refreshGeneratedPreview = () => {
    if (draft.coverMode !== 'generated') return;
    const img = container.querySelector('#add-cover-preview');
    if (img) img.src = getPreviewSrc();
  };

  // Search form (Mode: 'search')
  container.querySelector('#input-itunes-query')?.addEventListener('input', (e) => {
    draft.query = e.target.value;
  });

  container.querySelector('#itunes-search-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = draft.query.trim();
    if (!q) {
      onShowToast('검색할 아티스트나 앨범명을 입력해주세요.');
      return;
    }

    draft.searching = true;
    draft.searchError = false;
    draft.searchMessage = '';
    draft.results = [];
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });

    try {
      let results = await searchItunesAlbums(q, 24, 'kr');
      if (results.length === 0) {
        results = await searchItunesAlbums(q, 24, 'us');
      }
      // Prioritize full albums & EPs (4+ tracks, non-Single) over 1-track singles
      results = [...results].sort((a, b) => {
        const aIsAlbum = (a.trackCount || 0) >= 4 && !/ - Single$/i.test(a.title) ? 0 : 1;
        const bIsAlbum = (b.trackCount || 0) >= 4 && !/ - Single$/i.test(b.title) ? 0 : 1;
        return aIsAlbum - bIsAlbum;
      });
      draft.searching = false;
      draft.results = results;
      if (results.length === 0) {
        draft.searchMessage = '검색 결과가 없습니다. 다른 검색어를 입력하거나 아래 직접 입력을 사용해보세요.';
      } else {
        draft.searchMessage = `${results.length}개의 앨범을 찾았습니다. 앨범을 탭하면 바로 기록 화면으로 넘어갑니다.`;
      }
    } catch {
      draft.searching = false;
      draft.searchError = true;
      draft.results = [];
      draft.searchMessage = '오프라인이거나 검색 서버에 연결할 수 없습니다. 아래 직접 입력하기를 이용해보세요.';
    }
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });
  });

  // Select album from search results -> jump straight to clean selected log screen!
  container.querySelectorAll('[data-itunes-index]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.itunesIndex);
      const item = draft.results[idx];
      if (!item) return;

      draft.mode = 'selected';
      draft.itunesId = item.collectionId;
      draft.trackCount = item.trackCount || null;
      draft.releaseYear = item.releaseYear || '';
      draft.artist = item.artist;
      draft.title = item.title;
      draft.coverMode = item.coverUrl ? 'url' : 'generated';
      draft.coverUrl = item.coverUrl || '';
      draft.durationMin = String(Math.max(5, Math.round((item.trackCount || 9) * 3.3)));
      draft.loadingDuration = true;
      draft.showDurationEdit = false;

      renderAddView(container, { store, state, onAlbumSaved, onShowToast });

      // Fetch exact tracklist duration in 1 clean request and update in-place (preserves input focus!)
      const exactMin = await lookupAlbumDurationMin(item.collectionId);
      if (state.addDraft === draft && draft.mode === 'selected') {
        draft.loadingDuration = false;
        if (exactMin) draft.durationMin = String(exactMin);
        const pill = container.querySelector('#selected-runtime-pill');
        if (pill) {
          pill.textContent = [
            `${draft.durationMin}분`,
            draft.trackCount ? `${draft.trackCount}곡` : null,
            draft.releaseYear || null
          ]
            .filter(Boolean)
            .join(' · ');
        }
        const editToggle = container.querySelector('#btn-toggle-duration-edit');
        if (editToggle) {
          editToggle.textContent = `재생 시간 수정 (${draft.durationMin}분)`;
        }
        const durInput = container.querySelector('#input-duration');
        if (durInput && document.activeElement !== durInput) {
          durInput.value = draft.durationMin;
        }
      }
    });
  });

  // Mode transitions
  container.querySelector('#btn-open-manual-add')?.addEventListener('click', () => {
    draft.mode = 'manual';
    draft.coverMode = draft.coverUrl ? 'url' : 'generated';
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });
  });

  container.querySelector('#btn-back-to-search')?.addEventListener('click', () => {
    draft.mode = 'search';
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });
  });

  container.querySelector('#btn-reselect-album')?.addEventListener('click', () => {
    draft.mode = 'search';
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });
  });

  container.querySelector('#btn-toggle-duration-edit')?.addEventListener('click', () => {
    draft.showDurationEdit = true;
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });
  });

  // Cover controls (manual mode)
  container.querySelectorAll('[data-cover-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.coverMode = btn.dataset.coverMode;
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  container.querySelectorAll('[data-palette]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.coverPalette = btn.dataset.palette;
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  container.querySelector('#input-cover-url')?.addEventListener('input', (e) => {
    draft.coverUrl = e.target.value;
    const img = container.querySelector('#add-cover-preview');
    if (img) {
      delete img.dataset.fallbackApplied;
      img.src = getPreviewSrc();
    }
  });

  // Status toggle
  container.querySelectorAll('[data-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.status = btn.dataset.status;
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  // Text & numeric fields
  container.querySelector('#input-artist')?.addEventListener('input', (e) => {
    draft.artist = e.target.value;
    refreshGeneratedPreview();
  });

  container.querySelector('#input-title')?.addEventListener('input', (e) => {
    draft.title = e.target.value;
    refreshGeneratedPreview();
  });

  container.querySelector('#input-duration')?.addEventListener('input', (e) => {
    draft.durationMin = e.target.value;
    container.querySelectorAll('[data-quick-min]').forEach((chip) => {
      chip.classList.toggle('is-selected', Number(draft.durationMin) === Number(chip.dataset.quickMin));
    });
  });

  container.querySelectorAll('[data-quick-min]').forEach((chip) => {
    chip.addEventListener('click', () => {
      draft.durationMin = chip.dataset.quickMin;
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  // Quick distance chips (3km, 5km, 7km, 10km)
  container.querySelectorAll('[data-quick-km]').forEach((chip) => {
    chip.addEventListener('click', () => {
      draft.distanceKm = chip.dataset.quickKm;
      const distEl = container.querySelector('#input-distance');
      if (distEl) distEl.value = draft.distanceKm;
      container.querySelectorAll('[data-quick-km]').forEach((c) => {
        c.classList.toggle('is-selected', c.dataset.quickKm === draft.distanceKm);
      });
    });
  });

  // Mood tag toggles
  container.querySelectorAll('[data-toggle-tag]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const tag = chip.dataset.toggleTag;
      draft.tags = draft.tags.includes(tag)
        ? draft.tags.filter((t) => t !== tag)
        : [...draft.tags, tag];
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  // Custom mood tag add (manual mode)
  const customTagInput = container.querySelector('#input-custom-tag');
  const addCustomTag = () => {
    const val = (draft.customTagInput || '').replace(/^#+/, '').trim();
    if (!val) return;
    if (!draft.tags.includes(val)) {
      draft.tags = [...draft.tags, val];
    }
    draft.customTagInput = '';
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });
  };
  customTagInput?.addEventListener('input', (e) => {
    draft.customTagInput = e.target.value;
  });
  customTagInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCustomTag();
    }
  });
  container.querySelector('#btn-add-tag')?.addEventListener('click', addCustomTag);

  // Completion fields
  container.querySelector('#input-run-date')?.addEventListener('input', (e) => {
    draft.runDate = e.target.value;
  });
  container.querySelector('#input-distance')?.addEventListener('input', (e) => {
    draft.distanceKm = e.target.value;
    container.querySelectorAll('[data-quick-km]').forEach((c) => {
      c.classList.toggle('is-selected', c.dataset.quickKm === String(draft.distanceKm));
    });
  });
  container.querySelector('#input-note')?.addEventListener('input', (e) => {
    draft.note = e.target.value;
  });

  // Submit form
  container.querySelector('#add-album-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const artist = draft.artist.trim();
    const title = draft.title.trim();
    const durationMin = Number(draft.durationMin);

    if (!artist) {
      onShowToast('아티스트 이름을 입력해주세요.');
      container.querySelector('#input-artist')?.focus();
      return;
    }
    if (!title) {
      onShowToast('앨범명을 입력해주세요.');
      container.querySelector('#input-title')?.focus();
      return;
    }
    if (!Number.isFinite(durationMin) || durationMin < 1) {
      onShowToast('재생 시간(분)을 1 이상으로 입력해주세요.');
      container.querySelector('#input-duration')?.focus();
      return;
    }

    const saved = store.addAlbum({
      itunesId: draft.itunesId || null,
      trackCount: draft.trackCount || null,
      releaseYear: draft.releaseYear || '',
      artist,
      title,
      durationMin,
      status: draft.status,
      tags: draft.tags,
      coverUrl: draft.coverMode === 'url' ? draft.coverUrl.trim() : '',
      coverPalette: draft.coverPalette,
      runDate: draft.status === 'completed' ? draft.runDate || getTodayISO() : '',
      distanceKm: draft.status === 'completed' ? draft.distanceKm : null,
      note: draft.status === 'completed' ? draft.note : ''
    });

    state.addDraft = createInitialAddDraft();
    onAlbumSaved(saved);
  });
}
