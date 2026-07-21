import { requestAdvancedRuntime } from "../../app-server/advancedRuntimeClient";

export type MemoryScope =
  | { kind: "workspace"; workspaceRoot: string }
  | { kind: "project"; workspaceRoot: string; projectId: string };

export type MemorySource = "explicitUser" | "imported";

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

export interface MemoryImportPreview {
  export: MemoryExportDocument;
  entryCount: number;
  redactionCount: number;
  warnings: string[];
  fingerprint: string;
}

export interface MemorySearchSnapshot {
  entries: MemoryEntry[];
  capacity: { observed: number; limit: number; exact: boolean; reason: string | null };
}

const API_LIMIT = 200;
const REDACTED = "[REDACTED]";
const BLOCKED = "[SENSITIVE CONTENT REDACTED]";
const HIGH_RISK = [
  /authorization\s*:\s*bearer/i,
  /-----begin (?:openssh )?private key-----/i,
  /(?:^|\W)(?:api[_-]?key|apikey)\s*=/i,
  /(?:^|\W)(?:sk-|ghp_|github_pat_)[a-z0-9_-]+/i,
];
const ASSIGNMENT = /\b((?:password|passwd|secret|token)\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s&,;]*)/gi;

export function sanitizeMemoryText(value: string): string {
  if (HIGH_RISK.some((pattern) => pattern.test(value))) return BLOCKED;
  return value.replace(ASSIGNMENT, (_match, prefix: string) => `${prefix}${REDACTED}`);
}

function safeDraft(draft: MemoryDraft): MemoryDraft {
  return {
    title: sanitizeMemoryText(draft.title.trim()),
    content: sanitizeMemoryText(draft.content.trim()),
    tags: draft.tags.map((tag) => sanitizeMemoryText(tag.trim())).filter(Boolean).slice(0, 16),
  };
}

function safeEntry(entry: MemoryEntry): MemoryEntry {
  return {
    ...entry,
    title: sanitizeMemoryText(String(entry.title ?? "")),
    content: sanitizeMemoryText(String(entry.content ?? "")),
    tags: Array.isArray(entry.tags) ? entry.tags.map((tag) => sanitizeMemoryText(String(tag))) : [],
  };
}

function validScope(value: unknown): value is MemoryScope {
  if (!value || typeof value !== "object") return false;
  const scope = value as Partial<MemoryScope>;
  if (scope.kind === "workspace") return typeof scope.workspaceRoot === "string" && scope.workspaceRoot.length > 0;
  return scope.kind === "project"
    && typeof scope.workspaceRoot === "string"
    && scope.workspaceRoot.length > 0
    && typeof scope.projectId === "string"
    && scope.projectId.length > 0;
}

function sameScope(left: MemoryScope, right: MemoryScope) {
  return left.kind === right.kind
    && left.workspaceRoot === right.workspaceRoot
    && (left.kind === "workspace" || (right.kind === "project" && left.projectId === right.projectId));
}

function validateExport(value: unknown): asserts value is MemoryExportDocument {
  if (!value || typeof value !== "object") throw new Error("导入内容不是 Memory JSON 对象");
  const candidate = value as Partial<MemoryExportDocument>;
  if (candidate.formatVersion !== 1 || !Array.isArray(candidate.entries)) throw new Error("仅支持 Memory formatVersion 1");
  if (candidate.entries.length > API_LIMIT) throw new Error("导入条目超过 200 条上限");
  for (const entry of candidate.entries) {
    if (!entry || typeof entry !== "object") throw new Error("导入条目格式无效");
    const item = entry as Partial<MemoryEntry>;
    if (typeof item.id !== "string" || item.id.length === 0
      || typeof item.title !== "string"
      || typeof item.content !== "string"
      || !Array.isArray(item.tags) || !item.tags.every((tag) => typeof tag === "string")
      || !validScope(item.scope)
      || !["explicitUser", "imported"].includes(String(item.source))
      || typeof item.createdAt !== "number" || !Number.isFinite(item.createdAt)
      || typeof item.updatedAt !== "number" || !Number.isFinite(item.updatedAt)
      || (item.archivedAt !== null && (typeof item.archivedAt !== "number" || !Number.isFinite(item.archivedAt)))) {
      throw new Error("导入条目缺少必要字段或包含无效字段");
    }
  }
}

