import { store } from './store.js';
import { generateCoverDataUrl } from './utils/coverGenerator.js';
import { renderArchiveView } from './views/archiveView.js';
import { renderMatchView } from './views/matchView.js';
import { createInitialAddDraft, renderAddView } from './views/addView.js';
import { openAlbumDetailSheet, openQuickCompleteSheet, openSettingsSheet } from './views/sheets.js';

const mainEl = document.getElementById('main-content');
const sheetRoot = document.getElementById('sheet-root');
const toastRoot = document.getElementById('toast-root');
const themeToggleBtn = document.getElementById('btn-theme-toggle');
const settingsBtn = document.getElementById('btn-settings-open');
const metaThemeColor = document.getElementById('meta-theme-color');
const tabButtons = document.querySelectorAll('.tab-item[data-tab]');

const uiState = {
  activeTab: 'archive',
  archiveSegment: 'completed',
  matchSource: 'discover',
  matchTime: '30',
  matchMood: '',
  matchUnfinishedOnly: false,
  matchSelectedId: null,
  matchPulse: false,
  discoverQuery: '',
  discoverGenre: 'all',
  discoverBatch: [],
  discoverCheckedCount: 0,
  discoverLoading: false,
  discoverLoadedOnce: false,
  discoverRelaxedFallback: false,
  discoverError: '',
  discoverReqToken: 0,
  discoverSeenIds: new Set(),
  discoverUsedSeeds: new Set(),
  addDraft: createInitialAddDraft('completed'),
  sheetOpen: false
};

let toastTimer = null;

function showToast(message) {
  if (!toastRoot) return;
  clearTimeout(toastTimer);
  toastRoot.innerHTML = '';
  const pill = document.createElement('div');
  pill.className = 'toast-pill';
  pill.textContent = message;
  toastRoot.appendChild(pill);
  toastTimer = setTimeout(() => {
    toastRoot.innerHTML = '';
  }, 2400);
}

function applyTheme() {
  const theme = store.getTheme();
  document.documentElement.setAttribute('data-theme', theme);
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', theme === 'dark' ? '#0B0B0C' : '#F4F3EF');
  }
  if (themeToggleBtn) {
    const isDark = theme === 'dark';
    themeToggleBtn.setAttribute('aria-label', isDark ? '라이트 모드로 전환' : '다크 모드로 전환');
    themeToggleBtn.innerHTML = isDark
      ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
           <circle cx="12" cy="12" r="4"/>
           <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
         </svg>`
      : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
           <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
         </svg>`;
  }
}

function closeSheet() {
  uiState.sheetOpen = false;
  sheetRoot.hidden = true;
  sheetRoot.innerHTML = '';
  document.body.style.overflow = '';
}

function lockScrollForSheet() {
  uiState.sheetOpen = true;
  document.body.style.overflow = 'hidden';
}

function handleOpenDetail(albumId) {
  lockScrollForSheet();
  openAlbumDetailSheet(sheetRoot, {
    store,
    albumId,
    onClose: closeSheet,
    onShowToast: showToast,
    onOpenQuickComplete: (id) => handleOpenQuickComplete(id)
  });
}

function handleOpenQuickComplete(albumOrId) {
  lockScrollForSheet();
  openQuickCompleteSheet(sheetRoot, {
    store,
    albumOrId,
    onClose: closeSheet,
    onShowToast: showToast,
    onCompleted: () => {
      uiState.archiveSegment = 'completed';
    }
  });
}

function handleOpenSettings() {
  lockScrollForSheet();
  openSettingsSheet(sheetRoot, {
    store,
    onClose: closeSheet,
    onShowToast: showToast
  });
}

function updateTabBar() {
  tabButtons.forEach((btn) => {
    const active = btn.dataset.tab === uiState.activeTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-current', active ? 'page' : 'false');
  });
}

function renderActiveTab() {
  updateTabBar();
  if (uiState.activeTab === 'match') {
    renderMatchView(mainEl, {
      store,
      state: uiState,
      onOpenComplete: handleOpenQuickComplete,
      onOpenDetail: handleOpenDetail,
      onShowToast: showToast
    });
  } else if (uiState.activeTab === 'add') {
    renderAddView(mainEl, {
      store,
      state: uiState,
      onAlbumSaved: (saved) => {
        uiState.archiveSegment = saved.status === 'completed' ? 'completed' : 'planned';
        uiState.activeTab = 'archive';
        window.scrollTo({ top: 0, behavior: 'instant' });
        renderActiveTab();
        showToast(
          saved.status === 'completed'
            ? `'${saved.title}' 완주 앨범이 등록되었습니다.`
            : `'${saved.title}' 앨범을 뛸 예정에 담았습니다.`
        );
      },
      onShowToast: showToast
    });
  } else {
    renderArchiveView(mainEl, {
      store,
      state: uiState,
      onOpenDetail: handleOpenDetail,
      onGoAdd: (defaultStatus) => {
        uiState.addDraft = createInitialAddDraft(defaultStatus);
        uiState.activeTab = 'add';
        window.scrollTo({ top: 0, behavior: 'instant' });
        renderActiveTab();
      }
    });
  }
}

// Graceful global image fallback: only if an external image fails offline
document.addEventListener(
  'error',
  (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.dataset.fallbackApplied === 'true') return;
    img.dataset.fallbackApplied = 'true';
    img.src = generateCoverDataUrl({
      title: img.dataset.fallbackTitle || 'ALBUM RUN',
      artist: img.dataset.fallbackArtist || '',
      paletteId: img.dataset.fallbackPalette || 'ember'
    });
  },
  true
);

// Header actions
themeToggleBtn?.addEventListener('click', () => {
  store.toggleTheme();
  showToast(store.getTheme() === 'dark' ? '다크 모드로 전환했습니다.' : '라이트 모드로 전환했습니다.');
});

settingsBtn?.addEventListener('click', handleOpenSettings);

// Bottom tab bar switching
tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextTab = btn.dataset.tab;
    if (!nextTab) return;
    if (uiState.sheetOpen) closeSheet();
    uiState.activeTab = nextTab;
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderActiveTab();
  });
});

// Close bottom sheet on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && uiState.sheetOpen) {
    closeSheet();
  }
});

// React to store changes
store.subscribe(() => {
  applyTheme();
  renderActiveTab();
});

// Initial mount + auto-fetch official album covers
applyTheme();
renderActiveTab();
store.hydrateCovers();

// Register Service Worker for offline PWA shell caching
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
