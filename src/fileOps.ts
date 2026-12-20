export const DEFAULT_FILENAME = 'untitled.md';

export interface ImportedFile {
  filename: string;
  content: string;
}

export interface DragDropCallbacks {
  onFileDrop: (file: ImportedFile) => void;
  onDragStateChange?: (isDragging: boolean) => void;
  onError?: (error: Error) => void;
}

const ACCEPTED_EXTENSIONS = ['.md', '.markdown', '.txt'];

export function ensureMdExtension(filename: string): string {
  const trimmed = filename.trim();
  if (!trimmed) {
    return DEFAULT_FILENAME;
  }
  if (/\.md$/i.test(trimmed)) {
    return trimmed;
  }
  if (/\.(markdown|txt)$/i.test(trimmed)) {
    return trimmed.replace(/\.(markdown|txt)$/i, '.md');
  }
  return `${trimmed}.md`;
}

export function isSupportedMarkdownFile(file: File): boolean {
  const lowerName = file.name.toLowerCase();
  if (ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return true;
  }
  return (
    file.type === 'text/markdown' ||
    file.type === 'text/plain' ||
    file.type === 'text/x-markdown'
  );
}

export function readTextFile(file: File): Promise<ImportedFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        filename: ensureMdExtension(file.name),
        content: typeof reader.result === 'string' ? reader.result : '',
      });
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error(`Failed to read file "${file.name}".`));
    };
    reader.readAsText(file, 'utf-8');
  });
}

export function newFile(
  currentContent: string,
  confirmDiscard?: () => boolean,
): ImportedFile | null {
  if (currentContent.trim().length > 0 && confirmDiscard && !confirmDiscard()) {
    return null;
  }
  return {
    filename: DEFAULT_FILENAME,
    content: '',
  };
}

export function importFile(
  onLoad: (file: ImportedFile) => void,
  onError?: (error: Error) => void,
): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.md,.markdown,.txt,text/markdown,text/plain';
  input.style.display = 'none';

  const cleanup = () => {
    input.remove();
  };

  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) {
      cleanup();
      return;
    }

    readTextFile(file)
      .then((imported) => {
        onLoad(imported);
      })
      .catch((err) => {
        const error = err instanceof Error ? err : new Error(String(err));
        onError?.(error);
      })
      .finally(cleanup);
  });

  input.addEventListener('cancel', cleanup);
  document.body.appendChild(input);
  input.click();
}

export function exportFile(content: string, filename: string): string {
  const finalName = ensureMdExtension(filename);
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = finalName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Revoke object URL on next tick so download starts reliably across browsers
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return finalName;
}

export function setupDragAndDrop(
  target: HTMLElement,
  callbacks: DragDropCallbacks,
): () => void {
  let dragDepth = 0;

  const hasFiles = (event: DragEvent): boolean => {
    const types = event.dataTransfer?.types;
    return Boolean(types && Array.from(types).includes('Files'));
  };

  const setDragging = (dragging: boolean) => {
    target.classList.toggle('is-drag-over', dragging);
    callbacks.onDragStateChange?.(dragging);
  };

  const handleDragEnter = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth += 1;
    if (dragDepth === 1) {
      setDragging(true);
    }
  };

  const handleDragOver = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDragLeave = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      setDragging(false);
    }
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    dragDepth = 0;
    setDragging(false);

    const file = event.dataTransfer?.files?.[0];
    if (!file) return;

    if (!isSupportedMarkdownFile(file)) {
      callbacks.onError?.(
        new Error(
          `Unsupported file "${file.name}". Please drop a .md, .markdown, or .txt file.`,
        ),
      );
      return;
    }

    readTextFile(file)
      .then((imported) => {
        callbacks.onFileDrop(imported);
      })
      .catch((err) => {
        const error = err instanceof Error ? err : new Error(String(err));
        callbacks.onError?.(error);
      });
  };

  target.addEventListener('dragenter', handleDragEnter);
  target.addEventListener('dragover', handleDragOver);
  target.addEventListener('dragleave', handleDragLeave);
  target.addEventListener('drop', handleDrop);

  return () => {
    target.removeEventListener('dragenter', handleDragEnter);
    target.removeEventListener('dragover', handleDragOver);
    target.removeEventListener('dragleave', handleDragLeave);
    target.removeEventListener('drop', handleDrop);
    setDragging(false);
  };
}
