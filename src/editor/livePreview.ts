import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import { EditorState, Extension, Range, StateEffect, StateField } from '@codemirror/state';
import { Decoration, DecorationSet, EditorView } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import {
  bulletWidget, codeLangBadgeWidget, hrWidget, imageWidget,
  isSafeUrl, linkIconWidget, TableWidget, taskCheckboxWidget,
} from './widgets';

export const setSourceModeEffect = StateEffect.define<boolean>();
const setFocusEffect = StateEffect.define<boolean>();
const boolField = (init: boolean, eff: ReturnType<typeof StateEffect.define<boolean>>) =>
  StateField.define<boolean>({ create: () => init, update: (v, tr) => tr.effects.reduce((a, e) => (e.is(eff) ? e.value : a), v) });

export const createSourceModeField = (initial: boolean) => boolField(initial, setSourceModeEffect);
const focusField = boolField(false, setFocusEffect);

const INLINE_MARKS: Record<string, [string, string]> = {
  StrongEmphasis: ['cm-md-bold', 'EmphasisMark'],
  Emphasis: ['cm-md-italic', 'EmphasisMark'],
  Strikethrough: ['cm-md-strike', 'StrikethroughMark'],
  InlineCode: ['cm-md-inline-code', 'CodeMark'],
};

const inRange = (s: EditorState, from: number, to: number) =>
  s.field(focusField) && s.selection.ranges.some((r) => r.from <= to && r.to >= from);
const onLines = (s: EditorState, from: number, to: number) => inRange(s, s.doc.lineAt(from).from, s.doc.lineAt(to).to);

function children(node: SyntaxNode, name: string): SyntaxNode[] {
  const out: SyntaxNode[] = [];
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.name === name) out.push(c);
  return out;
}

function listDepth(node: SyntaxNode): number {
  let d = 0;
  for (let p = node.parent; p; p = p.parent) if (p.name === 'BulletList' || p.name === 'OrderedList') d++;
  return Math.max(0, d - 1);
}

