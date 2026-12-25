import { COVER_PALETTES, generateCoverDataUrl } from '../utils/coverGenerator.js';
import { DEFAULT_MOOD_TAGS, escapeHtml, getTodayISO } from '../utils/format.js';
import { lookupAlbumDurationMin, searchItunesAlbums } from '../utils/itunes.js';

export function createInitialAddDraft(defaultStatus = 'planned') {
  return {
    query: '',
    searching: false,
    searchMessage: '',
    searchError: false,
    results: [],
    coverMode: 'generated', // 'generated' | 'url'
    coverUrl: '',
    coverPalette: 'ember',
    status: defaultStatus === 'completed' ? 'completed' : 'planned',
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

/**
 * Tab 3: 추가 (+ 버튼)
 * - iTunes Search API auto-fill (cover, artist, album title + estimated runtime lookup)
 * - Offline / manual fallback: direct image URL input OR minimalist solid/gradient auto-cover generator
 * - Status (뛸 예정 / 완주 완료), runtime, mood tags, and completion details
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
  const quickMins = [20, 25, 30, 35, 40];

  container.innerHTML = `
    <div class="view-stack">
      <!-- Album Auto-Search Panel -->
      <section class="surface-card search-panel" aria-label="앨범 자동 검색">
        <div class="section-header" style="margin-bottom: 0;">
          <h2 class="section-label">앨범 자동 검색</h2>
          <span class="section-meta">공식 표지 · 실제 재생시간 자동 입력</span>
        </div>

        <form id="itunes-search-form" class="search-row">
          <input
            id="input-itunes-query"
            type="search"
            class="field-input"
            placeholder="아티스트 또는 앨범명 (예: 빈지노, 창모)"
            value="${escapeHtml(draft.query)}"
            autocomplete="off"
          />
          <button
            id="btn-itunes-search"
            type="submit"
            class="btn btn--secondary"
            style="flex-shrink: 0; padding: 0 16px;"
            ${draft.searching ? 'disabled' : ''}
          >
            ${draft.searching ? '검색 중…' : '검색'}
          </button>
        </form>

        ${
          draft.searchMessage
            ? `<div class="search-status ${draft.searchError ? 'is-error' : ''}">${escapeHtml(draft.searchMessage)}</div>`
            : ''
        }

        ${
          draft.results.length > 0
            ? `
              <div class="itunes-results" role="list" aria-label="iTunes 검색 결과">
                ${draft.results
                  .map(
                    (item, idx) => `
                      <button
                        type="button"
                        class="itunes-item"
                        role="listitem"
                        data-itunes-index="${idx}"
                      >
                        <div class="cover-frame">
                          <img
                            src="${escapeHtml(item.thumbUrl || item.coverUrl)}"
                            alt="${escapeHtml(item.title)} 커버"
                            loading="lazy"
                            data-fallback-title="${escapeHtml(item.title)}"
                            data-fallback-artist="${escapeHtml(item.artist)}"
                            data-fallback-palette="asphalt"
                          />
                        </div>
                        <div class="itunes-meta">
                          <div class="itunes-title">${escapeHtml(item.title)}</div>
                          <div class="itunes-sub">
                            ${escapeHtml(item.artist)}${item.releaseYear ? ` · ${escapeHtml(item.releaseYear)}` : ''}${item.trackCount ? ` · ${item.trackCount}트랙` : ''}
                          </div>
                        </div>
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </section>

      <!-- Album Form -->
      <form id="add-album-form" class="surface-card form-card" novalidate>
        <!-- Cover Preview & Generator / URL Switch -->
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
                  id="btn-cover-generated"
                  type="button"
                  class="mode-pill ${draft.coverMode === 'generated' ? 'is-active' : ''}"
                  data-cover-mode="generated"
                >
                  자동 커버 생성
                </button>
                <button
                  id="btn-cover-url"
                  type="button"
                  class="mode-pill ${draft.coverMode === 'url' ? 'is-active' : ''}"
                  data-cover-mode="url"
                >
                  이미지 URL
                </button>
              </div>
              <span class="section-meta">${draft.coverMode === 'generated' ? '아래에서 기본 커버 색상을 고르세요' : '외부 커버 이미지 URL을 입력하세요'}</span>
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

        <!-- Status Segmented Control -->
        <div class="field-group">
          <span class="field-label">상태</span>
          <div class="segmented-control" role="radiogroup" aria-label="앨범 상태">
            <button
              id="status-planned"
              type="button"
              class="segment-btn ${draft.status === 'planned' ? 'is-active' : ''}"
              data-status="planned"
            >
              뛸 예정
            </button>
            <button
              id="status-completed"
              type="button"
              class="segment-btn ${draft.status === 'completed' ? 'is-active' : ''}"
              data-status="completed"
            >
              완주 완료
            </button>
          </div>
        </div>

        <!-- Artist & Title -->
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

        <!-- Duration (minutes) -->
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
          <div class="quick-mins" aria-label="빠른 시간 선택">
            ${quickMins
              .map(
                (m) => `
                  <button
                    type="button"
                    class="mini-chip ${Number(draft.durationMin) === m ? 'is-selected' : ''}"
                    data-quick-min="${m}"
                  >
                    ${m}분
                  </button>
                `
              )
              .join('')}
          </div>
        </div>

        <!-- Mood Tags -->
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

        <!-- Completion Details (only when status === 'completed') -->
        ${
          draft.status === 'completed'
            ? `
              <div class="completion-block">
                <div class="field-row-2">
                  <div class="field-group">
                    <label class="field-label" for="input-run-date">뛴 날짜</label>
                    <input
                      id="input-run-date"
                      type="date"
                      class="field-input"
                      value="${escapeHtml(draft.runDate)}"
                    />
                  </div>
                  <div class="field-group">
                    <label class="field-label" for="input-distance">거리 (km)</label>
                    <input
                      id="input-distance"
                      type="number"
                      inputmode="decimal"
                      step="0.1"
                      min="0"
                      max="200"
                      class="field-input"
                      placeholder="5.0"
                      value="${escapeHtml(draft.distanceKm)}"
                    />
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
              </div>
            `
            : ''
        }

        <button id="btn-submit-album" type="submit" class="btn btn--primary btn--full" style="min-height: 50px;">
          ${draft.status === 'completed' ? '완주 앨범 등록하기' : '진열장에 담기'}
        </button>
      </form>
    </div>
  `;

  // Helper to update generated cover preview smoothly while typing artist/title
  const refreshGeneratedPreview = () => {
    if (draft.coverMode !== 'generated') return;
    const img = container.querySelector('#add-cover-preview');
    if (img) {
      img.src = getPreviewSrc();
    }
  };

  // iTunes Search Handler
  const queryInput = container.querySelector('#input-itunes-query');
  queryInput?.addEventListener('input', (e) => {
    draft.query = e.target.value;
  });

  const searchForm = container.querySelector('#itunes-search-form');
  searchForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = draft.query.trim();
    if (!q) {
      onShowToast('검색할 아티스트나 앨범명을 입력해주세요.');
      return;
    }

    draft.searching = true;
    draft.searchError = false;
    draft.searchMessage = '공식 음원 DB에서 검색 중…';
    draft.results = [];
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });

    try {
      const results = await searchItunesAlbums(q);
      draft.searching = false;
      draft.results = results;
      if (results.length === 0) {
        draft.searchMessage = '검색 결과가 없습니다. 아래에서 직접 입력하거나 자동 커버를 사용해보세요.';
      } else {
        draft.searchMessage = `${results.length}개의 앨범을 찾았습니다. 항목을 탭하면 공식 표지와 정보가 자동 입력됩니다.`;
      }
    } catch {
      draft.searching = false;
      draft.searchError = true;
      draft.results = [];
      draft.searchMessage =
        '오프라인이거나 음원 검색에 연결할 수 없습니다. 아래에서 이미지 URL을 직접 입력하거나 자동 생성 커버를 사용해보세요.';
    }
    renderAddView(container, { store, state, onAlbumSaved, onShowToast });
  });

  // Select search result
  container.querySelectorAll('[data-itunes-index]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.itunesIndex);
      const item = draft.results[idx];
      if (!item) return;

      draft.itunesId = item.collectionId;
      draft.trackCount = item.trackCount || null;
      draft.releaseYear = item.releaseYear || '';
      draft.artist = item.artist;
      draft.title = item.title;
      if (item.coverUrl) {
        draft.coverMode = 'url';
        draft.coverUrl = item.coverUrl;
      }
      draft.results = [];
      draft.searchMessage = `'${item.title}' 공식 표지와 정보를 불러왔습니다. 재생 시간 계산 중…`;
      draft.searchError = false;
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
      onShowToast('공식 앨범 표지와 정보를 자동으로 채웠습니다.');

      // Non-blocking exact tracklist duration lookup
      const estimatedMin = await lookupAlbumDurationMin(item.collectionId);
      if (estimatedMin && state.addDraft === draft) {
        draft.durationMin = String(estimatedMin);
        draft.searchMessage = `'${item.title}' 공식 표지 · 실제 재생시간(${estimatedMin}분) 자동 입력 완료`;
        renderAddView(container, { store, state, onAlbumSaved, onShowToast });
      }
    });
  });

  // Cover mode switch
  container.querySelectorAll('[data-cover-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.coverMode = btn.dataset.coverMode;
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  // Palette swatches
  container.querySelectorAll('[data-palette]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.coverPalette = btn.dataset.palette;
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  // Cover URL direct input
  const coverUrlInput = container.querySelector('#input-cover-url');
  coverUrlInput?.addEventListener('input', (e) => {
    draft.coverUrl = e.target.value;
    const img = container.querySelector('#add-cover-preview');
    if (img) {
      delete img.dataset.fallbackApplied;
      img.src = getPreviewSrc();
    }
  });

  // Status segmented control
  container.querySelectorAll('[data-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.status = btn.dataset.status;
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  // Text & numeric inputs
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

  // Mood tag toggles
  container.querySelectorAll('[data-toggle-tag]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const tag = chip.dataset.toggleTag;
      if (draft.tags.includes(tag)) {
        draft.tags = draft.tags.filter((t) => t !== tag);
      } else {
        draft.tags = [...draft.tags, tag];
      }
      renderAddView(container, { store, state, onAlbumSaved, onShowToast });
    });
  });

  // Custom mood tag add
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
