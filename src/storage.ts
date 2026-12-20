import type { ThemeMode } from './types';

const STORAGE_KEYS = {
  content: 'simple-md:content',
  filename: 'simple-md:filename',
  theme: 'simple-md:theme',
  sourceMode: 'simple-md:sourceMode',
} as const;

export interface StoredState {
  content: string | null;
  filename: string | null;
  theme: ThemeMode | null;
  sourceMode: boolean;
}

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadContent(): string | null {
  return safeGetItem(STORAGE_KEYS.content);
}

export function saveContentImmediate(content: string): boolean {
  cancelPendingContentSave();
  return safeSetItem(STORAGE_KEYS.content, content);
}

export function loadFilename(): string | null {
  const value = safeGetItem(STORAGE_KEYS.filename);
  return value && value.trim().length > 0 ? value : null;
}

export function saveFilename(filename: string): boolean {
  return safeSetItem(STORAGE_KEYS.filename, filename);
}

export function loadTheme(): ThemeMode | null {
  const value = safeGetItem(STORAGE_KEYS.theme);
  if (value === 'light' || value === 'dark') {
    return value;
  }
  return null;
}

export function saveTheme(theme: ThemeMode): boolean {
  return safeSetItem(STORAGE_KEYS.theme, theme);
}

export function getPreferredTheme(): ThemeMode {
  const saved = loadTheme();
  if (saved) return saved;
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore matchMedia errors in restricted environments
  }
  return 'light';
}

export function loadSourceMode(): boolean {
  return safeGetItem(STORAGE_KEYS.sourceMode) === 'true';
}

export function saveSourceMode(enabled: boolean): boolean {
  return safeSetItem(STORAGE_KEYS.sourceMode, enabled ? 'true' : 'false');
}

export function loadStoredState(): StoredState {
  return {
    content: loadContent(),
    filename: loadFilename(),
    theme: loadTheme(),
    sourceMode: loadSourceMode(),
  };
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let pendingContent: string | null = null;
let pendingCallback: ((saved: boolean) => void) | null = null;

export function cancelPendingContentSave(): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  pendingContent = null;
  pendingCallback = null;
}

export function saveContentDebounced(
  content: string,
  delayMs = 400,
  onSaved?: (saved: boolean) => void,
): void {
  pendingContent = content;
  pendingCallback = onSaved ?? null;

  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
  }

  debounceTimer = setTimeout(() => {
    flushPendingContentSave();
  }, delayMs);
}

export function flushPendingContentSave(): boolean {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }

  if (pendingContent === null) {
    return true;
  }

  const contentToSave = pendingContent;
  const callback = pendingCallback;
  pendingContent = null;
  pendingCallback = null;

  const ok = safeSetItem(STORAGE_KEYS.content, contentToSave);
  if (callback) {
    callback(ok);
  }
  return ok;
}
