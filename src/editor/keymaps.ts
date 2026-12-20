import { indentLess, indentMore } from '@codemirror/commands';
import { EditorSelection, Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';

export interface MarkdownKeymapHandlers {
  onToggleSourceMode?: () => void;
  onSaveShortcut?: () => void;
}

function toggleInlineWrap(view: EditorView, marker: string): boolean {
  const markerLen = marker.length;
  const changes = view.state.changeByRange((range) => {
    const { from, to } = range;
    const doc = view.state.doc;
    const selected = doc.sliceString(from, to);

    // Case 1: Selection itself starts and ends with the marker
    if (
      selected.length >= markerLen * 2 &&
      selected.startsWith(marker) &&
      selected.endsWith(marker)
    ) {
      const inner = selected.slice(markerLen, selected.length - markerLen);
      return {
        changes: { from, to, insert: inner },
        range: EditorSelection.range(from, from + inner.length),
      };
    }

    // Case 2: Surrounding characters match the marker
    const before = from >= markerLen ? doc.sliceString(from - markerLen, from) : '';
    const after = to + markerLen <= doc.length ? doc.sliceString(to, to + markerLen) : '';
    if (before === marker && after === marker) {
      return {
        changes: [
          { from: from - markerLen, to: from, insert: '' },
          { from: to, to: to + markerLen, insert: '' },
        ],
        range: EditorSelection.range(from - markerLen, to - markerLen),
      };
    }

    // Case 3: Wrap selection (or insert empty markers and place cursor inside)
    if (from === to) {
      return {
        changes: { from, to, insert: `${marker}${marker}` },
        range: EditorSelection.cursor(from + markerLen),
      };
    }

    return {
      changes: { from, to, insert: `${marker}${selected}${marker}` },
      range: EditorSelection.range(from + markerLen, to + markerLen),
    };
  });

  view.dispatch(changes);
  return true;
}

function insertLink(view: EditorView): boolean {
  const changes = view.state.changeByRange((range) => {
    const { from, to } = range;
    const selected = view.state.doc.sliceString(from, to);
    if (selected.length > 0) {
      const insert = `[${selected}](https://)`;
      const urlStart = from + selected.length + 3;
      const urlEnd = urlStart + 'https://'.length;
      return {
        changes: { from, to, insert },
        range: EditorSelection.range(urlStart, urlEnd),
      };
    }
    const insert = '[連結文字](https://)';
    return {
      changes: { from, to, insert },
      range: EditorSelection.range(from + 1, from + 5),
    };
  });

  view.dispatch(changes);
  return true;
}

export function createMarkdownKeymap(handlers: MarkdownKeymapHandlers): Extension {
  return keymap.of([
    {
      key: 'Mod-b',
      run: (view) => toggleInlineWrap(view, '**'),
    },
    {
      key: 'Mod-i',
      run: (view) => toggleInlineWrap(view, '*'),
    },
    {
      key: 'Mod-e',
      run: (view) => toggleInlineWrap(view, '`'),
    },
    {
      key: 'Mod-k',
      run: (view) => insertLink(view),
    },
    {
      key: 'Mod-/',
      run: () => {
        handlers.onToggleSourceMode?.();
        return true;
      },
    },
    {
      key: 'Mod-s',
      run: () => {
        handlers.onSaveShortcut?.();
        return true;
      },
    },
    {
      key: 'Tab',
      run: indentMore,
    },
    {
      key: 'Shift-Tab',
      run: indentLess,
    },
  ]);
}
