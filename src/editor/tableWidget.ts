import { EditorView, WidgetType } from '@codemirror/view';
import { el, focusAt, isSafeUrl } from './widgets';

type CellAlign = 'left' | 'center' | 'right' | null;
interface TableData { grid: string[][]; aligns: CellAlign[]; }
interface TableHost extends HTMLDivElement {
  __range?: { from: number; to: number; raw: string };
  __cleanup?: () => void;
}

const ICONS: Record<string, string> = {
  'align-left': 'M2 3h10M2 7h7M2 11h9',
  'align-center': 'M2 3h10M4 7h6M3 11h8',
  'align-right': 'M2 3h10M5 7h7M3 11h9',
  'row-above': 'M2 8h10v4H2zM7 2v4M5 4h4',
  'row-below': 'M2 2h10v4H2zM7 8v4M5 10h4',
  'row-del': 'M2 4h10v6H2zM5 7h4',
  'col-left': 'M8 2h4v10H8zM4 5v4M2 7h4',
  'col-right': 'M2 2h4v10H2zM10 5v4M8 7h4',
  'col-del': 'M4 2h6v10H4zM5.5 7h3',
  'table-del': 'M3 4h8M5 4V2.5h4V4M4 4l.6 8h4.8l.6-8',
  source: 'M5 4L2 7l3 3M9 4l3 3-3 3',
};

function makeIcon(path: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 14 14');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.4');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', path);
  svg.appendChild(p);
  return svg;
}

function splitRow(line: string): string[] {
  const s = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  const cells: string[] = [];
  let cur = '', inCode = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|' && !inCode) { cur += '|'; i++; }
    else if (ch === '`') { inCode = !inCode; cur += ch; }
    else if (ch === '|' && !inCode) { cells.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  return [...cells, cur.trim()];
}

function parseTable(raw: string): TableData | null {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const header = splitRow(lines[0]);
  const aligns: CellAlign[] = splitRow(lines[1]).map((c) =>
    c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : null,
  );
  const body = lines.slice(2).map(splitRow);
  const cols = Math.max(header.length, aligns.length, ...body.map((r) => r.length));
  const pad = (r: string[]) => Array.from({ length: cols }, (_, i) => r[i] ?? '');
  return { grid: [pad(header), ...body.map(pad)], aligns: Array.from({ length: cols }, (_, i) => aligns[i] ?? null) };
}

function serializeTable({ grid, aligns }: TableData): string {
  const esc = (text: string) => {
    const clean = text.replace(/\r?\n/g, ' ').trim();
    let out = '', inCode = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (ch === '`') { inCode = !inCode; out += ch; }
      else out += ch === '|' && !inCode && clean[i - 1] !== '\\' ? '\\|' : ch;
    }
    return out;
  };
  const tok = (a: CellAlign) => (a === 'center' ? ':---:' : a === 'right' ? '---:' : a === 'left' ? ':---' : '---');
  const fmt = (cells: string[]) => `| ${cells.map(esc).join(' | ')} |`;
  return [fmt(grid[0]), `| ${aligns.map(tok).join(' | ')} |`, ...grid.slice(1).map(fmt)].join('\n');
}

function renderInline(parent: HTMLElement, text: string): void {
  parent.textContent = '';
  const re = /(`[^`]+`|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|(?<!\w)__[^_]+__(?!\w)|~~[^~]+~~|\*[^*]+\*|(?<!\w)_[^_]+_(?!\w)|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
    const tok = m[0];
    if (tok.startsWith('`')) parent.appendChild(el('code', 'cm-md-inline-code', tok.slice(1, -1)));
    else if (tok.startsWith('***')) { const s = el('strong'); s.appendChild(el('em', undefined, tok.slice(3, -3))); parent.appendChild(s); }
    else if (tok.startsWith('**') || tok.startsWith('__')) parent.appendChild(el('strong', undefined, tok.slice(2, -2)));
    else if (tok.startsWith('~~')) parent.appendChild(el('del', undefined, tok.slice(2, -2)));
    else if (tok.startsWith('*') || tok.startsWith('_')) parent.appendChild(el('em', undefined, tok.slice(1, -1)));
    else {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (lm && isSafeUrl(lm[2])) {
        const a = el('a', 'cm-md-link', lm[1]);
        a.href = lm[2]; a.target = '_blank'; a.rel = 'noopener noreferrer';
        parent.appendChild(a);
      } else parent.appendChild(document.createTextNode(lm ? lm[1] : tok));
    }
    last = re.lastIndex;
  }
  if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
}

