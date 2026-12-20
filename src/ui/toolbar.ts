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

const ICONS = {
  brand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
  newFile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>`,
  importFile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  exportFile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  sample: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  sourceMode: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
};

function createActionButton(options: {
  id: string;
  label?: string;
  title: string;
  icon: string;
  iconOnly?: boolean;
  onClick: () => void;
}): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = options.id;
  btn.className = options.iconOnly
    ? 'toolbar-btn toolbar-btn--icon-only'
    : 'toolbar-btn';
  btn.title = options.title;
  btn.setAttribute('aria-label', options.title);
  btn.innerHTML = options.label
    ? `${options.icon}<span class="toolbar-btn-label">${options.label}</span>`
    : options.icon;
  btn.addEventListener('click', options.onClick);
  return btn;
}

export function createToolbar(
  actions: ToolbarActions,
  initialState: ToolbarInitialState
): ToolbarController {
  const header = document.createElement('header');
  header.className = 'toolbar';
  header.id = 'toolbar';

  // Left: Brand icon + inline-editable filename input
  const left = document.createElement('div');
  left.className = 'toolbar-left';

  const brand = document.createElement('span');
  brand.className = 'toolbar-brand';
  brand.title = 'simple-md';
  brand.innerHTML = ICONS.brand;

  let currentFilename = initialState.filename || 'untitled.md';

  const filenameInput = document.createElement('input');
  filenameInput.type = 'text';
  filenameInput.id = 'filename-input';
  filenameInput.className = 'toolbar-filename';
  filenameInput.value = currentFilename;
  filenameInput.setAttribute('aria-label', '檔案名稱');
  filenameInput.title = '點擊重新命名檔案 (Rename file)';
  filenameInput.spellcheck = false;

  const commitRename = () => {
    const trimmed = filenameInput.value.trim();
    if (!trimmed) {
      filenameInput.value = currentFilename;
      return;
    }
    if (trimmed !== currentFilename) {
      currentFilename = trimmed;
      actions.onRename(trimmed);
    }
  };

  filenameInput.addEventListener('blur', commitRename);
  filenameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      filenameInput.blur();
    } else if (e.key === 'Escape') {
      filenameInput.value = currentFilename;
      filenameInput.blur();
    }
  });

  left.append(brand, filenameInput);

  // Right: Action buttons
  const right = document.createElement('div');
  right.className = 'toolbar-actions';

  const newBtn = createActionButton({
    id: 'btn-new',
    label: '新增',
    title: '新增空白檔案 (New File)',
    icon: ICONS.newFile,
    onClick: actions.onNew,
  });

  const importBtn = createActionButton({
    id: 'btn-import',
    label: '匯入',
    title: '匯入 Markdown 檔案 (.md)',
    icon: ICONS.importFile,
    onClick: actions.onImport,
  });

  const exportBtn = createActionButton({
    id: 'btn-export',
    label: '匯出',
    title: '匯出為 .md 檔案 (Ctrl/Cmd+S)',
    icon: ICONS.exportFile,
    onClick: actions.onExport,
  });

  const sampleBtn = createActionButton({
    id: 'btn-sample',
    label: '範例',
    title: '載入範例文件 (Load Sample)',
    icon: ICONS.sample,
    onClick: actions.onLoadSample,
  });

  const divider = document.createElement('span');
  divider.className = 'toolbar-divider';
  divider.setAttribute('aria-hidden', 'true');

  const sourceBtn = createActionButton({
    id: 'btn-source-mode',
    label: '原始碼',
    title: '切換原始碼模式 (Ctrl/Cmd+/)',
    icon: ICONS.sourceMode,
    onClick: actions.onToggleSource,
  });

  const themeBtn = createActionButton({
    id: 'btn-theme-toggle',
    title: '切換淺色 / 深色主題 (Toggle Theme)',
    icon: initialState.theme === 'dark' ? ICONS.sun : ICONS.moon,
    iconOnly: true,
    onClick: actions.onToggleTheme,
  });

  right.append(
    newBtn,
    importBtn,
    exportBtn,
    sampleBtn,
    divider,
    sourceBtn,
    themeBtn
  );

  header.append(left, right);

  const setSourceMode = (enabled: boolean) => {
    sourceBtn.classList.toggle('is-active', enabled);
    sourceBtn.setAttribute('aria-pressed', String(enabled));
  };

  const setTheme = (theme: ThemeMode) => {
    const isDark = theme === 'dark';
    themeBtn.innerHTML = isDark ? ICONS.sun : ICONS.moon;
    const label = isDark
      ? '切換淺色主題 (Light Theme)'
      : '切換深色主題 (Dark Theme)';
    themeBtn.title = label;
    themeBtn.setAttribute('aria-label', label);
  };

  const setFilename = (name: string) => {
    currentFilename = name || 'untitled.md';
    if (document.activeElement !== filenameInput) {
      filenameInput.value = currentFilename;
    }
  };

  setSourceMode(initialState.sourceMode);
  setTheme(initialState.theme);

  return {
    element: header,
    setFilename,
    setSourceMode,
    setTheme,
  };
}
