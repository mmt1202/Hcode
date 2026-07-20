export type MemoryScope = "global" | "project" | "task";

export type MemorySource =
  | "user"
  | "agent"
  | "import"
  | "workspace"
  | "system"
  | "unknown";

export type MemoryStatus = "enabled" | "disabled" | "conflicted";

export interface MemoryRecord {
  id: string;
  title: string;
  content: string;
  scope: MemoryScope;
  scopeId?: string | null;
  scopeLabel?: string | null;
  source: MemorySource;
  sourceLabel?: string | null;
  status: MemoryStatus;
  tags: string[];
  createdAt?: string | null;
  updatedAt?: string | null;
  revision?: string | null;
  conflict?: MemoryConflict | null;
}

export interface MemoryConflict {
  message: string;
  remoteRevision?: string | null;
  localRevision?: string | null;
  detectedAt?: string | null;
}

export interface MemoryQuery {
  search: string;
  scopes: MemoryScope[];
  statuses: MemoryStatus[];
  sources: MemorySource[];
  projectId?: string | null;
  taskId?: string | null;
}

export interface MemoryPage {
  items: MemoryRecord[];
  nextCursor?: string | null;
  total?: number | null;
}

export interface MemoryDraft {
  title: string;
  content: string;
  scope: MemoryScope;
  scopeId?: string | null;
  tags: string[];
  revision?: string | null;
}

export interface MemoryScopeOption {
  id: string;
  label: string;
  scope: Extract<MemoryScope, "project" | "task">;
  description?: string | null;
}

export interface MemoryCapabilities {
  list: boolean;
  read: boolean;
  create: boolean;
  update: boolean;
  toggle: boolean;
  delete: boolean;
  import: boolean;
  export: boolean;
  resolveConflict: boolean;
  scopeOptions: boolean;
}

export type MemoryConflictResolution = "useCurrent" | "useRemote" | "merge";

export interface MemoryExportRequest {
  query: MemoryQuery;
  ids?: string[];
}

export interface MemoryImportRequest {
  file: File;
  scope?: MemoryScope;
  scopeId?: string | null;
}

export interface MemoryCenterController {
  capabilities: MemoryCapabilities;
  list(query: MemoryQuery, cursor?: string | null): Promise<MemoryPage>;
  read?(id: string): Promise<MemoryRecord>;
  create?(draft: MemoryDraft): Promise<MemoryRecord>;
  update?(id: string, draft: MemoryDraft): Promise<MemoryRecord>;
  setEnabled?(id: string, enabled: boolean, revision?: string | null): Promise<MemoryRecord>;
  delete?(id: string, revision?: string | null): Promise<void>;
  import?(request: MemoryImportRequest): Promise<{ imported: number; skipped: number }>;
  export?(request: MemoryExportRequest): Promise<void>;
  resolveConflict?(
    id: string,
    resolution: MemoryConflictResolution,
    draft?: MemoryDraft,
  ): Promise<MemoryRecord>;
  listScopeOptions?(scope: Extract<MemoryScope, "project" | "task">): Promise<MemoryScopeOption[]>;
}

export interface MemoryCenterProps {
  controller: MemoryCenterController;
  initialProjectId?: string | null;
  initialTaskId?: string | null;
  onClose?: () => void;
}

