import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import {
  EditorState,
  Extension,
  Range,
  StateEffect,
  StateField,
} from '@codemirror/state';
import { Decoration, DecorationSet, EditorView } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import {
  BulletWidget,
  CodeLangBadgeWidget,
  HrWidget,
  ImageWidget,
  isSafeUrl,
  LinkIconWidget,
  TableWidget,
  TaskCheckboxWidget,
} from './widgets';

export const setSourceModeEffect = StateEffect.define<boolean>();
export const setFocusEffect = StateEffect.define<boolean>();

export function createSourceModeField(initialSourceMode: boolean): StateField<boolean> {
  return StateField.define<boolean>({
    create: () => initialSourceMode,
    update(value, tr) {
      for (const effect of tr.effects) {
        if (effect.is(setSourceModeEffect)) {
          return effect.value;
        }
      }
      return value;
    },
  });
}

const focusField = StateField.define<boolean>({
  create: () => false,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setFocusEffect)) {
        return effect.value;
      }
    }
    return value;
  },
});

function isSelectionInRange(state: EditorState, from: number, to: number): boolean {
  if (!state.field(focusField)) return false;
  for (const range of state.selection.ranges) {
    if (range.from <= to && range.to >= from) {
      return true;
    }
  }
  return false;
}

function isSelectionOnLines(state: EditorState, from: number, to: number): boolean {
  if (!state.field(focusField)) return false;
  const startLine = state.doc.lineAt(from);
  const endLine = state.doc.lineAt(to);
  for (const range of state.selection.ranges) {
    if (range.from <= endLine.to && range.to >= startLine.from) {
      return true;
    }
  }
  return false;
}

function getDirectChildren(node: SyntaxNode, name: string): SyntaxNode[] {
  const result: SyntaxNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name === name) {
      result.push(child);
    }
  }
  return result;
}

function getListDepth(node: SyntaxNode): number {
  let depth = 0;
  let curr = node.parent;
  while (curr) {
    if (curr.name === 'BulletList' || curr.name === 'OrderedList') {
      depth++;
    }
    curr = curr.parent;
  }
  return Math.max(0, depth - 1);
}