function getCaretInfo(cell: HTMLElement): { collapsed: boolean; offset: number; length: number } {
  const len = (cell.textContent ?? '').length;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return { collapsed: true, offset: 0, length: len };
  const range = sel.getRangeAt(0);
  if (!range.collapsed) return { collapsed: false, offset: 0, length: len };
  const pre = range.cloneRange();
  pre.selectNodeContents(cell);
  pre.setEnd(range.startContainer, range.startOffset);
  return { collapsed: true, offset: pre.toString().length, length: len };
}

export class TableWidget extends WidgetType {
  constructor(readonly raw: string, readonly from: number, readonly to: number) { super(); }
  eq(o: TableWidget) { return this.raw === o.raw && this.from === o.from && this.to === o.to; }
  updateDOM(dom: HTMLElement) {
    const host = dom as TableHost;
    host.__range = { from: this.from, to: this.to, raw: this.raw };
    host.dataset.tableFrom = String(this.from);
    return host.contains(document.activeElement);
  }
  destroy(dom: HTMLElement) { (dom as TableHost).__cleanup?.(); }
  ignoreEvent() { return true; }

  toDOM(view: EditorView) {
    const host = el('div', 'cm-md-table-widget') as TableHost;
    host.dataset.tableFrom = String(this.from);
    host.__range = { from: this.from, to: this.to, raw: this.raw };
    const data = parseTable(this.raw);
    if (!data) { host.appendChild(el('pre', undefined, this.raw)); return host; }

    let timer: number | undefined, dirty = false, composing = false;
    let activeRow = 0, activeCol = 0;

    const table = el('table', 'cm-md-table');
    const scroll = el('div', 'cm-md-table-scroll');
    scroll.appendChild(table);
    const bar = el('div', 'cm-md-table-bar');
    const btns = new Map<string, HTMLButtonElement>();

    const setCaret = (target: HTMLElement, pos: 'start' | 'end' | number) => {
      target.focus();
      const sel = window.getSelection();
      if (!sel) return;
      const rng = document.createRange();
      if (typeof pos === 'number' && target.firstChild?.nodeType === Node.TEXT_NODE) {
        const off = Math.min(pos, target.firstChild.textContent?.length ?? 0);
        rng.setStart(target.firstChild, off);
        rng.collapse(true);
      } else {
        rng.selectNodeContents(target);
        rng.collapse(pos === 'start' || pos === 0);
      }
      sel.removeAllRanges();
      sel.addRange(rng);
    };

    const focusLiveCell = (r: number, c: number, pos: 'start' | 'end' | number = 'end') => {
      const root = host.isConnected
        ? table
        : view.dom.querySelector(`.cm-md-table-widget[data-table-from="${host.__range?.from ?? this.from}"]`);
      const target = root?.querySelector(`[data-row="${r}"][data-col="${c}"]`) as HTMLElement | null;
      if (target) setCaret(target, pos);
    };

    const commit = (skipRestore = false) => {
      if (timer !== undefined) { window.clearTimeout(timer); timer = undefined; }
      if (!dirty || !host.__range) return;
      dirty = false;
      const next = serializeTable(data);
      if (next === host.__range.raw) return;
      const activeEl = !skipRestore && document.activeElement instanceof HTMLElement && table.contains(document.activeElement)
        ? document.activeElement
        : null;
      const restore = activeEl?.dataset.row !== undefined
        ? { r: Number(activeEl.dataset.row), c: Number(activeEl.dataset.col), off: getCaretInfo(activeEl).offset }
        : null;
      const { from, to } = host.__range;
      host.__range = { from, to: from + next.length, raw: next };
      view.dispatch({ changes: { from, to, insert: next } });
      if (restore && !host.isConnected) focusLiveCell(restore.r, restore.c, restore.off);
    };
    const schedule = () => { dirty = true; if (timer !== undefined) window.clearTimeout(timer); timer = window.setTimeout(() => commit(), 250); };
    const onUnload = () => commit(true);
    window.addEventListener('beforeunload', onUnload);
    host.__cleanup = () => { if (timer !== undefined) window.clearTimeout(timer); window.removeEventListener('beforeunload', onUnload); };

    const syncBar = () => {
      const a = data.aligns[activeCol] ?? null;
      btns.get('align-left')?.classList.toggle('is-active', a === 'left');
      btns.get('align-center')?.classList.toggle('is-active', a === 'center');
      btns.get('align-right')?.classList.toggle('is-active', a === 'right');
      const rDel = btns.get('row-del');
      if (rDel) rDel.disabled = activeRow === 0;
      const cDel = btns.get('col-del');
      if (cDel) cDel.disabled = data.grid[0].length <= 1;
    };

    const focusCell = (r: number, c: number, caret: 'start' | 'end' = 'end') => focusLiveCell(r, c, caret);

    const flush = (r: number, c: number, cell: HTMLElement, skipRestore = false) => {
      data.grid[r][c] = cell.textContent ?? '';
      dirty = true;
      commit(skipRestore);
    };
    const flushActive = (skipRestore = false) => {
      const elActive = document.activeElement as HTMLElement | null;
      if (elActive && table.contains(elActive) && elActive.dataset.row !== undefined) {
        flush(Number(elActive.dataset.row), Number(elActive.dataset.col), elActive, skipRestore);
      } else commit(skipRestore);
    };
    const exitTable = (dir: -1 | 1, cell?: HTMLElement) => {
      cell?.blur();
      const r = host.__range ?? { from: this.from, to: this.to };
      focusAt(view, dir < 0 ? Math.max(r.from - 1, 0) : Math.min(r.to + 1, view.state.doc.length));
    };

    const mutate = (fn: () => [number, number]) => {
      flushActive(true);
      const [nr, nc] = fn();
      dirty = true;
      commit(true);
      if (host.isConnected) rebuild();
      focusLiveCell(nr, nc, 'end');
    };

    const rebuild = () => {
      table.textContent = '';
      const totalRows = data.grid.length, totalCols = data.grid[0].length;
      const makeCell = (tag: 'th' | 'td', r: number, c: number) => {
        const cell = el(tag);
        cell.contentEditable = 'true'; cell.spellcheck = false;
        cell.dataset.row = String(r); cell.dataset.col = String(c);
        if (data.aligns[c]) cell.style.textAlign = data.aligns[c]!;
        renderInline(cell, data.grid[r][c]);

        cell.onfocus = () => {
          activeRow = r; activeCol = c; syncBar();
          const raw = data.grid[r][c];
          if (cell.children.length > 0 || cell.textContent !== raw) setCaret(cell, (cell.textContent = raw).length);
        };
        cell.addEventListener('compositionstart', () => { composing = true; });
        cell.addEventListener('compositionend', () => { composing = false; data.grid[r][c] = cell.textContent ?? ''; schedule(); });
        cell.oninput = () => { if (!composing) { data.grid[r][c] = cell.textContent ?? ''; schedule(); } };
        cell.onblur = () => { flush(r, c, cell, true); renderInline(cell, data.grid[r][c]); };
        cell.onkeydown = (e) => {
          if (composing || e.isComposing) return;
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
            e.preventDefault(); e.stopPropagation();
            const sel = window.getSelection();
            if (sel) { const rng = document.createRange(); rng.selectNodeContents(cell); sel.removeAllRanges(); sel.addRange(rng); }
            return;
          }
          if (e.key === 'Tab') {
            e.preventDefault();
            const idx = r * totalCols + c + (e.shiftKey ? -1 : 1);
            if (idx >= totalRows * totalCols) mutate(() => { data.grid.push(Array(totalCols).fill('')); return [totalRows, 0]; });
            else if (idx >= 0) { flush(r, c, cell, true); focusCell(Math.floor(idx / totalCols), idx % totalCols); }
          } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            mutate(() => { data.grid.splice(r + 1, 0, Array(totalCols).fill('')); return [r + 1, 0]; });
          } else if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault(); flush(r, c, cell, true);
            if (r + 1 < totalRows) focusCell(r + 1, c);
            else exitTable(1, cell);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault(); flush(r, c, cell, true);
            if (r > 0) focusCell(r - 1, c); else exitTable(-1, cell);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault(); flush(r, c, cell, true);
            if (r + 1 < totalRows) focusCell(r + 1, c); else exitTable(1, cell);
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            const ci = getCaretInfo(cell);
            if (!ci.collapsed) return;
            if (e.key === 'ArrowLeft' && ci.offset === 0) {
              e.preventDefault(); flush(r, c, cell, true);
              const idx = r * totalCols + c - 1;
              if (idx >= 0) focusCell(Math.floor(idx / totalCols), idx % totalCols, 'end'); else exitTable(-1, cell);
            } else if (e.key === 'ArrowRight' && ci.offset >= ci.length) {
              e.preventDefault(); flush(r, c, cell, true);
              const idx = r * totalCols + c + 1;
              if (idx < totalRows * totalCols) focusCell(Math.floor(idx / totalCols), idx % totalCols, 'start'); else exitTable(1, cell);
            }
          } else if (e.key === 'Escape') {
            e.preventDefault(); flush(r, c, cell, true); exitTable(1, cell);
          }
        };
        return cell;
      };

      const thead = el('thead'), htr = el('tr');
      data.grid[0].forEach((_, c) => htr.appendChild(makeCell('th', 0, c)));
      thead.appendChild(htr);
      const tbody = el('tbody');
      for (let r = 1; r < totalRows; r++) {
        const tr = el('tr');
        for (let c = 0; c < totalCols; c++) tr.appendChild(makeCell('td', r, c));
        tbody.appendChild(tr);
      }
      table.append(thead, tbody);
      syncBar();
    };

    const setAlign = (dir: CellAlign) => {
      flushActive(true);
      data.aligns[activeCol] = dir;
      dirty = true;
      commit(true);
      if (host.isConnected) {
        table.querySelectorAll(`[data-col="${activeCol}"]`).forEach((n) => { (n as HTMLElement).style.textAlign = dir ?? ''; });
        syncBar();
      } else {
        focusLiveCell(activeRow, activeCol, 'end');
      }
    };

    const spec: Array<null | [string, string, boolean, () => void]> = [
      ['align-left', '靠左對齊', false, () => setAlign('left')],
      ['align-center', '置中對齊', false, () => setAlign('center')],
      ['align-right', '靠右對齊', false, () => setAlign('right')],
      null,
      ['row-above', '在上方插入列', false, () => mutate(() => { const idx = activeRow === 0 ? 1 : activeRow; data.grid.splice(idx, 0, Array(data.grid[0].length).fill('')); return [idx, activeCol]; })],
      ['row-below', '在下方插入列', false, () => mutate(() => { const idx = activeRow + 1; data.grid.splice(idx, 0, Array(data.grid[0].length).fill('')); return [idx, activeCol]; })],
      ['row-del', '刪除目前列', true, () => { if (activeRow > 0) mutate(() => { data.grid.splice(activeRow, 1); return [Math.min(activeRow, data.grid.length - 1), activeCol]; }); }],
      null,
      ['col-left', '在左側插入欄', false, () => mutate(() => { data.aligns.splice(activeCol, 0, null); data.grid.forEach((r) => r.splice(activeCol, 0, '')); return [activeRow, activeCol]; })],
      ['col-right', '在右側插入欄', false, () => mutate(() => { const idx = activeCol + 1; data.aligns.splice(idx, 0, null); data.grid.forEach((r) => r.splice(idx, 0, '')); return [activeRow, idx]; })],
      ['col-del', '刪除目前欄', true, () => { if (data.grid[0].length > 1) mutate(() => { data.aligns.splice(activeCol, 1); data.grid.forEach((r) => r.splice(activeCol, 1)); return [activeRow, Math.min(activeCol, data.grid[0].length - 1)]; }); }],
      null,
      ['table-del', '刪除整個表格', true, () => {
        if (timer !== undefined) { window.clearTimeout(timer); timer = undefined; }
        dirty = false;
        const r = host.__range ?? { from: this.from, to: this.to };
        const end = view.state.doc.sliceString(r.to, r.to + 1) === '\n' ? r.to + 1 : r.to;
        view.dispatch({ changes: { from: r.from, to: end, insert: '' }, selection: { anchor: r.from } });
        view.focus();
      }],
      ['source', '檢視表格原始碼', false, () => {
        flushActive();
        (document.activeElement as HTMLElement | null)?.blur();
        focusAt(view, host.__range?.from ?? this.from);
      }],
    ];

    for (const item of spec) {
      if (!item) { bar.appendChild(el('span', 'cm-md-table-sep')); continue; }
      const [action, label, danger, fn] = item;
      const b = el('button', `cm-md-table-btn${danger ? ' is-danger' : ''}`);
      b.type = 'button'; b.dataset.action = action; b.title = label; b.setAttribute('aria-label', label);
      b.appendChild(makeIcon(ICONS[action]));
      b.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); if (!b.disabled) fn(); };
      btns.set(action, b);
      bar.appendChild(b);
    }

    rebuild();
    host.append(bar, scroll);
    return host;
  }
}
