import { EditorView, WidgetType } from '@codemirror/view';

export const isSafeUrl = (url: string): boolean => /^(https?:\/\/|mailto:|\/|#)/i.test(url.trim());

export const focusAt = (view: EditorView, pos: number) => {
  view.dispatch({ selection: { anchor: pos } });
  view.focus();
};

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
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

export { TableWidget } from './tableWidget';
