import type { ThemeMode, ToolbarActions } from '../types';

export interface ToolbarInitialState {
  filename: string;
  sourceMode: boolean;
  theme: ThemeMode;
}

export interface ToolbarController {
  element: HTMLElement;
  setFilename(name: string): void;
  setSourceMode(enabled: boolean): void;
  setTheme(theme: ThemeMode): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const ICONS = {
  brand: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>'),
  newFile: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>'),
  importFile: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>'),
  exportFile: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
  sample: svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
  sourceMode: svg('<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/>'),
  moon: svg('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
};

function makeBtn(id: string, title: string, icon: string, onClick: () => void, label?: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = id;
  btn.className = label ? 'toolbar-btn' : 'toolbar-btn toolbar-btn--icon-only';
  btn.title = title;
  btn.setAttribute('aria-label', title);
  btn.innerHTML = label ? `${icon}<span class="toolbar-btn-label">${label}</span>` : icon;
  btn.addEventListener('click', onClick);
  return btn;
}

export function createToolbar(actions: ToolbarActions, initialState: ToolbarInitialState): ToolbarController {
  const header = Object.assign(document.createElement('header'), { className: 'toolbar', id: 'toolbar' });
  const left = Object.assign(document.createElement('div'), { className: 'toolbar-left' });
  const brand = Object.assign(document.createElement('span'), { className: 'toolbar-brand', title: 'simple-md', innerHTML: ICONS.brand });

  let currentFilename = initialState.filename || 'untitled.md';
  const filenameInput = Object.assign(document.createElement('input'), {
    type: 'text',
    id: 'filename-input',
    className: 'toolbar-filename',
    value: currentFilename,
    title: '點擊重新命名檔案 (Rename file)',
    spellcheck: false,
  });
  filenameInput.setAttribute('aria-label', '檔案名稱');

  const commitRename = () => {
    const trimmed = filenameInput.value.trim();
    if (!trimmed) { filenameInput.value = currentFilename; return; }
    if (trimmed !== currentFilename) { currentFilename = trimmed; actions.onRename(trimmed); }
  };
  filenameInput.addEventListener('blur', commitRename);
  filenameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); filenameInput.blur(); }
    else if (e.key === 'Escape') { filenameInput.value = currentFilename; filenameInput.blur(); }
  });
  left.append(brand, filenameInput);

  const right = Object.assign(document.createElement('div'), { className: 'toolbar-actions' });
  const divider = Object.assign(document.createElement('span'), { className: 'toolbar-divider' });
  divider.setAttribute('aria-hidden', 'true');

  const sourceBtn = makeBtn('btn-source-mode', '切換原始碼模式 (Ctrl/Cmd+/)', ICONS.sourceMode, actions.onToggleSource, '原始碼');
  const themeBtn = makeBtn('btn-theme-toggle', '切換淺色 / 深色主題 (Toggle Theme)', ICONS.moon, actions.onToggleTheme);

  right.append(
    makeBtn('btn-new', '新增空白檔案 (New File)', ICONS.newFile, actions.onNew, '新增'),
    makeBtn('btn-import', '匯入 Markdown 檔案 (.md)', ICONS.importFile, actions.onImport, '匯入'),
    makeBtn('btn-export', '匯出為 .md 檔案 (Ctrl/Cmd+S)', ICONS.exportFile, actions.onExport, '匯出'),
    makeBtn('btn-sample', '載入範例文件 (Load Sample)', ICONS.sample, actions.onLoadSample, '範例'),
    divider,
    sourceBtn,
    themeBtn,
  );
  header.append(left, right);

  const setSourceMode = (enabled: boolean) => {
    sourceBtn.classList.toggle('is-active', enabled);
    sourceBtn.setAttribute('aria-pressed', String(enabled));
  };
  const setTheme = (theme: ThemeMode) => {
    const isDark = theme === 'dark';
    themeBtn.innerHTML = isDark ? ICONS.sun : ICONS.moon;
    const label = isDark ? '切換淺色主題 (Light Theme)' : '切換深色主題 (Dark Theme)';
    themeBtn.title = label;
    themeBtn.setAttribute('aria-label', label);
  };
  const setFilename = (name: string) => {
    currentFilename = name || 'untitled.md';
    if (document.activeElement !== filenameInput) filenameInput.value = currentFilename;
  };

  setSourceMode(initialState.sourceMode);
  setTheme(initialState.theme);
  return { element: header, setFilename, setSourceMode, setTheme };
}
