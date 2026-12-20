import type { EditorStats } from '../types';

export type SaveState = 'saved' | 'saving' | 'error';

export interface StatusBarController {
  element: HTMLElement;
  updateStats(stats: EditorStats): void;
  setSaveState(state: SaveState, label?: string): void;
  setSourceMode(enabled: boolean): void;
}

const DEFAULT_SAVE_LABELS: Record<SaveState, string> = {
  saved: '已自動儲存',
  saving: '儲存中...',
  error: '儲存失敗',
};

export function createStatusBar(
  initialSourceMode = false
): StatusBarController {
  const footer = document.createElement('footer');
  footer.className = 'statusbar';
  footer.id = 'statusbar';

  const left = document.createElement('div');
  left.className = 'statusbar-left';

  const wordsEl = document.createElement('span');
  wordsEl.className = 'statusbar-item';
  wordsEl.id = 'stat-words';
  wordsEl.textContent = '0 字';

  const charsEl = document.createElement('span');
  charsEl.className = 'statusbar-item';
  charsEl.id = 'stat-chars';
  charsEl.textContent = '0 字元';

  const linesEl = document.createElement('span');
  linesEl.className = 'statusbar-item';
  linesEl.id = 'stat-lines';
  linesEl.textContent = '1 行';

  left.append(wordsEl, charsEl, linesEl);

  const right = document.createElement('div');
  right.className = 'statusbar-right';

  const saveWrap = document.createElement('span');
  saveWrap.className = 'statusbar-item statusbar-save';
  saveWrap.id = 'status-save';

  const saveDot = document.createElement('span');
  saveDot.className = 'statusbar-dot';
  saveDot.setAttribute('aria-hidden', 'true');

  const saveText = document.createElement('span');
  saveText.className = 'statusbar-save-text';
  saveText.textContent = DEFAULT_SAVE_LABELS.saved;

  saveWrap.append(saveDot, saveText);

  const modeBadge = document.createElement('span');
  modeBadge.className = 'statusbar-mode-badge';
  modeBadge.id = 'status-mode';

  right.append(saveWrap, modeBadge);
  footer.append(left, right);

  const updateStats = (stats: EditorStats) => {
    wordsEl.textContent = `${stats.words.toLocaleString()} 字`;
    charsEl.textContent = `${stats.chars.toLocaleString()} 字元`;
    linesEl.textContent = `${stats.lines.toLocaleString()} 行`;
  };

  const setSaveState = (state: SaveState, label?: string) => {
    saveWrap.classList.remove('is-saving', 'is-error');
    if (state === 'saving') {
      saveWrap.classList.add('is-saving');
    } else if (state === 'error') {
      saveWrap.classList.add('is-error');
    }
    saveText.textContent = label ?? DEFAULT_SAVE_LABELS[state];
  };

  const setSourceMode = (enabled: boolean) => {
    modeBadge.classList.toggle('is-source', enabled);
    modeBadge.textContent = enabled ? '原始碼模式' : '即時預覽';
  };

  setSourceMode(initialSourceMode);

  return {
    element: footer,
    updateStats,
    setSaveState,
    setSourceMode,
  };
}
