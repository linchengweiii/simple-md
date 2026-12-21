import './styles/tokens.css';
import './styles/layout.css';
import './styles/editor.css';
import { computeStats, createMarkdownEditor } from './editor';
import { DEFAULT_FILENAME, ensureMdExtension, exportFile, importFile, setupDragAndDrop } from './fileOps';
import { SAMPLE_FILENAME, SAMPLE_MARKDOWN } from './sample';
import * as storage from './storage';
import type { EditorController, ThemeMode } from './types';
import { createStatusBar } from './ui/statusbar';
import { createToolbar } from './ui/toolbar';

const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string) =>
  Object.assign(document.createElement(tag), { className });

function mountApp(): void {
  const appRoot = document.getElementById('app');
  if (!appRoot) throw new Error('Root element #app not found.');

  const saved = storage.loadContent();
  const initialContent = saved ?? SAMPLE_MARKDOWN;
  let filename = storage.loadFilename() ?? (saved !== null ? DEFAULT_FILENAME : SAMPLE_FILENAME);
  let theme: ThemeMode = storage.getPreferredTheme();
  let sourceMode = storage.loadSourceMode();
  let suppressChange = false;

  const applyTheme = (t: ThemeMode) => { theme = t; document.documentElement.setAttribute('data-theme', t); };
  const setFilename = (raw: string) => {
    filename = ensureMdExtension(raw);
    toolbar.setFilename(filename);
    storage.saveFilename(filename);
    document.title = `${filename} — simple-md`;
  };
  applyTheme(theme);
  document.title = `${filename} — simple-md`;

  const toastBox = mk('div', 'toast-container');
  toastBox.setAttribute('aria-live', 'polite');
  const showToast = (msg: string) => {
    const el = Object.assign(mk('div', 'toast'), { textContent: msg });
    toastBox.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  };

  const dropOverlay = mk('div', 'drop-overlay');
  dropOverlay.setAttribute('aria-hidden', 'true');
  dropOverlay.innerHTML = '<div class="drop-overlay-card"><p class="drop-overlay-title">放開以匯入 Markdown 檔案</p><p class="drop-overlay-subtitle">支援 .md、.markdown、.txt 格式</p></div>';

  let editor: EditorController;
  const statusBar = createStatusBar(sourceMode);
  const syncSourceUI = (on: boolean) => { sourceMode = on; storage.saveSourceMode(on); toolbar.setSourceMode(on); statusBar.setSourceMode(on); };
  const toggleSource = () => { const next = !editor.isSourceMode(); editor.setSourceMode(next); syncSourceUI(next); };

  const applyDocument = (name: string, content: string, toast?: string, focus = false) => {
    suppressChange = true;
    try { editor.setContent(content); } finally { suppressChange = false; }
    setFilename(name);
    statusBar.updateStats(computeStats(content));
    statusBar.setSaveState(storage.saveContentImmediate(content) ? 'saved' : 'error');
    if (focus) editor.focus();
    if (toast) showToast(toast);
  };
  const handleExport = () => {
    const content = editor.getContent();
    statusBar.setSaveState(storage.saveContentImmediate(content) ? 'saved' : 'error');
    setFilename(exportFile(content, filename));
    showToast(`已匯出 ${filename}`);
  };

  const toolbar = createToolbar({
    onNew: () => applyDocument(DEFAULT_FILENAME, '', '已建立新文件', true),
    onImport: () => importFile((f) => applyDocument(f.filename, f.content, `已匯入 ${f.filename}`), (e) => showToast(e.message)),
    onExport: handleExport,
    onLoadSample: () => applyDocument(SAMPLE_FILENAME, SAMPLE_MARKDOWN, '已載入範例文件'),
    onInsertTable: (rows, cols) => editor.insertTable(rows, cols),
    onToggleSource: toggleSource,
    onToggleTheme: () => { const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'; applyTheme(next); storage.saveTheme(next); toolbar.setTheme(next); },
    onRename: setFilename,
  }, { filename, sourceMode, theme });

  const shell = mk('div', 'app-shell');
  const workspace = mk('main', 'editor-workspace');
  const container = mk('div', 'editor-container');
  workspace.appendChild(container);
  workspace.addEventListener('click', (e) => { if (e.target === workspace) editor.focus(); });
  shell.append(toolbar.element, workspace, statusBar.element);
  appRoot.replaceChildren(shell, dropOverlay, toastBox);

  editor = createMarkdownEditor(container, initialContent, sourceMode, {
    onChange: (content, stats) => {
      if (suppressChange) return;
      statusBar.updateStats(stats);
      statusBar.setSaveState('saving');
      storage.saveFilename(filename);
      storage.saveContentDebounced(content, 400, (ok) => statusBar.setSaveState(ok ? 'saved' : 'error'));
    },
    onSaveShortcut: handleExport,
    onSourceModeChange: syncSourceUI,
  });

  statusBar.updateStats(computeStats(initialContent));
  statusBar.setSaveState('saved');

  setupDragAndDrop(document.body, {
    onDragStateChange: (on) => { dropOverlay.classList.toggle('is-visible', on); dropOverlay.setAttribute('aria-hidden', String(!on)); },
    onFileDrop: (f) => applyDocument(f.filename, f.content, `已匯入 ${f.filename}`),
    onError: (e) => showToast(e.message),
  });
  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.defaultPrevented) return;
    const key = e.key.toLowerCase();
    if (key === 's' && !e.shiftKey) { e.preventDefault(); handleExport(); }
    else if (key === '/') { e.preventDefault(); toggleSource(); }
  });
  window.addEventListener('beforeunload', () => { storage.flushPendingContentSave(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') storage.flushPendingContentSave(); });
}

mountApp();
