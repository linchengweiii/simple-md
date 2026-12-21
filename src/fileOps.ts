export const DEFAULT_FILENAME = 'untitled.md';
export interface ImportedFile { filename: string; content: string; }
export interface DragDropCallbacks {
  onFileDrop: (file: ImportedFile) => void;
  onDragStateChange?: (isDragging: boolean) => void;
  onError?: (error: Error) => void;
}

const EXT_RE = /\.(md|markdown|txt)$/i;
const MIME_OK = new Set(['text/markdown', 'text/plain', 'text/x-markdown']);
const toErr = (e: unknown) => (e instanceof Error ? e : new Error(String(e)));

export function ensureMdExtension(filename: string): string {
  const stem = filename.replace(/[\\/:*?"<>|]/g, '').trim().replace(EXT_RE, '').trim();
  return stem && !/^\.+$/.test(stem) ? `${stem}.md` : DEFAULT_FILENAME;
}

async function readTextFile(file: File): Promise<ImportedFile> {
  try { return { filename: ensureMdExtension(file.name), content: await file.text() }; }
  catch { throw new Error(`無法讀取檔案「${file.name}」。`); }
}

export function importFile(onLoad: (file: ImportedFile) => void, onError?: (err: Error) => void): void {
  const input = Object.assign(document.createElement('input'), {
    type: 'file',
    accept: '.md,.markdown,.txt,text/markdown,text/plain',
  });
  input.style.display = 'none';
  const done = () => input.remove();
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return done();
    readTextFile(file).then(onLoad, (e) => onError?.(toErr(e))).finally(done);
  });
  input.addEventListener('cancel', done);
  document.body.appendChild(input);
  input.click();
}

export function exportFile(content: string, filename: string): string {
  const finalName = ensureMdExtension(filename);
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: finalName });
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return finalName;
}

export function setupDragAndDrop(target: HTMLElement, cb: DragDropCallbacks): () => void {
  const ac = new AbortController();
  const opts = { signal: ac.signal };
  let depth = 0;
  const hasFiles = (e: DragEvent) => Boolean(e.dataTransfer?.types?.includes('Files'));
  const setDrag = (on: boolean) => { target.classList.toggle('is-drag-over', on); cb.onDragStateChange?.(on); };

  target.addEventListener('dragenter', (e) => { if (hasFiles(e)) { e.preventDefault(); if (++depth === 1) setDrag(true); } }, opts);
  target.addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; } }, opts);
  target.addEventListener('dragleave', (e) => { if (hasFiles(e)) { e.preventDefault(); if ((depth = Math.max(0, depth - 1)) === 0) setDrag(false); } }, opts);
  target.addEventListener('drop', (e) => {
    e.preventDefault();
    depth = 0;
    setDrag(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (!EXT_RE.test(file.name) && !MIME_OK.has(file.type)) {
      return cb.onError?.(new Error(`不支援的檔案格式「${file.name}」，請拖放 .md、.markdown 或 .txt 檔案。`));
    }
    readTextFile(file).then(cb.onFileDrop, (err) => cb.onError?.(toErr(err)));
  }, opts);

  return () => { ac.abort(); setDrag(false); };
}
