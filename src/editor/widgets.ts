import { EditorView, WidgetType } from '@codemirror/view';

/**
 * Unordered list bullet widget (replaces `-`, `*`, `+` when line is inactive).
 */
export class BulletWidget extends WidgetType {
  readonly depth: number;

  constructor(depth: number) {
    super();
    this.depth = depth;
  }

  eq(other: BulletWidget): boolean {
    return this.depth === other.depth;
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'cm-md-list-bullet';
    const symbols = ['•', '◦', '▪'];
    span.textContent = symbols[Math.min(this.depth, symbols.length - 1)];
    span.setAttribute('aria-hidden', 'true');
    return span;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

/**
 * Interactive task list checkbox widget (`- [ ]` / `- [x]`).
 * Clicking toggles `[ ]` <-> `[x]` directly in the CodeMirror document
 * without moving the cursor onto the line or breaking live preview.
 */
export class TaskCheckboxWidget extends WidgetType {
  readonly checked: boolean;
  readonly markerPos: number;

  constructor(checked: boolean, markerPos: number) {
    super();
    this.checked = checked;
    this.markerPos = markerPos;
  }

  eq(other: TaskCheckboxWidget): boolean {
    return this.checked === other.checked && this.markerPos === other.markerPos;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement('span');
    wrap.className = 'cm-md-task-checkbox-wrap';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'cm-md-task-checkbox';
    input.checked = this.checked;
    input.setAttribute('aria-label', this.checked ? '已完成項目' : '未完成項目');

    // Prevent CodeMirror from moving cursor into the line on mousedown
    const handleMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const nextChecked = !this.checked;
      const currentSlice = view.state.doc.sliceString(this.markerPos, this.markerPos + 3);
      if (currentSlice === '[ ]' || currentSlice === '[x]' || currentSlice === '[X]') {
        view.dispatch({
          changes: {
            from: this.markerPos,
            to: this.markerPos + 3,
            insert: nextChecked ? '[x]' : '[ ]',
          },
        });
      }
    };

    input.addEventListener('mousedown', handleMouseDown);
    input.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    wrap.appendChild(input);
    return wrap;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * Horizontal rule widget (`---`, `***`, `___`).
 * Clicking moves cursor to the source line to reveal raw markdown.
 */
export class HrWidget extends WidgetType {
  readonly pos: number;

  constructor(pos: number) {
    super();
    this.pos = pos;
  }

  eq(other: HrWidget): boolean {
    return this.pos === other.pos;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement('span');
    wrap.className = 'cm-md-hr-widget';
    wrap.title = '點擊編輯分隔線';

    const hr = document.createElement('hr');
    hr.className = 'cm-md-hr';
    wrap.appendChild(hr);

    wrap.addEventListener('mousedown', (e) => {
      e.preventDefault();
      view.dispatch({
        selection: { anchor: this.pos },
      });
      view.focus();
    });

    return wrap;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * External link icon widget displayed after rendered link text.
 * Plain click opens the URL in a new tab.
 */
export class LinkIconWidget extends WidgetType {
  readonly url: string;

  constructor(url: string) {
    super();
    this.url = url;
  }

  eq(other: LinkIconWidget): boolean {
    return this.url === other.url;
  }

  toDOM(): HTMLElement {
    const btn = document.createElement('span');
    btn.className = 'cm-md-link-icon';
    btn.textContent = '↗';
    btn.title = `開啟連結：${this.url}`;
    btn.setAttribute('role', 'link');
    btn.setAttribute('aria-label', `開啟連結 ${this.url}`);

    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isSafeUrl(this.url)) {
        window.open(this.url, '_blank', 'noopener,noreferrer');
      }
    });

    return btn;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * Image widget (`![alt](url)`).
 * Renders an actual `<img>` with caption and graceful error fallback.
 * Clicking moves cursor to the image syntax to reveal `![alt](url)` for editing.
 */
export class ImageWidget extends WidgetType {
  readonly url: string;
  readonly alt: string;
  readonly pos: number;
  readonly standalone: boolean;

  constructor(url: string, alt: string, pos: number, standalone: boolean) {
    super();
    this.url = url;
    this.alt = alt;
    this.pos = pos;
    this.standalone = standalone;
  }

  eq(other: ImageWidget): boolean {
    return (
      this.url === other.url &&
      this.alt === other.alt &&
      this.pos === other.pos &&
      this.standalone === other.standalone
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const container = document.createElement(this.standalone ? 'div' : 'span');
    container.className = 'cm-md-image-widget';
    container.title = '點擊檢視或編輯圖片語法';

    const img = document.createElement('img');
    img.className = 'cm-md-image';
    img.src = this.url;
    img.alt = this.alt;
    img.loading = 'lazy';

    img.addEventListener('error', () => {
      img.remove();
      const fallback = document.createElement('div');
      fallback.className = 'cm-md-image-fallback';
      fallback.textContent = this.alt
        ? `圖片無法載入：${this.alt} (${this.url})`
        : `圖片無法載入：${this.url}`;
      container.prepend(fallback);
    });

    container.appendChild(img);

    if (this.standalone && this.alt) {
      const caption = document.createElement('div');
      caption.className = 'cm-md-image-caption';
      caption.textContent = this.alt;
      container.appendChild(caption);
    }

    container.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      view.dispatch({
        selection: { anchor: this.pos },
      });
      view.focus();
    });

    return container;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * Language badge widget replacing the opening ```lang fence line when inactive.
 */
export class CodeLangBadgeWidget extends WidgetType {
  readonly lang: string;
  readonly pos: number;

  constructor(lang: string, pos: number) {
    super();
    this.lang = lang;
    this.pos = pos;
  }

  eq(other: CodeLangBadgeWidget): boolean {
    return this.lang === other.lang && this.pos === other.pos;
  }

  toDOM(view: EditorView): HTMLElement {
    const badge = document.createElement('span');
    badge.className = 'cm-md-code-lang-badge';
    badge.textContent = this.lang || 'code';
    badge.title = '點擊編輯程式碼區塊';

    badge.addEventListener('mousedown', (e) => {
      e.preventDefault();
      view.dispatch({
        selection: { anchor: this.pos },
      });
      view.focus();
    });

    return badge;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

type CellAlign = 'left' | 'center' | 'right' | null;

interface ParsedTable {
  headers: string[];
  alignments: CellAlign[];
  rows: string[][];
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i++;
    } else if (trimmed[i] === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += trimmed[i];
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseAlignments(delimiterLine: string): CellAlign[] {
  return splitTableRow(delimiterLine).map((cell) => {
    const c = cell.trim();
    const left = c.startsWith(':');
    const right = c.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return null;
  });
}

function parseMarkdownTable(raw: string): ParsedTable | null {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return null;

  const headers = splitTableRow(lines[0]);
  const alignments = parseAlignments(lines[1]);
  const rows = lines.slice(2).map(splitTableRow);
  return { headers, alignments, rows };
}

/**
 * Safely renders basic inline markdown (`code`, **bold**, *italic*, ~~strike~~, [text](url))
 * into DOM nodes without using innerHTML.
 */
function appendInlineMarkdown(parent: HTMLElement, text: string): void {
  const pattern =
    /(`[^`]+`|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*]+\*|_[^_]+_|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      const code = document.createElement('code');
      code.className = 'cm-md-inline-code';
      code.textContent = token.slice(1, -1);
      parent.appendChild(code);
    } else if (token.startsWith('***') && token.endsWith('***')) {
      const strong = document.createElement('strong');
      const em = document.createElement('em');
      em.textContent = token.slice(3, -3);
      strong.appendChild(em);
      parent.appendChild(strong);
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      parent.appendChild(strong);
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      const del = document.createElement('del');
      del.textContent = token.slice(2, -2);
      parent.appendChild(del);
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      const em = document.createElement('em');
      em.textContent = token.slice(1, -1);
      parent.appendChild(em);
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const a = document.createElement('a');
        a.className = 'cm-md-link';
        a.textContent = linkMatch[1];
        if (isSafeUrl(linkMatch[2])) {
          a.href = linkMatch[2];
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        a.addEventListener('mousedown', (e) => {
          if (e.metaKey || e.ctrlKey) {
            e.stopPropagation();
          }
        });
        parent.appendChild(a);
      } else {
        parent.appendChild(document.createTextNode(token));
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

/**
 * Rendered GFM Table widget.
 * Replaces the markdown table block when cursor is outside.
 * Clicking any row moves the cursor to that row's source line for editing.
 */
export class TableWidget extends WidgetType {
  readonly raw: string;
  readonly from: number;

  constructor(raw: string, from: number) {
    super();
    this.raw = raw;
    this.from = from;
  }

  eq(other: TableWidget): boolean {
    return this.raw === other.raw && this.from === other.from;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'cm-md-table-widget';
    wrapper.title = '點擊編輯表格原始碼';

    const parsed = parseMarkdownTable(this.raw);
    if (!parsed) {
      const pre = document.createElement('pre');
      pre.textContent = this.raw;
      wrapper.appendChild(pre);
      return wrapper;
    }

    const table = document.createElement('table');
    table.className = 'cm-md-table';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    headRow.dataset.lineOffset = '0';
    parsed.headers.forEach((cell, idx) => {
      const th = document.createElement('th');
      const align = parsed.alignments[idx];
      if (align) th.style.textAlign = align;
      appendInlineMarkdown(th, cell);
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    if (parsed.rows.length > 0) {
      const tbody = document.createElement('tbody');
      parsed.rows.forEach((row, rowIdx) => {
        const tr = document.createElement('tr');
        // Header is line 0, delimiter is line 1, body starts at line 2
        tr.dataset.lineOffset = String(rowIdx + 2);
        const colCount = Math.max(parsed.headers.length, row.length);
        for (let colIdx = 0; colIdx < colCount; colIdx++) {
          const td = document.createElement('td');
          const align = parsed.alignments[colIdx];
          if (align) td.style.textAlign = align;
          appendInlineMarkdown(td, row[colIdx] ?? '');
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
    }

    wrapper.appendChild(table);

    wrapper.addEventListener('mousedown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'A' && (e.metaKey || e.ctrlKey)) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();

      const tr = target?.closest('tr') as HTMLTableRowElement | null;
      const lineOffset = tr?.dataset.lineOffset ? Number.parseInt(tr.dataset.lineOffset, 10) : 0;
      const startLine = view.state.doc.lineAt(this.from);
      const targetLineNum = Math.min(startLine.number + lineOffset, view.state.doc.lines);
      const targetLine = view.state.doc.line(targetLineNum);

      view.dispatch({
        selection: { anchor: targetLine.from },
      });
      view.focus();
    });

    return wrapper;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  );
}
