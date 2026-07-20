import type { ReactNode } from 'react';

export type WorkspaceToolTab = 'files' | 'changes' | 'terminal' | 'preview';
export type FileChangeKind = 'added' | 'modified' | 'deleted' | 'renamed' | 'untracked';

export interface WorkspaceFileNode {
  path: string;
  name: string;
  kind: 'file' | 'directory';
  children?: WorkspaceFileNode[];
  loading?: boolean;
  changeKind?: FileChangeKind;
}

export interface DiffLine {
  kind: 'context' | 'addition' | 'deletion' | 'meta';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface DiffHunk {
  header: string;
  lines: DiffLine[];
}

export interface WorkspaceDiff {
  id: string;
  oldPath?: string;
  newPath?: string;
  status: FileChangeKind;
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
  binary?: boolean;
}

export type PreviewKind = 'text' | 'markdown' | 'html' | 'image' | 'pdf' | 'binary';
export type PreviewStatus = 'idle' | 'loading' | 'ready' | 'error' | 'stale';

export interface FilePreviewState {
  path: string | null;
  kind: PreviewKind | null;
  status: PreviewStatus;
  content?: string;
  resourceUrl?: string;
  language?: string;
  size?: number;
  modifiedAt?: number;
  error?: string;
}

export interface TerminalSession {
  id: string;
  title: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  command?: string;
  cwd?: string;
  output: string;
  exitCode?: number;
}

export interface ReviewAction {
  id: string;
  label: string;
  tone?: 'default' | 'primary' | 'danger';
  disabled?: boolean;
}

export interface WorkspaceToolsState {
  workspacePath: string | null;
  activeTab: WorkspaceToolTab;
  files: WorkspaceFileNode[];
  expandedPaths: ReadonlySet<string>;
  selectedPath: string | null;
  fileTreeStatus?: 'idle' | 'loading' | 'ready' | 'error';
  fileTreeError?: string;
  changes: WorkspaceDiff[];
  selectedChangeId: string | null;
  preview: FilePreviewState;
  terminals: TerminalSession[];
  activeTerminalId: string | null;
  reviewActions?: ReviewAction[];
  inspectorHeader?: ReactNode;
}

export interface WorkspaceToolsController {
  setActiveTab(tab: WorkspaceToolTab): void;
  toggleDirectory(path: string, expanded: boolean): void | Promise<void>;
  selectFile(path: string): void | Promise<void>;
  refreshFiles?(): void | Promise<void>;
  selectChange(id: string): void;
  openChangePreview?(id: string): void | Promise<void>;
  runReviewAction?(actionId: string, changeId: string | null): void | Promise<void>;
  selectTerminal(id: string): void;
  abortTerminal?(id: string): void | Promise<void>;
  clearTerminalOutput?(id: string): void | Promise<void>;
  refreshPreview?(): void | Promise<void>;
  openPreviewExternal?(): void | Promise<void>;
}
