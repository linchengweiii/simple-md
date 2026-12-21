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
  table: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/>'),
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

function createTablePicker(onPick: (rows: number, cols: number) => void): HTMLElement {
  const wrap = Object.assign(document.createElement('div'), { className: 'toolbar-popover-wrap' });
  const popover = Object.assign(document.createElement('div'), { className: 'table-picker', hidden: true });
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', '選擇表格大小');

  const label = Object.assign(document.createElement('div'), { className: 'table-picker-label', textContent: '3 × 3 表格' });
  const grid = Object.assign(document.createElement('div'), { className: 'table-picker-grid' });
  const cells: HTMLButtonElement[] = [];

  const highlight = (rows: number, cols: number) => {
    label.textContent = `${rows} × ${cols} 表格`;
    for (const c of cells) {
      c.classList.toggle('is-selected', Number(c.dataset.r) <= rows && Number(c.dataset.c) <= cols);
    }
  };

  const close = () => {
    popover.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.classList.remove('is-active');
  };

  const btn = makeBtn('btn-insert-table', '插入表格 (Insert Table)', ICONS.table, () => {
    const nextOpen = popover.hidden;
    popover.hidden = !nextOpen;
    btn.setAttribute('aria-expanded', String(nextOpen));
    btn.classList.toggle('is-active', nextOpen);
    if (nextOpen) highlight(3, 3);
  }, '表格');
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');

  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      const cell = Object.assign(document.createElement('button'), { type: 'button', className: 'table-picker-cell' });
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      cell.setAttribute('aria-label', `插入 ${r} × ${c} 表格`);
      cell.addEventListener('mouseenter', () => highlight(r, c));
      cell.addEventListener('focus', () => highlight(r, c));
      cell.addEventListener('click', () => { close(); onPick(r, c); });
      cells.push(cell);
      grid.appendChild(cell);
    }
  }

  document.addEventListener('mousedown', (e) => {
    if (!popover.hidden && !wrap.contains(e.target as Node)) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !popover.hidden) { close(); btn.focus(); }
  });

  popover.append(label, grid);
  wrap.append(btn, popover);
  return wrap;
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
    createTablePicker(actions.onInsertTable),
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