function stripAngleBrackets(url: string): string {
  const trimmed = url.trim();
  if (trimmed.startsWith('<') && trimmed.endsWith('>')) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function buildLivePreviewDecorations(
  state: EditorState,
  sourceModeField: StateField<boolean>,
): DecorationSet {
  if (state.field(sourceModeField)) {
    return Decoration.none;
  }

  const tree = ensureSyntaxTree(state, state.doc.length, 50) ?? syntaxTree(state);
  const decos: Range<Decoration>[] = [];
  const replacedRanges: Array<[number, number]> = [];

  const tryAddReplace = (from: number, to: number, deco: Decoration): boolean => {
    if (from > to) return false;
    for (const [rFrom, rTo] of replacedRanges) {
      if (from < rTo && to > rFrom) return false;
      if (from === to && from >= rFrom && from <= rTo) return false;
    }
    replacedRanges.push([from, to]);
    decos.push(deco.range(from, to));
    return true;
  };

  tree.iterate({
    enter(nodeRef) {
      const { name, from, to } = nodeRef;
      const node = nodeRef.node;

      // 1. GFM Tables
      if (name === 'Table') {
        const active = isSelectionInRange(state, from, to);
        if (!active) {
          const raw = state.doc.sliceString(from, to);
          tryAddReplace(
            from,
            to,
            Decoration.replace({
              widget: new TableWidget(raw, from),
              block: true,
            }),
          );
          return false;
        }
        const startLine = state.doc.lineAt(from);
        const endLine = state.doc.lineAt(to);
        for (let ln = startLine.number; ln <= endLine.number; ln++) {
          const line = state.doc.line(ln);
          decos.push(Decoration.line({ class: 'cm-md-table-source-line' }).range(line.from));
        }
        return false;
      }

      // 2. Fenced Code Blocks
      if (name === 'FencedCode') {
        const active = isSelectionInRange(state, from, to);
        const startLine = state.doc.lineAt(from);
        const endLine = state.doc.lineAt(to);
        const codeInfo = node.getChild('CodeInfo');
        const lang = codeInfo ? state.doc.sliceString(codeInfo.from, codeInfo.to).trim() : '';
        const codeMarks = getDirectChildren(node, 'CodeMark');
        const lastMark = codeMarks.length >= 2 ? codeMarks[codeMarks.length - 1] : null;
        const hasClosingFence =
          lastMark !== null && state.doc.lineAt(lastMark.from).number > startLine.number;

        if (!active) {
          decos.push(
            Decoration.line({ class: 'cm-md-code-block-line cm-md-code-block-header' }).range(
              startLine.from,
            ),
          );
          tryAddReplace(
            startLine.from,
            startLine.to,
            Decoration.replace({
              widget: new CodeLangBadgeWidget(lang, startLine.from),
            }),
          );

          const firstContent = startLine.number + 1;
          const lastContent = hasClosingFence ? endLine.number - 1 : endLine.number;
          for (let ln = firstContent; ln <= lastContent; ln++) {
            const line = state.doc.line(ln);
            let cls = 'cm-md-code-block-line';
            if (ln === firstContent) cls += ' cm-md-code-block-first';
            if (ln === lastContent) cls += ' cm-md-code-block-last';
            decos.push(Decoration.line({ class: cls }).range(line.from));
          }

          if (hasClosingFence) {
            if (endLine.number > startLine.number + 1) {
              const prevLine = state.doc.line(endLine.number - 1);
              tryAddReplace(prevLine.to, endLine.to, Decoration.replace({}));
            } else {
              tryAddReplace(endLine.from, endLine.to, Decoration.replace({}));
            }
          }
        } else {
          for (let ln = startLine.number; ln <= endLine.number; ln++) {
            const line = state.doc.line(ln);
            const isFence =
              ln === startLine.number || (hasClosingFence && ln === endLine.number);
            let cls = 'cm-md-code-block-line';
            if (isFence) cls += ' cm-md-code-fence';
            if (ln === startLine.number) cls += ' cm-md-code-block-first';
            if (ln === endLine.number) cls += ' cm-md-code-block-last';
            decos.push(Decoration.line({ class: cls }).range(line.from));
          }
        }
        return false;
      }

      // 3. Horizontal Rules
      if (name === 'HorizontalRule') {
        const active = isSelectionOnLines(state, from, to);
        const line = state.doc.lineAt(from);
        if (!active) {
          decos.push(Decoration.line({ class: 'cm-md-hr-line' }).range(line.from));
          tryAddReplace(from, to, Decoration.replace({ widget: new HrWidget(from) }));
        } else {
          decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(from, to));
        }
        return false;
      }

      // 4. ATX Headings (# to ######)
      if (name.startsWith('ATXHeading')) {
        const level = Number.parseInt(name.slice('ATXHeading'.length), 10);
        if (level >= 1 && level <= 6) {
          const line = state.doc.lineAt(from);
          decos.push(
            Decoration.line({ class: `cm-md-heading cm-md-h${level}` }).range(line.from),
          );
          const active = isSelectionOnLines(state, from, to);
          const marks = getDirectChildren(node, 'HeaderMark');
          marks.forEach((mark, idx) => {
            if (!active) {
              if (idx === 0) {
                const afterChar = state.doc.sliceString(mark.to, mark.to + 1);
                const hideTo = afterChar === ' ' || afterChar === '\t' ? mark.to + 1 : mark.to;
                tryAddReplace(mark.from, hideTo, Decoration.replace({}));
              } else {
                const beforeChar = state.doc.sliceString(mark.from - 1, mark.from);
                const hideFrom =
                  beforeChar === ' ' || beforeChar === '\t' ? mark.from - 1 : mark.from;
                tryAddReplace(hideFrom, mark.to, Decoration.replace({}));
              }
            } else {
              decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(mark.from, mark.to));
            }
          });
        }
        return;
      }

      // 5. Blockquotes (including nested)
      if (name === 'Blockquote') {
        if (node.parent?.name === 'Blockquote') {
          return;
        }
        const startLine = state.doc.lineAt(from);
        const endLine = state.doc.lineAt(to);
        for (let ln = startLine.number; ln <= endLine.number; ln++) {
          const line = state.doc.line(ln);
          const match = line.text.match(/^(\s*(?:>[ \t]?)+)/);
          const depthCount = match ? (match[1].match(/>/g)?.length ?? 1) : 1;
          const depth = Math.min(3, Math.max(1, depthCount));
          decos.push(
            Decoration.line({
              class: `cm-md-blockquote cm-md-blockquote-depth-${depth}`,
            }).range(line.from),
          );

          if (match) {
            const active = isSelectionOnLines(state, line.from, line.to);
            const prefixEnd = line.from + match[1].length;
            if (!active) {
              tryAddReplace(line.from, prefixEnd, Decoration.replace({}));
            } else {
              decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(line.from, prefixEnd));
            }
          }
        }
        return;
      }

      // 6. Lists & Task Lists
      if (name === 'ListItem') {
        const listMark = node.getChild('ListMark');
        if (!listMark) return;

        const line = state.doc.lineAt(listMark.from);
        const active = isSelectionOnLines(state, line.from, line.to);
        const markText = state.doc.sliceString(listMark.from, listMark.to);
        const isUnordered = markText === '-' || markText === '*' || markText === '+';

        // Check for GFM task marker right after list mark (`- [ ] ` / `- [x] `)
        const afterMarkText = line.text.slice(listMark.to - line.from);
        const taskMatch = afterMarkText.match(/^([ \t]+)(\[[ xX]\])(?=[ \t]|$)/);

        if (taskMatch) {
          const checked = taskMatch[2] === '[x]' || taskMatch[2] === '[X]';
          const markerPos = listMark.to + taskMatch[1].length;
          const markerEnd = markerPos + 3;
          const lineClass = checked
            ? 'cm-md-list-line cm-md-task-line cm-md-task-checked'
            : 'cm-md-list-line cm-md-task-line';
          decos.push(Decoration.line({ class: lineClass }).range(line.from));

          if (!active) {
            tryAddReplace(
              listMark.from,
              markerEnd,
              Decoration.replace({
                widget: new TaskCheckboxWidget(checked, markerPos),
              }),
            );
          } else {
            decos.push(
              Decoration.mark({ class: 'cm-md-mark' }).range(listMark.from, markerEnd),
            );
          }
          return;
        }

        decos.push(Decoration.line({ class: 'cm-md-list-line' }).range(line.from));
        if (isUnordered) {
          if (!active) {
            const depth = getListDepth(node);
            tryAddReplace(
              listMark.from,
              listMark.to,
              Decoration.replace({
                widget: new BulletWidget(depth),
              }),
            );
          } else {
            decos.push(
              Decoration.mark({ class: 'cm-md-mark' }).range(listMark.from, listMark.to),
            );
          }
        } else {
          decos.push(
            Decoration.mark({ class: 'cm-md-list-number' }).range(listMark.from, listMark.to),
          );
        }
        return;
      }

      // 7. Inline Formatting: Bold, Italic, Strikethrough, InlineCode
      if (name === 'StrongEmphasis') {
        decos.push(Decoration.mark({ class: 'cm-md-bold' }).range(from, to));
        const active = isSelectionInRange(state, from, to);
        for (const mark of getDirectChildren(node, 'EmphasisMark')) {
          if (!active) {
            tryAddReplace(mark.from, mark.to, Decoration.replace({}));
          } else {
            decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(mark.from, mark.to));
          }
        }
        return;
      }

      if (name === 'Emphasis') {
        decos.push(Decoration.mark({ class: 'cm-md-italic' }).range(from, to));
        const active = isSelectionInRange(state, from, to);
        for (const mark of getDirectChildren(node, 'EmphasisMark')) {
          if (!active) {
            tryAddReplace(mark.from, mark.to, Decoration.replace({}));
          } else {
            decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(mark.from, mark.to));
          }
        }
        return;
      }

      if (name === 'Strikethrough') {
        decos.push(Decoration.mark({ class: 'cm-md-strike' }).range(from, to));
        const active = isSelectionInRange(state, from, to);
        for (const mark of getDirectChildren(node, 'StrikethroughMark')) {
          if (!active) {
            tryAddReplace(mark.from, mark.to, Decoration.replace({}));
          } else {
            decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(mark.from, mark.to));
          }
        }
        return;
      }

      if (name === 'InlineCode') {
        decos.push(Decoration.mark({ class: 'cm-md-inline-code' }).range(from, to));
        const active = isSelectionInRange(state, from, to);
        for (const mark of getDirectChildren(node, 'CodeMark')) {
          if (!active) {
            tryAddReplace(mark.from, mark.to, Decoration.replace({}));
          } else {
            decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(mark.from, mark.to));
          }
        }
        return;
      }

      // 8. Links `[text](url)`
      if (name === 'Link') {
        const marks = getDirectChildren(node, 'LinkMark');
        const urlNode = node.getChild('URL');
        const openBracket = marks.find(
          (m) => state.doc.sliceString(m.from, m.to) === '[',
        );
        const closeBracket = marks.find(
          (m) => state.doc.sliceString(m.from, m.to) === ']',
        );
        const url = urlNode
          ? stripAngleBrackets(state.doc.sliceString(urlNode.from, urlNode.to))
          : '';
        const active = isSelectionInRange(state, from, to);

        if (!active && openBracket && closeBracket && url) {
          tryAddReplace(openBracket.from, openBracket.to, Decoration.replace({}));
          if (openBracket.to < closeBracket.from) {
            decos.push(
              Decoration.mark({
                class: 'cm-md-link',
                attributes: {
                  'data-href': url,
                  title: `${url} (Cmd/Ctrl+Click 開啟連結)`,
                },
              }).range(openBracket.to, closeBracket.from),
            );
          }
          tryAddReplace(
            closeBracket.from,
            to,
            Decoration.replace({
              widget: new LinkIconWidget(url),
            }),
          );
        } else {
          for (const mark of marks) {
            decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(mark.from, mark.to));
          }
          if (openBracket && closeBracket && openBracket.to < closeBracket.from) {
            decos.push(
              Decoration.mark({ class: 'cm-md-link' }).range(
                openBracket.to,
                closeBracket.from,
              ),
            );
          }
          if (urlNode) {
            decos.push(
              Decoration.mark({ class: 'cm-md-link-url' }).range(urlNode.from, urlNode.to),
            );
          }
        }
        return;
      }

      // 9. Images `![alt](url)`
      if (name === 'Image') {
        const marks = getDirectChildren(node, 'LinkMark');
        const urlNode = node.getChild('URL');
        const openMark = marks[0];
        const closeBracket = marks.find(
          (m) => state.doc.sliceString(m.from, m.to) === ']',
        );
        const alt =
          openMark && closeBracket && openMark.to <= closeBracket.from
            ? state.doc.sliceString(openMark.to, closeBracket.from)
            : '';
        const url = urlNode
          ? stripAngleBrackets(state.doc.sliceString(urlNode.from, urlNode.to))
          : '';
        const active = isSelectionOnLines(state, from, to);

        if (!active && url) {
          const line = state.doc.lineAt(from);
          const standalone =
            line.text.trim() === state.doc.sliceString(from, to).trim();
          tryAddReplace(
            from,
            to,
            Decoration.replace({
              widget: new ImageWidget(url, alt, from, standalone),
            }),
          );
          return false;
        }

        for (const mark of marks) {
          decos.push(Decoration.mark({ class: 'cm-md-mark' }).range(mark.from, mark.to));
        }
        if (urlNode) {
          decos.push(
            Decoration.mark({ class: 'cm-md-link-url' }).range(urlNode.from, urlNode.to),
          );
        }
        return false;
      }
    },
  });

  return Decoration.set(decos, true);
}

