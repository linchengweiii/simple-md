import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { EditorState } from '@codemirror/state';
import {
  drawSelection,
  dropCursor,
  EditorView,
  keymap,
  placeholder,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { EditorCallbacks, EditorController, EditorStats } from '../types';
import { createMarkdownKeymap } from './keymaps';
import {
  createLivePreviewExtension,
  createSourceModeField,
  setSourceModeEffect,
} from './livePreview';

const editorBaseTheme = EditorView.theme({
  '&.cm-focused': {
    outline: 'none',
  },
  '& .cm-cursor, & .cm-dropCursor': {
    borderLeftColor: 'var(--cursor-color, var(--text-primary))',
    borderLeftWidth: '2px',
  },
  '& .cm-content': {
    caretColor: 'var(--cursor-color, var(--text-primary))',
  },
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

/**
 * Computes word, character, and line counts with CJK + Latin word awareness.
 */
export function computeStats(content: string): EditorStats {
  const cjkMatches = content.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g);
  const latinMatches = content.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  const words = (cjkMatches ? cjkMatches.length : 0) + (latinMatches ? latinMatches.length : 0);
  const chars = content.length;
  const lines = content.length === 0 ? 1 : content.split(/\r\n|\r|\n/).length;
  return { words, chars, lines };
}

export interface ExtendedEditorCallbacks extends EditorCallbacks {
  onSourceModeChange?: (enabled: boolean) => void;
}

/**
 * Creates a Typora-style live-preview Markdown editor backed by CodeMirror 6.
 */
export function createMarkdownEditor(
  parent: HTMLElement,
  initialContent: string,
  initialSourceMode: boolean,
  callbacks: ExtendedEditorCallbacks,
): EditorController {
  const sourceModeField = createSourceModeField(initialSourceMode);

  let view: EditorView;

  const setSourceMode = (enabled: boolean): void => {
    if (view.state.field(sourceModeField) === enabled) return;
    view.dispatch({
      effects: setSourceModeEffect.of(enabled),
    });
  };

  const toggleSourceMode = (): void => {
    const next = !view.state.field(sourceModeField);
    setSourceMode(next);
    callbacks.onSourceModeChange?.(next);
  };

  const state = EditorState.create({
    doc: initialContent,
    extensions: [
      history(),
      drawSelection(),
      dropCursor(),
      indentOnInput(),
      bracketMatching(),
      editorBaseTheme,
      EditorView.lineWrapping,
      placeholder('開始撰寫 Markdown 內容…'),
      markdown({
        base: markdownLanguage,
        codeLanguages: languages,
        addKeymap: true,
      }),
      syntaxHighlighting(codeHighlightStyle),
      sourceModeField,
      createLivePreviewExtension(sourceModeField),
      createMarkdownKeymap({
        onToggleSourceMode: toggleSourceMode,
        onSaveShortcut: callbacks.onSaveShortcut,
      }),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          const content = update.state.doc.toString();
          callbacks.onChange(content, computeStats(content));
        }
      }),
    ],
  });

  view = new EditorView({
    state,
    parent,
  });

  return {
    getContent(): string {
      return view.state.doc.toString();
    },
    setContent(md: string): void {
      const current = view.state.doc.toString();
      if (current === md) return;
      view.dispatch({
        changes: {
          from: 0,
          to: view.state.doc.length,
          insert: md,
        },
        selection: { anchor: 0 },
      });
    },
    setSourceMode,
    isSourceMode(): boolean {
      return view.state.field(sourceModeField);
    },
    focus(): void {
      view.focus();
    },
    destroy(): void {
      view.destroy();
    },
  };
}
