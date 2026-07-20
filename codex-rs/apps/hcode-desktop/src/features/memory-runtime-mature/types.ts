export type MemoryRuntimeRequest = (
  method: string,
  params: Record<string, unknown>,
) => Promise<unknown>;

export type MemoryScope =
  | { kind: 'workspace'; workspaceRoot: string }
  | { kind: 'project'; workspaceRoot: string; projectId: string };

export type MemorySource = 'explicitUser' | 'imported';

export interface MemoryEntry {
  id: string;
  scope: MemoryScope;
  title: string;
  content: string;
  tags: string[];
  source: MemorySource;
  createdAt: number;
  updatedAt: number;
  archivedAt: number | null;
}

export interface MemoryDraft {
  title: string;
  content: string;
  tags: string[];
}

export interface MemoryExportDocument {
  formatVersion: number;
  entries: MemoryEntry[];
}

export interface MemoryCapacityStatus {
  observed: number;
  limit: number;
  exact: boolean;
  reason: string | null;
}

export interface MemorySearchSnapshot {
  availability: 'ready';
  entries: MemoryEntry[];
  capacity: MemoryCapacityStatus;
}

export interface MemoryImportPreview {
  export: MemoryExportDocument;
  entryCount: number;
  redactionCount: number;
  warnings: string[];
  fingerprint: string;
}

export interface MemoryPreparedExport {
  document: MemoryExportDocument;
  json: string;
  filename: string;
  redactionCount: number;
}

export type MemoryConfirmation =
  | { kind: 'archive'; entry: MemoryEntry }
  | { kind: 'delete'; entry: MemoryEntry }
  | { kind: 'export'; includeArchived: boolean }
  | { kind: 'import'; preview: MemoryImportPreview };

export interface MemoryRuntimePanelProps {
  request?: MemoryRuntimeRequest;
  workspaceRoot: string;
  projectId?: string | null;
  initialScope?: 'workspace' | 'project';
  className?: string;
  onClose?: () => void;
  onExport?: (prepared: MemoryPreparedExport) => void | Promise<void>;
}