/**
 * Creates the full Typora-style live preview extension bundle:
 * - Source mode state field + root class toggle
 * - Live preview decorations state field (supports multi-line block widgets)
 * - Cmd/Ctrl+Click link handler
 */
export function createLivePreviewExtension(sourceModeField: StateField<boolean>): Extension {
  const livePreviewField = StateField.define<DecorationSet>({
    create(state) {
      return buildLivePreviewDecorations(state, sourceModeField);
    },
    update(decorations, tr) {
      if (
        tr.docChanged ||
        tr.selection ||
        tr.effects.some((e) => e.is(setSourceModeEffect) || e.is(setFocusEffect)) ||
        syntaxTree(tr.state) !== syntaxTree(tr.startState)
      ) {
        return buildLivePreviewDecorations(tr.state, sourceModeField);
      }
      return decorations;
    },
    provide: (field) => EditorView.decorations.from(field),
  });

  const modeAttributes = EditorView.editorAttributes.from(sourceModeField, (isSource) => ({
    class: isSource ? 'cm-source-mode' : 'cm-live-preview',
  }));

  const domHandlers = EditorView.domEventHandlers({
    focus(_event, view) {
      if (!view.state.field(focusField)) {
        view.dispatch({ effects: setFocusEffect.of(true) });
      }
      return false;
    },
    blur(_event, view) {
      if (view.state.field(focusField)) {
        view.dispatch({ effects: setFocusEffect.of(false) });
      }
      return false;
    },
    mousedown(event) {
      if (!(event.metaKey || event.ctrlKey)) return false;
      const target = event.target as HTMLElement | null;
      const linkEl = target?.closest('.cm-md-link') as HTMLElement | null;
      const href = linkEl?.getAttribute('data-href');
      if (href && isSafeUrl(href)) {
        event.preventDefault();
        window.open(href, '_blank', 'noopener,noreferrer');
        return true;
      }
      return false;
    },
  });

  return [focusField, livePreviewField, modeAttributes, domHandlers];
}
