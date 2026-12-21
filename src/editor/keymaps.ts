import { indentLess, indentMore } from '@codemirror/commands';
import { EditorSelection, Extension, Text } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';

export interface MarkdownKeymapHandlers {
  onToggleSourceMode?: () => void;
  onSaveShortcut?: () => void;
}

function countStars(doc: Text, pos: number, dir: -1 | 1): number {
  let n = 0;
  for (let i = dir < 0 ? pos - 1 : pos; i >= 0 && i < doc.length && doc.sliceString(i, i + 1) === '*'; i += dir) n++;
  return n;
}

function isWrappedOutside(doc: Text, from: number, to: number, marker: string): boolean {
  if (marker === '*') return countStars(doc, from, -1) % 2 === 1 && countStars(doc, to, 1) % 2 === 1;
  if (marker === '**') return countStars(doc, from, -1) >= 2 && countStars(doc, to, 1) >= 2;
  const len = marker.length;
  return from >= len && to + len <= doc.length && doc.sliceString(from - len, from) === marker && doc.sliceString(to, to + len) === marker;
}

function toggleInlineWrap(view: EditorView, marker: string): boolean {
  const len = marker.length, doc = view.state.doc;
  view.dispatch(view.state.changeByRange(({ from, to }) => {
    const sel = doc.sliceString(from, to);
    const inside = sel.length >= len * 2 && sel.startsWith(marker) && sel.endsWith(marker) && !(marker === '*' && sel.startsWith('**') && sel.endsWith('**') && !sel.startsWith('***'));
    if (inside) {
      const inner = sel.slice(len, sel.length - len);
      return { changes: { from, to, insert: inner }, range: EditorSelection.range(from, from + inner.length) };
    }
    if (isWrappedOutside(doc, from, to, marker)) {
      return { changes: [{ from: from - len, to: from, insert: '' }, { from: to, to: to + len, insert: '' }], range: EditorSelection.range(from - len, to - len) };
    }
    if (from === to) return { changes: { from, to, insert: marker + marker }, range: EditorSelection.cursor(from + len) };
    return { changes: { from, to, insert: marker + sel + marker }, range: EditorSelection.range(from + len, to + len) };
  }));
  return true;
}

function insertLink(view: EditorView): boolean {
  view.dispatch(view.state.changeByRange(({ from, to }) => {
    const sel = view.state.doc.sliceString(from, to);
    return sel.length > 0
      ? { changes: { from, to, insert: `[${sel}](https://)` }, range: EditorSelection.range(from + sel.length + 3, from + sel.length + 11) }
      : { changes: { from, to, insert: '[連結文字](https://)' }, range: EditorSelection.range(from + 1, from + 5) };
  }));
  return true;
}

export const createMarkdownKeymap = (handlers: MarkdownKeymapHandlers): Extension =>
  keymap.of([
    { key: 'Mod-b', run: (v) => toggleInlineWrap(v, '**') },
    { key: 'Mod-i', run: (v) => toggleInlineWrap(v, '*') },
    { key: 'Mod-e', run: (v) => toggleInlineWrap(v, '`') },
    { key: 'Mod-k', run: insertLink },
    { key: 'Mod-/', run: () => (handlers.onToggleSourceMode?.(), true) },
    { key: 'Mod-s', run: () => (handlers.onSaveShortcut?.(), true) },
    { key: 'Tab', run: indentMore },
    { key: 'Shift-Tab', run: indentLess },
  ]);