function buildDecorations(state: EditorState, sourceField: StateField<boolean>): DecorationSet {
  if (state.field(sourceField)) return Decoration.none;
  const doc = state.doc;
  const tree = ensureSyntaxTree(state, doc.length, 50) ?? syntaxTree(state);
  const decos: Range<Decoration>[] = [];
  const replaced: Array<[number, number]> = [];

  const replace = (from: number, to: number, deco: Decoration) => {
    if (from > to || replaced.some(([a, b]) => (from < b && to > a) || (from === to && from >= a && from <= b))) return;
    replaced.push([from, to]);
    decos.push(deco.range(from, to));
  };
  const mark = (from: number, to: number, cls: string, attributes?: Record<string, string>) => {
    if (from < to) decos.push(Decoration.mark({ class: cls, attributes }).range(from, to));
  };
  const lineCls = (pos: number, cls: string) => decos.push(Decoration.line({ class: cls }).range(pos));

  tree.iterate({
    enter({ name, from, to, node }) {
      if (name === 'Table') {
        if (!inRange(state, from, to)) replace(from, to, Decoration.replace({ widget: new TableWidget(doc.sliceString(from, to), from, to), block: true }));
        else for (let ln = doc.lineAt(from).number; ln <= doc.lineAt(to).number; ln++) lineCls(doc.line(ln).from, 'cm-md-table-source-line');
        return false;
      }

      if (name === 'FencedCode') {
        const active = inRange(state, from, to);
        const sLine = doc.lineAt(from), eLine = doc.lineAt(to);
        const info = node.getChild('CodeInfo');
        const lang = info ? doc.sliceString(info.from, info.to).trim() : '';
        const marks = children(node, 'CodeMark');
        const hasClose = marks.length >= 2 && doc.lineAt(marks[marks.length - 1].from).number > sLine.number;
        const first = active ? sLine.number : sLine.number + 1;
        const last = active ? eLine.number : hasClose ? eLine.number - 1 : eLine.number;
        if (!active) {
          lineCls(sLine.from, 'cm-md-code-block-line cm-md-code-block-header');
          replace(sLine.from, sLine.to, Decoration.replace({ widget: codeLangBadgeWidget(lang, sLine.from) }));
          if (hasClose) replace(eLine.number > sLine.number + 1 ? doc.line(eLine.number - 1).to : eLine.from, eLine.to, Decoration.replace({}));
        }
        for (let ln = first; ln <= last; ln++) {
          const fence = active && (ln === sLine.number || (hasClose && ln === eLine.number));
          lineCls(doc.line(ln).from, `cm-md-code-block-line${fence ? ' cm-md-code-fence' : ''}${ln === first ? ' cm-md-code-block-first' : ''}${ln === last ? ' cm-md-code-block-last' : ''}`);
        }
        return false;
      }

      if (name === 'HorizontalRule') {
        lineCls(doc.lineAt(from).from, 'cm-md-hr-line');
        if (!onLines(state, from, to)) replace(from, to, Decoration.replace({ widget: hrWidget(from) }));
        else mark(from, to, 'cm-md-mark');
        return false;
      }

      if (name.startsWith('ATXHeading')) {
        const lvl = Number.parseInt(name.slice(10), 10);
        if (lvl >= 1 && lvl <= 6) {
          lineCls(doc.lineAt(from).from, `cm-md-heading cm-md-h${lvl}`);
          const active = onLines(state, from, to);
          children(node, 'HeaderMark').forEach((m, i) => {
            if (!active) {
              const hf = i > 0 && /[ \t]/.test(doc.sliceString(m.from - 1, m.from)) ? m.from - 1 : m.from;
              const ht = i === 0 && /[ \t]/.test(doc.sliceString(m.to, m.to + 1)) ? m.to + 1 : m.to;
              replace(hf, ht, Decoration.replace({}));
            } else mark(m.from, m.to, 'cm-md-mark');
          });
        }
        return;
      }

      if (name === 'Blockquote' && node.parent?.name !== 'Blockquote') {
        for (let ln = doc.lineAt(from).number; ln <= doc.lineAt(to).number; ln++) {
          const line = doc.line(ln), m = line.text.match(/^(\s*(?:>[ \t]?)+)/);
          const depth = Math.min(3, Math.max(1, m?.[1].match(/>/g)?.length ?? 1));
          lineCls(line.from, `cm-md-blockquote cm-md-blockquote-depth-${depth}`);
          if (m) {
            const end = line.from + m[1].length;
            if (!onLines(state, line.from, line.to)) replace(line.from, end, Decoration.replace({}));
            else mark(line.from, end, 'cm-md-mark');
          }
        }
        return;
      }

      if (name === 'ListItem') {
        const lm = node.getChild('ListMark');
        if (!lm) return;
        const line = doc.lineAt(lm.from), active = onLines(state, line.from, line.to);
        const task = line.text.slice(lm.to - line.from).match(/^([ \t]+)(\[[ xX]\])(?=[ \t]|$)/);
        if (task) {
          const checked = task[2] !== '[ ]', mPos = lm.to + task[1].length;
          lineCls(line.from, `cm-md-list-line cm-md-task-line${checked ? ' cm-md-task-checked' : ''}`);
          if (!active) replace(lm.from, mPos + 3, Decoration.replace({ widget: taskCheckboxWidget(checked, mPos) }));
          else mark(lm.from, mPos + 3, 'cm-md-mark');
          return;
        }
        lineCls(line.from, 'cm-md-list-line');
        if (/^[-*+]$/.test(doc.sliceString(lm.from, lm.to))) {
          if (!active) replace(lm.from, lm.to, Decoration.replace({ widget: bulletWidget(listDepth(node)) }));
          else mark(lm.from, lm.to, 'cm-md-mark');
        } else mark(lm.from, lm.to, 'cm-md-list-number');
        return;
      }

      const inline = INLINE_MARKS[name];
      if (inline) {
        mark(from, to, inline[0]);
        const active = inRange(state, from, to);
        for (const m of children(node, inline[1])) {
          if (!active) replace(m.from, m.to, Decoration.replace({}));
          else mark(m.from, m.to, 'cm-md-mark');
        }
        return;
      }

      if (name === 'Link' || name === 'Image') {
        const marks = children(node, 'LinkMark'), urlNode = node.getChild('URL');
        const open = marks[0], close = marks.find((m) => doc.sliceString(m.from, m.to) === ']');
        const url = urlNode ? doc.sliceString(urlNode.from, urlNode.to).trim().replace(/^<|>$/g, '').trim() : '';
        if (name === 'Image') {
          const alt = open && close && open.to <= close.from ? doc.sliceString(open.to, close.from) : '';
          if (!onLines(state, from, to) && url) {
            replace(from, to, Decoration.replace({ widget: imageWidget(url, alt, from, doc.lineAt(from).text.trim() === doc.sliceString(from, to).trim()) }));
          } else { marks.forEach((m) => mark(m.from, m.to, 'cm-md-mark')); if (urlNode) mark(urlNode.from, urlNode.to, 'cm-md-link-url'); }
          return false;
        }
        const safe = isSafeUrl(url);
        if (!inRange(state, from, to) && open && close && url) {
          replace(open.from, open.to, Decoration.replace({}));
          mark(open.to, close.from, 'cm-md-link', safe ? { 'data-href': url, title: `${url} (Cmd/Ctrl+Click 開啟連結)` } : undefined);
          replace(close.from, to, safe ? Decoration.replace({ widget: linkIconWidget(url) }) : Decoration.replace({}));
        } else {
          marks.forEach((m) => mark(m.from, m.to, 'cm-md-mark'));
          if (open && close) mark(open.to, close.from, 'cm-md-link');
          if (urlNode) mark(urlNode.from, urlNode.to, 'cm-md-link-url');
        }
      }
    },
  });

  return Decoration.set(decos, true);
}

export function createLivePreviewExtension(sourceField: StateField<boolean>): Extension {
  const livePreviewField = StateField.define<DecorationSet>({
    create: (s) => buildDecorations(s, sourceField),
    update: (decos, tr) =>
      tr.docChanged || tr.selection || tr.effects.some((e) => e.is(setSourceModeEffect) || e.is(setFocusEffect)) || syntaxTree(tr.state) !== syntaxTree(tr.startState)
        ? buildDecorations(tr.state, sourceField)
        : decos,
    provide: (f) => EditorView.decorations.from(f),
  });
  const modeAttrs = EditorView.editorAttributes.from(sourceField, (src) => ({ class: src ? 'cm-source-mode' : 'cm-live-preview' }));
  const handlers = EditorView.domEventHandlers({
    focus(_e, v) { if (!v.state.field(focusField)) v.dispatch({ effects: setFocusEffect.of(true) }); return false; },
    blur(_e, v) { if (v.state.field(focusField)) v.dispatch({ effects: setFocusEffect.of(false) }); return false; },
    mousedown(e) {
      if (!(e.metaKey || e.ctrlKey)) return false;
      const href = (e.target as HTMLElement | null)?.closest('.cm-md-link')?.getAttribute('data-href');
      if (href && isSafeUrl(href)) { e.preventDefault(); window.open(href, '_blank', 'noopener,noreferrer'); return true; }
      return false;
    },
  });
  return [focusField, livePreviewField, modeAttrs, handlers];
}
