import { resolveCoverSrc } from '../store.js';
import { COVER_PALETTES, generateCoverDataUrl } from '../utils/coverGenerator.js';
import {
  buildSpotifySearchUrl,
  copyTextToClipboard,
  DEFAULT_MOOD_TAGS,
  escapeHtml,
  formatDistance,
  formatKoreanDate,
  formatMemoLine,
  getTodayISO
} from '../utils/format.js';

function closeIconSvg() {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>`;
}

function mountSheetShell(sheetRoot, { title, bodyHtml, footerHtml = '', onClose }) {
  sheetRoot.hidden = false;
  sheetRoot.innerHTML = `
    <div class="sheet-backdrop" data-close-sheet="true"></div>
    <div class="sheet-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="sheet-handle-wrap"><div class="sheet-handle"></div></div>
      <div class="sheet-header">
        <h2 class="sheet-title">${escapeHtml(title)}</h2>
        <button id="btn-sheet-close" type="button" class="icon-btn" aria-label="닫기">
          ${closeIconSvg()}
        </button>
      </div>
      <div class="sheet-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="sheet-footer">${footerHtml}</div>` : ''}
    </div>
  `;

  sheetRoot.querySelector('[data-close-sheet]')?.addEventListener('click', onClose);
  sheetRoot.querySelector('#btn-sheet-close')?.addEventListener('click', onClose);
}

/**
 * 1. Album Detail & Inline Edit Sheet
 */
export function openAlbumDetailSheet(sheetRoot, { store, albumId, onClose, onShowToast, onOpenQuickComplete }) {
  let editMode = false;
  let confirmDelete = false;
  let editDraft = null;

  const render = () => {
    const album = store.getAlbumById(albumId);
    if (!album) {
      onClose();
      return;
    }

    if (!editMode) {
      const cover = resolveCoverSrc(album);
      const dist = formatDistance(album.distanceKm);
      const spotifyUrl = buildSpotifySearchUrl(album.artist, album.title);
      const isCompleted = album.status === 'completed';

      const bodyHtml = `
        <div class="detail-hero">
          <div class="cover-frame">
            <img
              src="${escapeHtml(cover)}"
              alt="${escapeHtml(album.title)} 커버"
              data-fallback-title="${escapeHtml(album.title)}"
              data-fallback-artist="${escapeHtml(album.artist)}"
              data-fallback-palette="${escapeHtml(album.coverPalette || 'ember')}"
            />
          </div>
          <div class="detail-meta">
            <div>
              <span class="status-badge ${isCompleted ? 'status-badge--completed' : 'status-badge--planned'}">
                ${isCompleted ? '완주 완료' : '뛸 예정'}
              </span>
            </div>
            <h3 class="detail-album-title">${escapeHtml(album.title)}</h3>
            <p class="detail-artist">${escapeHtml(album.artist)}</p>
            ${
              (album.tags || []).length > 0
                ? `<div class="match-hero-tags">
                     ${album.tags.map((t) => `<span class="tag-pill">#${escapeHtml(t)}</span>`).join('')}
                   </div>`
                : ''
            }
          </div>
        </div>

        <div class="detail-stats-grid">
          <div class="detail-stat-box">
            <span class="detail-stat-label">러닝타임</span>
            <span class="detail-stat-val">${album.durationMin}분</span>
          </div>
          <div class="detail-stat-box">
            <span class="detail-stat-label">뛴 날짜</span>
            <span class="detail-stat-val">${isCompleted ? escapeHtml(formatKoreanDate(album.runDate)) : '-'}</span>
          </div>
          <div class="detail-stat-box">
            <span class="detail-stat-label">거리</span>
            <span class="detail-stat-val">${dist ? `${dist} km` : '-'}</span>
          </div>
        </div>

        ${
          isCompleted
            ? `
              <div class="liner-note-box">
                <span class="liner-note-label">한 줄 감상 · Liner Note</span>
                <p class="liner-note-text">${album.note ? escapeHtml(album.note) : '아직 남긴 한 줄 감상이 없습니다.'}</p>
              </div>
            `
            : `
              <button id="btn-detail-complete" type="button" class="btn btn--primary btn--full">
                오늘 이 앨범으로 완주 기록하기
              </button>
            `
        }

        <a
          class="btn btn--secondary btn--full"
          href="${escapeHtml(spotifyUrl)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span class="spotify-dot" aria-hidden="true"></span>
          Spotify에서 검색
        </a>

        ${
          confirmDelete
            ? `
              <div class="delete-confirm-bar">
                <p class="delete-confirm-text">이 앨범 기록을 진열장에서 삭제할까요?</p>
                <div class="delete-confirm-btns">
                  <button id="btn-cancel-delete" type="button" class="btn btn--secondary btn--compact">취소</button>
                  <button id="btn-confirm-delete" type="button" class="btn btn--danger btn--compact">삭제 확인</button>
                </div>
              </div>
            `
            : `
              <div class="detail-secondary-actions">
                <button id="btn-detail-edit" type="button" class="btn btn--ghost">수정</button>
                <button id="btn-detail-delete" type="button" class="btn btn--danger">삭제</button>
              </div>
            `
        }
      `;

      const footerHtml = `
        <button id="btn-copy-memo" type="button" class="btn btn--primary btn--full">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          메모용 한 줄 복사
        </button>
      `;

      mountSheetShell(sheetRoot, { title: '앨범 상세', bodyHtml, footerHtml, onClose });

      sheetRoot.querySelector('#btn-detail-complete')?.addEventListener('click', () => {
        onOpenQuickComplete(album.id);
      });

      sheetRoot.querySelector('#btn-detail-edit')?.addEventListener('click', () => {
        editMode = true;
        confirmDelete = false;
        editDraft = {
          artist: album.artist,
          title: album.title,
          durationMin: String(album.durationMin),
          status: album.status,
          tags: [...(album.tags || [])],
          coverMode: album.coverUrl ? 'url' : 'generated',
          coverUrl: album.coverUrl || '',
          coverPalette: album.coverPalette || 'ember',
          runDate: album.runDate || getTodayISO(),
          distanceKm: album.distanceKm ?? '',
          note: album.note || ''
        };
        render();
      });

      sheetRoot.querySelector('#btn-detail-delete')?.addEventListener('click', () => {
        confirmDelete = true;
        render();
      });

      sheetRoot.querySelector('#btn-cancel-delete')?.addEventListener('click', () => {
        confirmDelete = false;
        render();
      });

      sheetRoot.querySelector('#btn-confirm-delete')?.addEventListener('click', () => {
        store.deleteAlbum(album.id);
        onClose();
        onShowToast('앨범이 삭제되었습니다.');
      });

      sheetRoot.querySelector('#btn-copy-memo')?.addEventListener('click', async () => {
        const line = formatMemoLine(album);
        const ok = await copyTextToClipboard(line);
        const btn = sheetRoot.querySelector('#btn-copy-memo');
        if (ok) {
          if (btn) btn.textContent = '클립보드에 복사됨 ✓';
          onShowToast('메모용 한 줄이 복사되었습니다.');
          setTimeout(() => {
            if (btn && btn.isConnected) {
              btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> 메모용 한 줄 복사`;
            }
          }, 1800);
        } else {
          onShowToast('복사에 실패했습니다. 다시 시도해주세요.');
        }
      });

      return;
    }

    // Edit Mode inside Detail Sheet
    const d = editDraft;
    const previewSrc =
      d.coverMode === 'url' && d.coverUrl.trim()
        ? d.coverUrl.trim()
        : generateCoverDataUrl({ title: d.title, artist: d.artist, paletteId: d.coverPalette });
    const allTags = [...new Set([...DEFAULT_MOOD_TAGS, ...d.tags])];

    const bodyHtml = `
      <form id="edit-album-form" class="view-stack" style="gap: 14px;" novalidate>
        <div class="cover-editor-stack">
          <div class="cover-editor">
            <div class="cover-frame">
              <img id="edit-cover-preview" src="${escapeHtml(previewSrc)}" alt="커버 미리보기" />
            </div>
            <div class="cover-editor-controls">
              <div class="mode-pills">
                <button type="button" class="mode-pill ${d.coverMode === 'generated' ? 'is-active' : ''}" data-edit-cover-mode="generated">자동 커버</button>
                <button type="button" class="mode-pill ${d.coverMode === 'url' ? 'is-active' : ''}" data-edit-cover-mode="url">이미지 URL</button>
              </div>
              <span class="section-meta">${d.coverMode === 'generated' ? '기본 커버 색상을 선택하세요' : '이미지 URL을 입력하세요'}</span>
            </div>
          </div>
          ${
            d.coverMode === 'generated'
              ? `<div class="palette-row">
                  ${COVER_PALETTES.map(
                    (p) => `
                      <button
                        type="button"
                        class="palette-swatch ${d.coverPalette === p.id ? 'is-selected' : ''}"
                        style="background-image: linear-gradient(135deg, ${p.bg1}, ${p.bg2});"
                        aria-label="${escapeHtml(p.name)}"
                        data-edit-palette="${escapeHtml(p.id)}"
                      ></button>
                    `
                  ).join('')}
                </div>`
              : `<input id="edit-cover-url" type="url" class="field-input" placeholder="https://..." value="${escapeHtml(d.coverUrl)}" />`
          }
        </div>

        <div class="field-group">
          <span class="field-label">상태</span>
          <div class="segmented-control">
            <button type="button" class="segment-btn ${d.status === 'planned' ? 'is-active' : ''}" data-edit-status="planned">뛸 예정</button>
            <button type="button" class="segment-btn ${d.status === 'completed' ? 'is-active' : ''}" data-edit-status="completed">완주 완료</button>
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="edit-artist">아티스트 *</label>
          <input id="edit-artist" type="text" class="field-input" value="${escapeHtml(d.artist)}" required />
        </div>

        <div class="field-group">
          <label class="field-label" for="edit-title">앨범명 *</label>
          <input id="edit-title" type="text" class="field-input" value="${escapeHtml(d.title)}" required />
        </div>

        <div class="field-group">
          <label class="field-label" for="edit-duration">재생 시간 (분) *</label>
          <input id="edit-duration" type="number" inputmode="numeric" min="1" max="300" class="field-input" value="${escapeHtml(d.durationMin)}" required />
        </div>

        <div class="field-group">
          <span class="field-label">무드 태그</span>
          <div class="tag-picker">
            ${allTags
              .map(
                (tag) => `
                  <button type="button" class="mini-chip ${d.tags.includes(tag) ? 'is-selected' : ''}" data-edit-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>
                `
              )
              .join('')}
          </div>
        </div>

        ${
          d.status === 'completed'
            ? `
              <div class="completion-block">
                <div class="field-row-2">
                  <div class="field-group">
                    <label class="field-label" for="edit-run-date">뛴 날짜</label>
                    <input id="edit-run-date" type="date" class="field-input" value="${escapeHtml(d.runDate)}" />
                  </div>
                  <div class="field-group">
                    <label class="field-label" for="edit-distance">거리 (km)</label>
                    <input id="edit-distance" type="number" inputmode="decimal" step="0.1" min="0" max="200" class="field-input" value="${escapeHtml(d.distanceKm)}" placeholder="5.0" />
                  </div>
                </div>
                <div class="field-group">
                  <label class="field-label" for="edit-note">한 줄 감상 (라이너 노트)</label>
                  <textarea id="edit-note" class="field-textarea">${escapeHtml(d.note)}</textarea>
                </div>
              </div>
            `
            : ''
        }
      </form>
    `;

    const footerHtml = `
      <div class="detail-secondary-actions">
        <button id="btn-edit-cancel" type="button" class="btn btn--secondary">취소</button>
        <button id="btn-edit-save" type="button" class="btn btn--primary">저장하기</button>
      </div>
    `;

    mountSheetShell(sheetRoot, { title: '앨범 수정', bodyHtml, footerHtml, onClose });

    sheetRoot.querySelectorAll('[data-edit-cover-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.coverMode = btn.dataset.editCoverMode;
        render();
      });
    });

    sheetRoot.querySelectorAll('[data-edit-palette]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.coverPalette = btn.dataset.editPalette;
        render();
      });
    });

    const refreshEditPreview = () => {
      const img = sheetRoot.querySelector('#edit-cover-preview');
      if (!img) return;
      delete img.dataset.fallbackApplied;
      img.src =
        d.coverMode === 'url' && d.coverUrl.trim()
          ? d.coverUrl.trim()
          : generateCoverDataUrl({ title: d.title, artist: d.artist, paletteId: d.coverPalette });
    };

    sheetRoot.querySelector('#edit-cover-url')?.addEventListener('input', (e) => {
      d.coverUrl = e.target.value;
      refreshEditPreview();
    });

    sheetRoot.querySelectorAll('[data-edit-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.status = btn.dataset.editStatus;
        render();
      });
    });

    sheetRoot.querySelector('#edit-artist')?.addEventListener('input', (e) => {
      d.artist = e.target.value;
      if (d.coverMode === 'generated') refreshEditPreview();
    });
    sheetRoot.querySelector('#edit-title')?.addEventListener('input', (e) => {
      d.title = e.target.value;
      if (d.coverMode === 'generated') refreshEditPreview();
    });
    sheetRoot.querySelector('#edit-duration')?.addEventListener('input', (e) => {
      d.durationMin = e.target.value;
    });
    sheetRoot.querySelector('#edit-run-date')?.addEventListener('input', (e) => {
      d.runDate = e.target.value;
    });
    sheetRoot.querySelector('#edit-distance')?.addEventListener('input', (e) => {
      d.distanceKm = e.target.value;
    });
    sheetRoot.querySelector('#edit-note')?.addEventListener('input', (e) => {
      d.note = e.target.value;
    });

    sheetRoot.querySelectorAll('[data-edit-tag]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const tag = chip.dataset.editTag;
        d.tags = d.tags.includes(tag) ? d.tags.filter((t) => t !== tag) : [...d.tags, tag];
        render();
      });
    });

    sheetRoot.querySelector('#btn-edit-cancel')?.addEventListener('click', () => {
      editMode = false;
      render();
    });

    sheetRoot.querySelector('#btn-edit-save')?.addEventListener('click', () => {
      if (!d.artist.trim() || !d.title.trim()) {
        onShowToast('아티스트와 앨범명은 필수입니다.');
        return;
      }
      store.updateAlbum(albumId, {
        artist: d.artist.trim(),
        title: d.title.trim(),
        durationMin: Number(d.durationMin) || album.durationMin,
        status: d.status,
        tags: d.tags,
        coverUrl: d.coverMode === 'url' ? d.coverUrl.trim() : '',
        coverPalette: d.coverPalette,
        runDate: d.status === 'completed' ? d.runDate || getTodayISO() : '',
        distanceKm: d.status === 'completed' ? d.distanceKm : null,
        note: d.status === 'completed' ? d.note : ''
      });
      editMode = false;
      onShowToast('앨범 정보를 수정했습니다.');
      render();
    });
  };

  render();
}

/**
 * 2. Quick Complete Sheet ("오늘 이 앨범으로 완주 기록하기")
 * Accepts either an existing albumId string OR a live-discovered album object.
 */
export function openQuickCompleteSheet(sheetRoot, { store, albumOrId, onClose, onCompleted, onShowToast }) {
  const existing = typeof albumOrId === 'string'
    ? store.getAlbumById(albumOrId)
    : store.findExistingMatch(albumOrId || {});
  const album = existing || (typeof albumOrId === 'object' ? albumOrId : null);

  if (!album) {
    onClose();
    return;
  }

  const cover = resolveCoverSrc(album);
  const today = getTodayISO();

  const bodyHtml = `
    <div class="detail-hero">
      <div class="cover-frame" style="width: 72px; height: 72px;">
        <img
          src="${escapeHtml(cover)}"
          alt="${escapeHtml(album.title)} 커버"
          data-fallback-title="${escapeHtml(album.title)}"
          data-fallback-artist="${escapeHtml(album.artist)}"
          data-fallback-palette="${escapeHtml(album.coverPalette || 'ember')}"
        />
      </div>
      <div class="detail-meta">
        <span class="runtime-pill" style="align-self: flex-start;">${album.durationMin}분</span>
        <h3 class="detail-album-title" style="font-size: 16.5px;">${escapeHtml(album.title)}</h3>
        <p class="detail-artist">${escapeHtml(album.artist)}</p>
      </div>
    </div>

    <form id="quick-complete-form" class="view-stack" style="gap: 12px;">
      <div class="field-group">
        <label class="field-label" for="qc-distance">달린 거리 (km)</label>
        <input
          id="qc-distance"
          type="number"
          inputmode="decimal"
          step="0.1"
          min="0"
          max="200"
          class="field-input"
          placeholder="예: 5.5"
          value="${escapeHtml(existing?.distanceKm ?? '')}"
        />
        <div class="quick-mins" aria-label="빠른 거리 선택">
          ${['3', '5', '7', '10']
            .map(
              (km) => `
                <button
                  type="button"
                  class="mini-chip ${String(existing?.distanceKm ?? '') === km ? 'is-selected' : ''}"
                  data-qc-km="${km}"
                >
                  ${km}km
                </button>
              `
            )
            .join('')}
        </div>
      </div>

      <div class="field-group">
        <label class="field-label" for="qc-note">한 줄 감상 (라이너 노트)</label>
        <textarea
          id="qc-note"
          class="field-textarea"
          placeholder="오늘 러닝에서 가장 좋았던 트랙이나 호흡을 기록해보세요."
        >${escapeHtml(existing?.note || '')}</textarea>
      </div>

      <div class="field-group">
        <label class="field-label" for="qc-date">완주 날짜</label>
        <input id="qc-date" type="date" class="field-input" value="${escapeHtml(today)}" />
      </div>
    </form>
  `;

  const footerHtml = `
    <button id="btn-qc-submit" type="button" class="btn btn--primary btn--full">완주 기록 저장하기</button>
  `;

  mountSheetShell(sheetRoot, { title: '오늘의 완주 기록', bodyHtml, footerHtml, onClose });

  sheetRoot.querySelectorAll('[data-qc-km]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const val = chip.dataset.qcKm;
      const distEl = sheetRoot.querySelector('#qc-distance');
      if (distEl) distEl.value = val;
      sheetRoot.querySelectorAll('[data-qc-km]').forEach((c) => {
        c.classList.toggle('is-selected', c.dataset.qcKm === val);
      });
    });
  });

  sheetRoot.querySelector('#qc-distance')?.addEventListener('input', (e) => {
    const val = String(e.target.value);
    sheetRoot.querySelectorAll('[data-qc-km]').forEach((c) => {
      c.classList.toggle('is-selected', c.dataset.qcKm === val);
    });
  });

  sheetRoot.querySelector('#btn-qc-submit')?.addEventListener('click', () => {
    const runDate = sheetRoot.querySelector('#qc-date')?.value || today;
    const distanceKm = sheetRoot.querySelector('#qc-distance')?.value || '';
    const note = sheetRoot.querySelector('#qc-note')?.value || '';

    let saved;
    if (existing) {
      saved = store.markCompleted(existing.id, { runDate, distanceKm, note });
    } else {
      saved = store.addAlbum({
        itunesId: album.itunesId,
        trackCount: album.trackCount,
        releaseYear: album.releaseYear,
        artist: album.artist,
        title: album.title,
        durationMin: album.durationMin,
        status: 'completed',
        tags: album.tags || ['힙합', '에너지'],
        coverUrl: album.coverUrl || '',
        runDate,
        distanceKm,
        note
      });
    }

    onClose();
    onShowToast(`'${album.title}' 완주 기록이 진열장에 저장되었습니다.`);
    if (onCompleted && saved) onCompleted(saved);
  });
}

/**
 * 3. Settings & JSON Backup Sheet
 */
export function openSettingsSheet(sheetRoot, { store, onClose, onShowToast }) {
  let confirmReset = false;

  const render = () => {
    const theme = store.getTheme();
    const albumCount = store.getAlbums().length;

    const bodyHtml = `
      <div class="settings-group">
        <h3 class="section-label">화면 설정</h3>
        <div class="settings-card">
          <div class="settings-row">
            <div>
              <div class="settings-row-title">다크 모드</div>
              <div class="settings-row-desc">야간 러닝에 눈이 편안한 기본 테마</div>
            </div>
            <button
              id="settings-theme-switch"
              type="button"
              class="toggle-row"
              role="switch"
              aria-checked="${theme === 'dark'}"
              aria-label="다크 모드 전환"
            >
              <span class="switch-track"><span class="switch-thumb"></span></span>
            </button>
          </div>
        </div>
      </div>

      <div class="settings-group">
        <h3 class="section-label">데이터 백업 및 복원 (JSON)</h3>
        <div class="settings-card">
          <div class="settings-row-desc" style="margin-top: 0;">
            현재 브라우저에 <strong>${albumCount}개</strong>의 앨범이 자동 저장되어 있습니다. 기기 변경이나 브라우저 초기화 전에 백업해두세요.
          </div>

          <button id="btn-export-json" type="button" class="btn btn--primary btn--full">
            JSON 백업 파일 내보내기
          </button>

          <button id="btn-copy-json" type="button" class="btn btn--secondary btn--full">
            JSON 백업 클립보드 복사
          </button>

          <label class="btn btn--secondary btn--full" for="input-import-json" style="cursor: pointer;">
            JSON 백업 파일 불러오기
          </label>
          <input id="input-import-json" type="file" accept="application/json,.json" class="sr-only" />
        </div>
      </div>

      <div class="settings-group">
        <h3 class="section-label">샘플 데이터</h3>
        <div class="settings-card">
          ${
            confirmReset
              ? `
                <p class="delete-confirm-text" style="margin: 0;">현재 기록을 지우고 초기 샘플 5개로 되돌릴까요?</p>
                <div class="delete-confirm-btns">
                  <button id="btn-reset-cancel" type="button" class="btn btn--secondary btn--compact">취소</button>
                  <button id="btn-reset-confirm" type="button" class="btn btn--danger btn--compact">초기화</button>
                </div>
              `
              : `
                <button id="btn-reset-samples" type="button" class="btn btn--ghost btn--full">
                  초기 샘플 데이터 5개로 되돌리기
                </button>
              `
          }
        </div>
      </div>

      <div class="pwa-tip-box">
        <strong>iPhone 홈 화면에 추가하기</strong><br />
        Safari 하단 <strong>공유 버튼(↑)</strong>을 누른 뒤 <strong>'홈 화면에 추가'</strong>를 선택하면 앱처럼 전체 화면으로 실행됩니다.
      </div>
    `;

    mountSheetShell(sheetRoot, { title: '설정 및 백업', bodyHtml, onClose });

    sheetRoot.querySelector('#settings-theme-switch')?.addEventListener('click', () => {
      store.toggleTheme();
      render();
    });

    sheetRoot.querySelector('#btn-export-json')?.addEventListener('click', () => {
      const json = store.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `album-run-backup-${getTodayISO()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onShowToast('JSON 백업 파일을 내보냈습니다.');
    });

    sheetRoot.querySelector('#btn-copy-json')?.addEventListener('click', async () => {
      const ok = await copyTextToClipboard(store.exportBackupJson());
      onShowToast(ok ? '백업 JSON이 클립보드에 복사되었습니다.' : '복사에 실패했습니다.');
    });

    sheetRoot.querySelector('#input-import-json')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const count = store.importBackupJson(text);
        onShowToast(`${count}개의 앨범 데이터를 불러왔습니다.`);
        render();
      } catch (err) {
        onShowToast(err?.message || '백업 파일을 불러오지 못했습니다.');
      } finally {
        e.target.value = '';
      }
    });

    sheetRoot.querySelector('#btn-reset-samples')?.addEventListener('click', () => {
      confirmReset = true;
      render();
    });

    sheetRoot.querySelector('#btn-reset-cancel')?.addEventListener('click', () => {
      confirmReset = false;
      render();
    });

    sheetRoot.querySelector('#btn-reset-confirm')?.addEventListener('click', () => {
      store.resetToSamples();
      confirmReset = false;
      onShowToast('초기 샘플 5개로 복원했습니다.');
      render();
    });
  };

  render();
}
