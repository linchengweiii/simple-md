import type { EditorStats } from '../types';

export type SaveState = 'saved' | 'saving' | 'error';

export interface StatusBarController {
  element: HTMLElement;
  updateStats(stats: EditorStats): void;
  setSaveState(state: SaveState, label?: string): void;
  setSourceMode(enabled: boolean): void;
}

const SAVE_LABELS: Record<SaveState, string> = {
  saved: '已自動儲存',
  saving: '儲存中...',
  error: '儲存失敗',
};

const span = (className: string, id = '', textContent = '') =>
  Object.assign(document.createElement('span'), { className, ...(id && { id }), textContent });

export function createStatusBar(initialSourceMode = false): StatusBarController {
  const footer = Object.assign(document.createElement('footer'), { className: 'statusbar', id: 'statusbar' });
  const left = Object.assign(document.createElement('div'), { className: 'statusbar-left' });
  const right = Object.assign(document.createElement('div'), { className: 'statusbar-right' });

  const wordsEl = span('statusbar-item', 'stat-words', '0 字');
  const charsEl = span('statusbar-item', 'stat-chars', '0 字元');
  const linesEl = span('statusbar-item', 'stat-lines', '1 行');
  left.append(wordsEl, charsEl, linesEl);

  const saveWrap = span('statusbar-item statusbar-save', 'status-save');
  const saveDot = span('statusbar-dot');
  saveDot.setAttribute('aria-hidden', 'true');
  const saveText = span('statusbar-save-text', '', SAVE_LABELS.saved);
  saveWrap.append(saveDot, saveText);

  const modeBadge = span('statusbar-mode-badge', 'status-mode');
  right.append(saveWrap, modeBadge);
  footer.append(left, right);

  const setSourceMode = (enabled: boolean) => {
    modeBadge.classList.toggle('is-source', enabled);
    modeBadge.textContent = enabled ? '原始碼模式' : '即時預覽';
  };
  setSourceMode(initialSourceMode);

  return {
    element: footer,
    updateStats(stats) {
      wordsEl.textContent = `${stats.words.toLocaleString()} 字`;
      charsEl.textContent = `${stats.chars.toLocaleString()} 字元`;
      linesEl.textContent = `${stats.lines.toLocaleString()} 行`;
    },
    setSaveState(state, label) {
      saveWrap.classList.toggle('is-saving', state === 'saving');
      saveWrap.classList.toggle('is-error', state === 'error');
      saveText.textContent = label ?? SAVE_LABELS[state];
    },
    setSourceMode,
  };
}