function fingerprint(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export class MemoryRuntime {
  constructor(private readonly url: string) {}

  async search(scope: MemoryScope, query: string, includeArchived: boolean): Promise<MemorySearchSnapshot> {
    const response = await requestAdvancedRuntime<{ data: MemoryEntry[] }>(this.url, "hcodeMemory/search", {
      scope,
      query: sanitizeMemoryText(query),
      limit: API_LIMIT,
      includeArchived,
    });
    if (!Array.isArray(response.data)) throw new Error("hcodeMemory/search 未返回有效 data 数组");
    const entries = response.data.map(safeEntry);
    const exact = entries.length < API_LIMIT;
    return {
      entries,
      capacity: {
        observed: entries.length,
        limit: API_LIMIT,
        exact,
        reason: exact ? null : "搜索结果达到 200 条上限，Runtime 未提供精确总量",
      },
    };
  }

  async get(scope: MemoryScope, id: string) {
    const response = await requestAdvancedRuntime<{ entry: MemoryEntry }>(this.url, "hcodeMemory/get", { scope, id });
    return safeEntry(response.entry);
  }

  async save(scope: MemoryScope, draft: MemoryDraft) {
    const value = safeDraft(draft);
    const response = await requestAdvancedRuntime<{ entry: MemoryEntry }>(this.url, "hcodeMemory/save", { scope, ...value });
    return safeEntry(response.entry);
  }

  async archive(scope: MemoryScope, id: string) {
    const response = await requestAdvancedRuntime<{ entry: MemoryEntry }>(this.url, "hcodeMemory/archive", { scope, id });
    return safeEntry(response.entry);
  }

  async delete(scope: MemoryScope, id: string) {
    const response = await requestAdvancedRuntime<{ deleted: MemoryEntry }>(this.url, "hcodeMemory/delete", { scope, id });
    return safeEntry(response.deleted);
  }

  async prepareExport(scope: MemoryScope, includeArchived: boolean) {
    const response = await requestAdvancedRuntime<{ export: MemoryExportDocument }>(this.url, "hcodeMemory/export", { scope, includeArchived });
    validateExport(response.export);
    let redactionCount = 0;
    const document: MemoryExportDocument = {
      formatVersion: 1,
      entries: response.export.entries.map((entry) => {
        if (!sameScope(entry.scope, scope)) throw new Error("导出内容包含当前 scope 之外的条目");
        const safe = safeEntry(entry);
        if (JSON.stringify(safe) !== JSON.stringify(entry)) redactionCount += 1;
        return safe;
      }),
    };
    return {
      json: JSON.stringify(document, null, 2),
      filename: `hcode-memory-${scope.kind}-${new Date().toISOString().slice(0, 10)}.json`,
      redactionCount,
    };
  }

  previewImport(scope: MemoryScope, raw: string): MemoryImportPreview {
    if (new TextEncoder().encode(raw).byteLength > 4 * 1024 * 1024) throw new Error("导入文件超过 4 MiB 安全边界");
    const parsed = JSON.parse(raw) as unknown;
    validateExport(parsed);
    let redactionCount = 0;
    const document: MemoryExportDocument = {
      formatVersion: 1,
      entries: parsed.entries.map((entry) => {
        if (!sameScope(entry.scope, scope)) throw new Error("导入内容包含目标 scope 之外的条目");
        const safe = safeEntry(entry);
        if (JSON.stringify(safe) !== JSON.stringify(entry)) redactionCount += 1;
        return safe;
      }),
    };
    return {
      export: document,
      entryCount: document.entries.length,
      redactionCount,
      warnings: redactionCount ? ["检测到敏感字段，提交前已二次脱敏"] : [],
      fingerprint: fingerprint(JSON.stringify(document)),
    };
  }

  async commitImport(scope: MemoryScope, preview: MemoryImportPreview) {
    validateExport(preview.export);
    for (const entry of preview.export.entries) {
      if (!sameScope(entry.scope, scope)) throw new Error("导入确认内容包含目标 scope 之外的条目");
    }
    const response = await requestAdvancedRuntime<{ imported: MemoryEntry[] }>(this.url, "hcodeMemory/import", {
      scope,
      export: preview.export,
    });
    if (!Array.isArray(response.imported)) throw new Error("hcodeMemory/import 未返回有效 imported 数组");
    return response.imported.map(safeEntry);
  }
}
