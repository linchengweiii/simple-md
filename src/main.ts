import './styles/tokens.css';
import './styles/layout.css';
import './styles/editor.css';

import { computeStats, createMarkdownEditor } from './editor';
import {
  DEFAULT_FILENAME,
  ensureMdExtension,
  exportFile,
  importFile,
  setupDragAndDrop,
} from './fileOps';
import { SAMPLE_FILENAME, SAMPLE_MARKDOWN } from './sample';
import {
  flushPendingContentSave,
  getPreferredTheme,
  loadContent,
  loadFilename,
  loadSourceMode,
  saveContentDebounced,
  saveContentImmediate,
  saveFilename,
  saveSourceMode,
  saveTheme,
} from './storage';
import type { EditorController, ThemeMode } from './types';
import { createStatusBar } from './ui/statusbar';
import { createToolbar } from './ui/toolbar';

function mountApp(): void {
  const appRoot = document.getElementById('app');
  if (!appRoot) {
    throw new Error('Root element #app not found.');
  }

  const savedContent = loadContent();
  const initialContent = savedContent !== null ? savedContent : SAMPLE_MARKDOWN;
  let currentFilename =
    loadFilename() ?? (savedContent !== null ? DEFAULT_FILENAME : SAMPLE_FILENAME);
  let currentTheme: ThemeMode = getPreferredTheme();
  let currentSourceMode = loadSourceMode();

  const applyTheme = (theme: ThemeMode) => {
    currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
  };

  const updateDocumentTitle = (filename: string) => {
    document.title = `${filename} — simple-md`;
  };

  applyTheme(currentTheme);
  updateDocumentTitle(currentFilename);

  // Toast container & helper
  const toastContainer = document.createElement('div');
  toastContainer.className = 'toast-container';
  toastContainer.setAttribute('aria-live', 'polite');

  const showToast = (message: string) => {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    toastContainer.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, 2600);
  };

  // Drag-and-drop overlay
  const dropOverlay = document.createElement('div');
  dropOverlay.className = 'drop-overlay';
  dropOverlay.setAttribute('aria-hidden', 'true');

  const dropCard = document.createElement('div');
  dropCard.className = 'drop-overlay-card';

  const dropTitle = document.createElement('p');
  dropTitle.className = 'drop-overlay-title';
  dropTitle.textContent = '放開以匯入 Markdown 檔案';

  const dropSubtitle = document.createElement('p');
  dropSubtitle.className = 'drop-overlay-subtitle';
  dropSubtitle.textContent = '支援 .md、.markdown、.txt 格式';

  dropCard.append(dropTitle, dropSubtitle);
  dropOverlay.appendChild(dropCard);

  let editor: EditorController;

  const statusBar = createStatusBar(currentSourceMode);

  const syncSourceModeUI = (enabled: boolean) => {
    currentSourceMode = enabled;
    saveSourceMode(enabled);
    toolbar.setSourceMode(enabled);
    statusBar.setSourceMode(enabled);
  };

  const applyDocument = (
    filename: string,
    content: string,
    toastMessage?: string,
    focusEditor = false,
  ) => {
    currentFilename = ensureMdExtension(filename);
    editor.setContent(content);
    toolbar.setFilename(currentFilename);
    updateDocumentTitle(currentFilename);

    const saved = saveContentImmediate(content);
    saveFilename(currentFilename);
    statusBar.updateStats(computeStats(content));
    statusBar.setSaveState(saved ? 'saved' : 'error');

    if (focusEditor) {
      editor.focus();
    }
    if (toastMessage) {
      showToast(toastMessage);
    }
  };

  const handleExport = () => {
    const content = editor.getContent();
    const saved = saveContentImmediate(content);
    saveFilename(currentFilename);
    statusBar.setSaveState(saved ? 'saved' : 'error');

    const exportedName = exportFile(content, currentFilename);
    if (exportedName !== currentFilename) {
      currentFilename = exportedName;
      toolbar.setFilename(currentFilename);
      saveFilename(currentFilename);
      updateDocumentTitle(currentFilename);
    }
    showToast(`已匯出 ${exportedName}`);
  };

  const toolbar = createToolbar(
    {
      onNew: () => {
        applyDocument(DEFAULT_FILENAME, '', '已建立新文件', true);
      },
      onImport: () => {
        importFile(
          ({ filename, content }) => {
            applyDocument(filename, content, `已匯入 ${filename}`);
          },
          (error) => {
            showToast(error.message);
          },
        );
      },
      onExport: () => {
        handleExport();
      },
      onLoadSample: () => {
        applyDocument(SAMPLE_FILENAME, SAMPLE_MARKDOWN, '已載入範例文件');
      },
      onToggleSource: () => {
        const next = !editor.isSourceMode();
        editor.setSourceMode(next);
        syncSourceModeUI(next);
      },
      onToggleTheme: () => {
        const next: ThemeMode = currentTheme === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        saveTheme(next);
        toolbar.setTheme(next);
      },
      onRename: (rawName: string) => {
        const normalized = ensureMdExtension(rawName);
        currentFilename = normalized;
        toolbar.setFilename(normalized);
        saveFilename(normalized);
        updateDocumentTitle(normalized);
      },
    },
    {
      filename: currentFilename,
      sourceMode: currentSourceMode,
      theme: currentTheme,
    },
  );

  // Build app shell
  const shell = document.createElement('div');
  shell.className = 'app-shell';

  const workspace = document.createElement('main');
  workspace.className = 'editor-workspace';

  const editorContainer = document.createElement('div');
  editorContainer.className = 'editor-container';
  workspace.appendChild(editorContainer);

  // Clicking blank paper margin focuses the editor
  workspace.addEventListener('click', (event) => {
    if (event.target === workspace) {
      editor.focus();
    }
  });

  shell.append(toolbar.element, workspace, statusBar.element);
  appRoot.replaceChildren(shell, dropOverlay, toastContainer);

  editor = createMarkdownEditor(
    editorContainer,
    initialContent,
    currentSourceMode,
    {
      onChange: (content, stats) => {
        statusBar.updateStats(stats);
        statusBar.setSaveState('saving');
        saveFilename(currentFilename);
        saveContentDebounced(content, 400, (saved) => {
          statusBar.setSaveState(saved ? 'saved' : 'error');
        });
      },
      onSaveShortcut: () => {
        handleExport();
      },
      onSourceModeChange: (enabled) => {
        syncSourceModeUI(enabled);
      },
    },
  );

  // Initial stats & status
  statusBar.updateStats(computeStats(initialContent));
  statusBar.setSaveState('saved');

  // Drag-and-drop import anywhere on the page
  setupDragAndDrop(document.body, {
    onDragStateChange: (isDragging) => {
      dropOverlay.classList.toggle('is-visible', isDragging);
      dropOverlay.setAttribute('aria-hidden', isDragging ? 'false' : 'true');
    },
    onFileDrop: ({ filename, content }) => {
      applyDocument(filename, content, `已匯入 ${filename}`);
    },
    onError: (error) => {
      showToast(error.message);
    },
  });

  // Global keyboard shortcuts (fallback when focus is outside CodeMirror)
  window.addEventListener('keydown', (event) => {
    const isMod = event.metaKey || event.ctrlKey;
    if (!isMod || event.altKey) return;

    const key = event.key.toLowerCase();
    if (key === 's' && !event.shiftKey) {
      if (event.defaultPrevented) return;
      event.preventDefault();
      handleExport();
      return;
    }

    if (key === '/' && !event.defaultPrevented) {
      event.preventDefault();
      const next = !editor.isSourceMode();
      editor.setSourceMode(next);
      syncSourceModeUI(next);
    }
  });

  // Flush pending debounced save before unload or tab hide
  window.addEventListener('beforeunload', () => {
    flushPendingContentSave();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingContentSave();
    }
  });
}

mountApp();
