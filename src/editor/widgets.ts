import { EditorView, WidgetType } from '@codemirror/view';

export const isSafeUrl = (url: string): boolean => /^(https?:\/\/|mailto:|\/|#)/i.test(url.trim());

const focusAt = (view: EditorView, pos: number) => {
  view.dispatch({ selection: { anchor: pos } });
  view.focus();
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

class SimpleWidget extends WidgetType {
  constructor(readonly key: string, readonly render: (view: EditorView) => HTMLElement, readonly interactive = true) { super(); }
  eq(o: SimpleWidget) { return this.key === o.key; }
  toDOM(view: EditorView) { return this.render(view); }
  ignoreEvent() { return this.interactive; }
}

export const bulletWidget = (depth: number) =>
  new SimpleWidget(`b:${depth}`, () => {
    const s = el('span', 'cm-md-list-bullet', ['•', '◦', '▪'][Math.min(depth, 2)]);
    s.setAttribute('aria-hidden', 'true');
    return s;
  }, false);

export const hrWidget = (pos: number) =>
  new SimpleWidget(`hr:${pos}`, (view) => {
    const w = el('span', 'cm-md-hr-widget');
    w.title = '點擊編輯分隔線';
    w.appendChild(el('hr', 'cm-md-hr'));
    w.onmousedown = (e) => { e.preventDefault(); focusAt(view, pos); };
    return w;
  });

export const linkIconWidget = (url: string) =>
  new SimpleWidget(`lk:${url}`, () => {
    const b = el('span', 'cm-md-link-icon', '↗');
    b.title = `開啟連結：${url}`;
    b.setAttribute('role', 'link');
    b.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); if (isSafeUrl(url)) window.open(url, '_blank', 'noopener,noreferrer'); };
    return b;
  });

export const codeLangBadgeWidget = (lang: string, pos: number) =>
  new SimpleWidget(`cl:${lang}:${pos}`, (view) => {
    const b = el('span', 'cm-md-code-lang-badge', lang || 'code');
    b.title = '點擊編輯程式碼區塊';
    b.onmousedown = (e) => { e.preventDefault(); focusAt(view, pos); };
    return b;
  });

export const taskCheckboxWidget = (checked: boolean, markerPos: number) =>
  new SimpleWidget(`cb:${checked}:${markerPos}`, (view) => {
    const wrap = el('span', 'cm-md-task-checkbox-wrap');
    const cb = el('input', 'cm-md-task-checkbox');
    cb.type = 'checkbox';
    cb.checked = checked;
    cb.setAttribute('aria-label', checked ? '已完成項目' : '未完成項目');
    cb.onmousedown = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (/^\[[ xX]\]$/.test(view.state.doc.sliceString(markerPos, markerPos + 3))) {
        view.dispatch({ changes: { from: markerPos, to: markerPos + 3, insert: checked ? '[ ]' : '[x]' } });
      }
    };
    cb.onclick = (e) => { e.preventDefault(); e.stopPropagation(); };
    wrap.appendChild(cb);
    return wrap;
  });

export const imageWidget = (url: string, alt: string, pos: number, standalone: boolean) =>
  new SimpleWidget(`img:${url}:${alt}:${pos}:${standalone}`, (view) => {
    const box = el(standalone ? 'div' : 'span', 'cm-md-image-widget');
    box.title = '點擊檢視或編輯圖片語法';
    const img = el('img', 'cm-md-image');
    img.src = url; img.alt = alt; img.loading = 'lazy';
    img.onerror = () => {
      img.remove();
      box.prepend(el('div', 'cm-md-image-fallback', `圖片無法載入：${alt ? `${alt} (${url})` : url}`));
    };
    box.appendChild(img);
    if (standalone && alt) box.appendChild(el('div', 'cm-md-image-caption', alt));
    box.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); focusAt(view, pos); };
    return box;
  });

type CellAlign = 'left' | 'center' | 'right' | null;
interface TableData { headers: string[]; alignments: CellAlign[]; rows: string[][]; }
interface TableHost extends HTMLDivElement { __range?: { from: number; to: number; raw: string }; __cleanup?: () => void; }

function splitTableRow(line: string): string[] {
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
  const headers = splitTableRow(lines[0]);
  const alignments: CellAlign[] = splitTableRow(lines[1]).map((c) =>
    c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : null,
  );
  const rows = lines.slice(2).map(splitTableRow);
  const cols = Math.max(headers.length, alignments.length, ...rows.map((r) => r.length));
  return {
    headers: Array.from({ length: cols }, (_, i) => headers[i] ?? ''),
    alignments: Array.from({ length: cols }, (_, i) => alignments[i] ?? null),
    rows: rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? '')),
  };
}

