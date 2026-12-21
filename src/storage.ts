import type { ThemeMode } from './types';

const P = 'simple-md:';
const get = (k: string): string | null => { try { return localStorage.getItem(P + k); } catch { return null; } };
const set = (k: string, v: string): boolean => { try { localStorage.setItem(P + k, v); return true; } catch { return false; } };

export const loadContent = (): string | null => get('content');
export const loadFilename = (): string | null => get('filename')?.trim() || null;
export const saveFilename = (name: string): boolean => set('filename', name);
export const saveTheme = (theme: ThemeMode): boolean => set('theme', theme);
export const loadSourceMode = (): boolean => get('sourceMode') === 'true';
export const saveSourceMode = (on: boolean): boolean => set('sourceMode', on ? 'true' : 'false');

export function getPreferredTheme(): ThemeMode {
  const saved = get('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  try { return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch { return 'light'; }
}

let timer: ReturnType<typeof setTimeout> | null = null;
let pending: { content: string; onSaved?: (ok: boolean) => void } | null = null;
const resetTimer = () => { if (timer) clearTimeout(timer); timer = null; };

export function saveContentImmediate(content: string): boolean {
  resetTimer();
  pending = null;
  return set('content', content);
}
export function saveContentDebounced(content: string, delayMs = 400, onSaved?: (ok: boolean) => void): void {
  pending = { content, onSaved };
  resetTimer();
  timer = setTimeout(flushPendingContentSave, delayMs);
}
export function flushPendingContentSave(): boolean {
  resetTimer();
  if (!pending) return true;
  const { content, onSaved } = pending;
  pending = null;
  const ok = set('content', content);
  onSaved?.(ok);
  return ok;
}
