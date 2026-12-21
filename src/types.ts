export type ThemeMode = 'light' | 'dark';
export interface EditorStats { words: number; chars: number; lines: number; }
export interface EditorController {
  getContent(): string;
  setContent(md: string): void;
  setSourceMode(enabled: boolean): void;
  isSourceMode(): boolean;
  focus(): void;
  insertTable(rows?: number, cols?: number): void;
  destroy(): void;
}
export interface EditorCallbacks {
  onChange: (content: string, stats: EditorStats) => void;
  onSaveShortcut?: () => void;
}
export interface ToolbarActions {
  onNew: () => void;
  onImport: () => void;
  onExport: () => void;
  onLoadSample: () => void;
  onInsertTable: (rows: number, cols: number) => void;
  onToggleSource: () => void;
  onToggleTheme: () => void;
  onRename: (name: string) => void;
}
