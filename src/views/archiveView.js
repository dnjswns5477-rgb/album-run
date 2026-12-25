import { resolveCoverSrc } from '../store.js';
import { escapeHtml, formatDistance, formatKoreanDate } from '../utils/format.js';

/**
 * Tab 2: 진열장 (Archive View)
 * - Compact summary bar (총 완주 앨범 / 이번 달 러닝 / 누적 거리)
 * - Segmented control ('완주 완료' | '뛸 예정') + 3-col Grid / List toggle
 */
export function renderArchiveView(container, { store, state, onOpenDetail, onGoAdd }) {
  const stats = store.getSummaryStats();
  const viewMode = store.getArchiveViewMode();
  const segment = state.archiveSegment === 'planned' ? 'planned' : 'completed';

  const albums = store
    .getAlbums()
    .filter((a) => a.status === segment)
    .sort((a, b) => {
      if (segment === 'completed') {
        const dA = a.runDate || '';
        const dB = b.runDate || '';
        if (dA !== dB) return dB.localeCompare(dA);
      }
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  const distText = Number.isInteger(stats.totalDistanceKm)
    ? String(stats.totalDistanceKm)
    : stats.totalDistanceKm.toFixed(1);

  const viewToggleIcon = viewMode === 'grid'
    ? `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
         <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
         <circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>
       </svg>`
    : `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
         <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
         <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
       </svg>`;

  let contentHtml = '';
  if (albums.length === 0) {
    contentHtml = `
      <div class="surface-card empty-state">
        <div class="empty-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>
          </svg>
        </div>
        <p class="empty-title">${segment === 'completed' ? '아직 완주한 앨범이 없습니다' : '뛸 예정 앨범이 비어 있습니다'}</p>
        <p class="empty-desc">${segment === 'completed'
          ? '매칭 탭에서 오늘의 앨범을 골라 첫 완주를 기록해보세요.'
          : '다음 러닝에 듣고 싶은 앨범을 미리 추가해 둘 수 있어요.'}</p>
        <button id="btn-empty-add" type="button" class="btn btn--secondary btn--compact">+ 앨범 추가하기</button>
      </div>
    `;
  } else if (viewMode === 'grid') {
    contentHtml = `
      <div class="album-grid" role="list" aria-label="앨범 진열장 그리드">
        ${albums
          .map((album) => {
            const cover = resolveCoverSrc(album);
            return `
              <button
                type="button"
                class="grid-tile"
                role="listitem"
                data-album-id="${escapeHtml(album.id)}"
                aria-label="${escapeHtml(album.artist)} - ${escapeHtml(album.title)}, ${album.durationMin}분"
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
                  <span class="cover-time-pill">${album.durationMin}m</span>
                </div>
                <div class="grid-tile-meta">
                  <span class="grid-tile-title">${escapeHtml(album.title)}</span>
                  <span class="grid-tile-artist">${escapeHtml(album.artist)}</span>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  } else {
    contentHtml = `
      <div class="album-list" role="list" aria-label="앨범 진열장 리스트">
        ${albums
          .map((album) => {
            const cover = resolveCoverSrc(album);
            const dist = formatDistance(album.distanceKm);
            const metaLine = album.status === 'completed'
              ? [formatKoreanDate(album.runDate), dist ? `${dist} km` : null].filter(Boolean).join(' · ')
              : (album.tags || []).slice(0, 3).map((t) => `#${t}`).join(' ');

            return `
              <button
                type="button"
                class="list-card"
                role="listitem"
                data-album-id="${escapeHtml(album.id)}"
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
                <div class="list-card-body">
                  <div class="list-card-top">
                    <span class="list-card-title">${escapeHtml(album.title)}</span>
                    <span class="list-card-time">${album.durationMin}분</span>
                  </div>
                  <span class="list-card-artist">${escapeHtml(album.artist)}</span>
                  ${metaLine ? `<span class="list-card-sub">${escapeHtml(metaLine)}</span>` : ''}
                  ${album.note ? `<span class="list-card-note">${escapeHtml(album.note)}</span>` : ''}
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="view-stack">
      <!-- Top Summary Bar -->
      <section class="surface-card summary-strip" aria-label="러닝 아카이브 요약">
        <div class="summary-cell">
          <span class="summary-value">${stats.completedCount}<span class="summary-unit">장</span></span>
          <span class="summary-label">총 완주 앨범</span>
        </div>
        <div class="summary-cell">
          <span class="summary-value">${stats.thisMonthCount}<span class="summary-unit">회</span></span>
          <span class="summary-label">이번 달 러닝</span>
        </div>
        <div class="summary-cell">
          <span class="summary-value">${distText}<span class="summary-unit">km</span></span>
          <span class="summary-label">누적 거리</span>
        </div>
      </section>

      <!-- Segment Control + Grid/List View Toggle -->
      <div class="archive-toolbar">
        <div class="segmented-control" role="tablist" aria-label="진열장 분류">
          <button
            id="seg-completed"
            type="button"
            class="segment-btn ${segment === 'completed' ? 'is-active' : ''}"
            role="tab"
            aria-selected="${segment === 'completed'}"
            data-segment="completed"
          >
            완주 완료 <span class="segment-count">${stats.completedCount}</span>
          </button>
          <button
            id="seg-planned"
            type="button"
            class="segment-btn ${segment === 'planned' ? 'is-active' : ''}"
            role="tab"
            aria-selected="${segment === 'planned'}"
            data-segment="planned"
          >
            뛸 예정 <span class="segment-count">${stats.plannedCount}</span>
          </button>
        </div>

        <button
          id="btn-view-mode"
          type="button"
          class="view-mode-btn"
          aria-label="${viewMode === 'grid' ? '리스트 뷰로 전환' : '3열 그리드 뷰로 전환'}"
          title="${viewMode === 'grid' ? '리스트 뷰' : '3열 그리드 뷰'}"
        >
          ${viewToggleIcon}
        </button>
      </div>

      <!-- Shelf Content -->
      <section aria-label="${segment === 'completed' ? '완주 완료 앨범' : '뛸 예정 앨범'}">
        ${contentHtml}
      </section>
    </div>
  `;

  container.querySelectorAll('[data-segment]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.archiveSegment = btn.dataset.segment;
      renderArchiveView(container, { store, state, onOpenDetail, onGoAdd });
    });
  });

  const viewBtn = container.querySelector('#btn-view-mode');
  if (viewBtn) {
    viewBtn.addEventListener('click', () => {
      store.toggleArchiveViewMode();
    });
  }

  container.querySelectorAll('[data-album-id]').forEach((el) => {
    el.addEventListener('click', () => {
      onOpenDetail(el.dataset.albumId);
    });
  });

  const emptyAddBtn = container.querySelector('#btn-empty-add');
  if (emptyAddBtn) {
    emptyAddBtn.addEventListener('click', () => onGoAdd(segment));
  }
}