function serializeTable(data: TableData): string {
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
  return [fmt(data.headers), `| ${data.alignments.map(tok).join(' | ')} |`, ...data.rows.map(fmt)].join('\n');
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

export class TableWidget extends WidgetType {
  constructor(readonly raw: string, readonly from: number, readonly to: number) { super(); }
  eq(o: TableWidget) { return this.raw === o.raw && this.from === o.from && this.to === o.to; }
  updateDOM(dom: HTMLElement) {
    const host = dom as TableHost;
    host.__range = { from: this.from, to: this.to, raw: this.raw };
    return host.contains(document.activeElement);
  }
  destroy(dom: HTMLElement) { (dom as TableHost).__cleanup?.(); }
  ignoreEvent() { return true; }

  toDOM(view: EditorView) {
    const host = el('div', 'cm-md-table-widget') as TableHost;
    host.__range = { from: this.from, to: this.to, raw: this.raw };
    const data = parseTable(this.raw);
    if (!data) { host.appendChild(el('pre', undefined, this.raw)); return host; }

    let timer: number | undefined, dirty = false, composing = false;
    const commit = () => {
      if (timer !== undefined) { window.clearTimeout(timer); timer = undefined; }
      if (!dirty || !host.__range) return;
      dirty = false;
      const next = serializeTable(data);
      if (next === host.__range.raw) return;
      const { from, to } = host.__range;
      host.__range = { from, to: from + next.length, raw: next };
      view.dispatch({ changes: { from, to, insert: next } });
    };
    const schedule = () => { dirty = true; if (timer !== undefined) window.clearTimeout(timer); timer = window.setTimeout(commit, 250); };
    window.addEventListener('beforeunload', commit);
    host.__cleanup = () => { if (timer !== undefined) window.clearTimeout(timer); window.removeEventListener('beforeunload', commit); };

    const getVal = (r: number, c: number) => (r === 0 ? data.headers[c] : data.rows[r - 1][c]) ?? '';
    const setVal = (r: number, c: number, v: string) => { if (r === 0) data.headers[c] = v; else data.rows[r - 1][c] = v; };
    const table = el('table', 'cm-md-table');
    const focusCell = (r: number, c: number) => {
      const target = table.querySelector(`[data-row="${r}"][data-col="${c}"]`) as HTMLElement | null;
      if (!target) return;
      target.focus();
      const sel = window.getSelection();
      if (sel) { const rng = document.createRange(); rng.selectNodeContents(target); rng.collapse(false); sel.removeAllRanges(); sel.addRange(rng); }
    };

    const flush = (r: number, c: number, cell: HTMLElement) => { setVal(r, c, cell.textContent ?? ''); dirty = true; commit(); };
    const addRow = () => { commit(); data.rows.push(Array(data.headers.length).fill('')); dirty = true; commit(); rebuild(); focusCell(data.rows.length, 0); };

    const rebuild = () => {
      table.textContent = '';
      const totalRows = 1 + data.rows.length, totalCols = data.headers.length;
      const makeCell = (tag: 'th' | 'td', r: number, c: number) => {
        const cell = el(tag);
        cell.contentEditable = 'true'; cell.spellcheck = false;
        cell.dataset.row = String(r); cell.dataset.col = String(c);
        if (data.alignments[c]) cell.style.textAlign = data.alignments[c]!;
        renderInline(cell, getVal(r, c));
        cell.onfocus = () => { cell.textContent = getVal(r, c); };
        cell.addEventListener('compositionstart', () => { composing = true; });
        cell.addEventListener('compositionend', () => { composing = false; setVal(r, c, cell.textContent ?? ''); schedule(); });
        cell.oninput = () => { if (!composing) { setVal(r, c, cell.textContent ?? ''); schedule(); } };
        cell.onblur = () => { flush(r, c, cell); renderInline(cell, getVal(r, c)); };
        cell.onkeydown = (e) => {
          if (composing || e.isComposing) return;
          if (e.key === 'Tab') {
            e.preventDefault(); flush(r, c, cell);
            const idx = r * totalCols + c + (e.shiftKey ? -1 : 1);
            if (idx >= totalRows * totalCols) addRow();
            else if (idx >= 0) focusCell(Math.floor(idx / totalCols), idx % totalCols);
          } else if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault(); flush(r, c, cell);
            if (r + 1 < totalRows) focusCell(r + 1, c);
            else { cell.blur(); focusAt(view, Math.min((host.__range?.to ?? this.to) + 1, view.state.doc.length)); }
          }
        };
        return cell;
      };
      const thead = el('thead'), htr = el('tr');
      data.headers.forEach((_, c) => htr.appendChild(makeCell('th', 0, c)));
      thead.appendChild(htr);
      const tbody = el('tbody');
      data.rows.forEach((_, ri) => { const tr = el('tr'); for (let c = 0; c < totalCols; c++) tr.appendChild(makeCell('td', ri + 1, c)); tbody.appendChild(tr); });
      table.append(thead, tbody);
    };

    const bar = el('div', 'cm-md-table-bar');
    const addBtn = (label: string, title: string, fn: () => void) => {
      const b = el('button', 'cm-md-table-btn', label);
      b.type = 'button'; b.title = title;
      b.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); fn(); };
      bar.appendChild(b);
    };
    addBtn('+ 列', '新增一列', addRow);
    addBtn('+ 欄', '新增一欄', () => { commit(); data.headers.push(''); data.alignments.push(null); data.rows.forEach((r) => r.push('')); dirty = true; commit(); rebuild(); focusCell(0, data.headers.length - 1); });
    addBtn('原始碼', '切換編輯表格 Markdown 原始碼', () => { commit(); (document.activeElement as HTMLElement | null)?.blur(); focusAt(view, host.__range?.from ?? this.from); });
    rebuild();
    host.append(bar, table);
    return host;
  }
}
