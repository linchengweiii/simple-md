import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { bracketMatching, HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { EditorState } from '@codemirror/state';
import { drawSelection, dropCursor, EditorView, keymap, placeholder } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { EditorCallbacks, EditorController, EditorStats } from '../types';
import { createMarkdownKeymap } from './keymaps';
import { createLivePreviewExtension, createSourceModeField, setSourceModeEffect } from './livePreview';

const editorBaseTheme = EditorView.theme({
  '&.cm-focused': { outline: 'none' },
  '& .cm-cursor, & .cm-dropCursor': { borderLeftColor: 'var(--cursor-color, var(--text-primary))', borderLeftWidth: '2px' },
  '& .cm-content': { caretColor: 'var(--cursor-color, var(--text-primary))' },
});

const codeHighlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword], class: 'tok-keyword' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], class: 'tok-string' },
  { tag: [tags.number, tags.integer, tags.float], class: 'tok-number' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment], class: 'tok-comment' },
  { tag: [tags.variableName, tags.local(tags.variableName)], class: 'tok-variableName' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], class: 'tok-function' },
  { tag: [tags.typeName, tags.className, tags.namespace, tags.tagName], class: 'tok-typeName' },
  { tag: [tags.operator, tags.arithmeticOperator, tags.logicOperator, tags.compareOperator], class: 'tok-operator' },
  { tag: [tags.propertyName, tags.attributeName], class: 'tok-propertyName' },
  { tag: [tags.bool, tags.null, tags.atom, tags.self], class: 'tok-bool' },
  { tag: [tags.punctuation, tags.bracket, tags.separator], class: 'tok-punctuation' },
]);

export function computeStats(content: string): EditorStats {
  const cjk = content.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g)?.length ?? 0;
  const latin = content.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g)?.length ?? 0;
  return { words: cjk + latin, chars: content.length, lines: content.length === 0 ? 1 : content.split(/\r\n|\r|\n/).length };
}

export interface ExtendedEditorCallbacks extends EditorCallbacks {
  onSourceModeChange?: (enabled: boolean) => void;
}

export function createMarkdownEditor(
  parent: HTMLElement,
  initialContent: string,
  initialSourceMode: boolean,
  callbacks: ExtendedEditorCallbacks,
): EditorController {
  const sourceField = createSourceModeField(initialSourceMode);
  let view: EditorView;

  const setSourceMode = (enabled: boolean) => {
    if (view.state.field(sourceField) !== enabled) view.dispatch({ effects: setSourceModeEffect.of(enabled) });
  };

  view = new EditorView({
    parent,
    state: EditorState.create({
      doc: initialContent,
      extensions: [
        history(), drawSelection(), dropCursor(), indentOnInput(), bracketMatching(),
        editorBaseTheme, EditorView.lineWrapping, placeholder('開始撰寫 Markdown 內容…'),
        markdown({ base: markdownLanguage, codeLanguages: languages, addKeymap: true }),
        syntaxHighlighting(codeHighlightStyle),
        sourceField, createLivePreviewExtension(sourceField),
        createMarkdownKeymap({
          onToggleSourceMode: () => { const next = !view.state.field(sourceField); setSourceMode(next); callbacks.onSourceModeChange?.(next); },
          onSaveShortcut: callbacks.onSaveShortcut,
        }),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) { const content = u.state.doc.toString(); callbacks.onChange(content, computeStats(content)); }
        }),
      ],
    }),
  });

  const insertTable = (rows = 3, cols = 3) => {
    const r = Math.max(2, rows), c = Math.max(1, cols);
    const rowLine = `| ${Array(c).fill('').join(' | ')} |`;
    const sepLine = `| ${Array(c).fill('---').join(' | ')} |`;
    const tableMd = [rowLine, sepLine, ...Array(r - 1).fill(rowLine)].join('\n');
    const doc = view.state.doc;
    const head = view.state.selection.main.head;
    const line = doc.lineAt(head);
    const insertAt = line.text.trim() === '' ? line.from : line.to;
    const prefix = insertAt === 0 ? '' : line.text.trim() === '' ? (line.number > 1 && doc.line(line.number - 1).text.trim() !== '' ? '\n' : '') : '\n\n';
    const nextChar = doc.sliceString(insertAt, insertAt + 1);
    const suffix = nextChar === '\n' ? '\n' : '\n\n';
    const tableStart = insertAt + prefix.length;
    const afterTable = tableStart + tableMd.length + 1;
    const isSource = view.state.field(sourceField);

    view.dispatch({
      changes: { from: insertAt, to: insertAt, insert: prefix + tableMd + suffix },
      selection: { anchor: isSource ? tableStart + 2 : Math.min(afterTable, doc.length + prefix.length + tableMd.length + suffix.length) },
    });

    if (isSource) {
      view.focus();
      return;
    }
    requestAnimationFrame(() => {
      const cell = view.dom.querySelector(`.cm-md-table-widget[data-table-from="${tableStart}"] [data-row="0"][data-col="0"]`) as HTMLElement | null;
      cell?.focus();
    });
  };

  return {
    getContent: () => view.state.doc.toString(),
    setContent: (md: string) => {
      if (view.state.doc.toString() !== md) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: md }, selection: { anchor: 0 } });
    },
    setSourceMode,
    isSourceMode: () => view.state.field(sourceField),
    focus: () => view.focus(),
    insertTable,
    destroy: () => view.destroy(),
  };
}
