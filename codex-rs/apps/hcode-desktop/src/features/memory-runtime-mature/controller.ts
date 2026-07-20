import type {
  MemoryCapacityStatus,
  MemoryDraft,
  MemoryEntry,
  MemoryExportDocument,
  MemoryImportPreview,
  MemoryPreparedExport,
  MemoryRuntimeRequest,
  MemoryScope,
  MemorySearchSnapshot,
} from './types';

const API_LIMIT = 200;
const REDACTED = '[REDACTED]';
const BLOCKED = '[SENSITIVE CONTENT REDACTED]';
const HIGH_RISK = [
  /authorization\s*:\s*bearer/i,
  /-----begin (?:openssh )?private key-----/i,
  /(?:^|\W)(?:api[_-]?key|apikey)\s*=/i,
  /(?:^|\W)(?:sk-|ghp_|github_pat_)[a-z0-9_-]+/i,
];
const ASSIGNMENT = /\b((?:password|passwd|secret|token)\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s&,;]*)/gi;

interface EntryResponse { entry: MemoryEntry }
interface SearchResponse { data: MemoryEntry[] }
interface DeleteResponse { deleted: MemoryEntry }
interface ExportResponse { export: MemoryExportDocument }
interface ImportResponse { imported: MemoryEntry[] }

export class MemoryRuntimeUnavailableError extends Error {
  readonly code = 'unavailable';
}

export class MemoryRuntimeController {
  constructor(private readonly request?: MemoryRuntimeRequest) {}

  async search(
    scope: MemoryScope,
    query = '',
    includeArchived = false,
  ): Promise<MemorySearchSnapshot> {
    const response = await this.call<SearchResponse>('hcodeMemory/search', {
      scope,
      query: sanitizeMemoryText(query),
      limit: API_LIMIT,
      includeArchived,
    });
    const entries = response.data.map((entry) => sanitizeEntry(entry));
    return { availability: 'ready', entries, capacity: capacityFor(entries) };
  }

  async get(scope: MemoryScope, id: string): Promise<MemoryEntry> {
    const response = await this.call<EntryResponse>('hcodeMemory/get', { scope, id });
    return sanitizeEntry(response.entry);
  }

  async save(scope: MemoryScope, draft: MemoryDraft): Promise<MemoryEntry> {
    const safe = sanitizeDraft(draft);
    const response = await this.call<EntryResponse>('hcodeMemory/save', {
      scope,
      title: safe.title,
      content: safe.content,
      tags: safe.tags,
    });
    return sanitizeEntry(response.entry);
  }

  async archive(scope: MemoryScope, id: string): Promise<MemoryEntry> {
    const response = await this.call<EntryResponse>('hcodeMemory/archive', { scope, id });
    return sanitizeEntry(response.entry);
  }

  async delete(scope: MemoryScope, id: string): Promise<MemoryEntry> {
    const response = await this.call<DeleteResponse>('hcodeMemory/delete', { scope, id });
    return sanitizeEntry(response.deleted);
  }

  async prepareExport(
    scope: MemoryScope,
    includeArchived: boolean,
  ): Promise<MemoryPreparedExport> {
    const response = await this.call<ExportResponse>('hcodeMemory/export', {
      scope,
      includeArchived,
    });
    let redactionCount = 0;
    const document = sanitizeDocument(response.export, scope, () => { redactionCount += 1; });
    return {
      document,
      json: JSON.stringify(document, null, 2),
      filename: `hcode-memory-${scope.kind}-${new Date().toISOString().slice(0, 10)}.json`,
      redactionCount,
    };
  }

  previewImport(scope: MemoryScope, raw: string): MemoryImportPreview {
    if (new TextEncoder().encode(raw).byteLength > 4 * 1024 * 1024) {
      throw new Error('导入文件超过 4 MiB 安全边界。');
    }
    const parsed = JSON.parse(raw) as unknown;
    assertExportDocument(parsed);
    if (parsed.entries.length > API_LIMIT) throw new Error('导入条目超过 200 条上限。');
    let redactionCount = 0;
    const document = sanitizeDocument(parsed, scope, () => { redactionCount += 1; });
    return {
      export: document,
      entryCount: document.entries.length,
      redactionCount,
      warnings: redactionCount > 0 ? ['检测到敏感字段，已在提交前二次脱敏。'] : [],
      fingerprint: fingerprint(JSON.stringify(document)),
    };
  }

  async commitImport(scope: MemoryScope, preview: MemoryImportPreview): Promise<MemoryEntry[]> {
    const response = await this.call<ImportResponse>('hcodeMemory/import', {
      scope,
      export: preview.export,
    });
    return response.imported.map((entry) => sanitizeEntry(entry));
  }

  private async call<T>(method: string, params: Record<string, unknown>): Promise<T> {
    if (!this.request) {
      throw new MemoryRuntimeUnavailableError(`unavailable: ${method} 未接入当前桌面 Runtime。`);
    }
    try {
      return await this.request(method, params) as T;
    } catch (error) {
      const message = sanitizeMemoryText(error instanceof Error ? error.message : String(error));
      if (/method not found|unknown method|not connected|unavailable/i.test(message)) {
        throw new MemoryRuntimeUnavailableError(`unavailable: ${method} — ${message}`);
      }
      throw error;
    }
  }
}

export function sanitizeMemoryText(value: string): string {
  if (HIGH_RISK.some((pattern) => pattern.test(value))) return BLOCKED;
  return value.replace(ASSIGNMENT, (_match, prefix: string) => `${prefix}${REDACTED}`);
}

function sanitizeDraft(draft: MemoryDraft): MemoryDraft {
  return {
    title: sanitizeMemoryText(draft.title.trim()),
    content: sanitizeMemoryText(draft.content.trim()),
    tags: draft.tags.map((tag) => sanitizeMemoryText(tag.trim())).filter(Boolean).slice(0, 16),
  };
}

function sanitizeEntry(entry: MemoryEntry, onRedaction?: () => void): MemoryEntry {
  const title = sanitizeMemoryText(String(entry.title ?? ''));
  const content = sanitizeMemoryText(String(entry.content ?? ''));
  const tags = Array.isArray(entry.tags) ? entry.tags.map((tag) => sanitizeMemoryText(String(tag))) : [];
  if (title !== entry.title || content !== entry.content || tags.some((tag, index) => tag !== entry.tags[index])) {
    onRedaction?.();
  }
  return { ...entry, title, content, tags };
}

function sanitizeDocument(
  document: MemoryExportDocument,
  scope: MemoryScope,
  onRedaction: () => void,
): MemoryExportDocument {
  if (document.formatVersion !== 1) throw new Error('unavailable: 仅支持 Memory 导出格式版本 1。');
  return {
    formatVersion: 1,
    entries: document.entries.map((entry) => {
      if (!sameScope(entry.scope, scope)) throw new Error('导入/导出内容包含目标 scope 之外的条目。');
      return sanitizeEntry(entry, onRedaction);
    }),
  };
}

function assertExportDocument(value: unknown): asserts value is MemoryExportDocument {
  if (!value || typeof value !== 'object') throw new Error('导入内容不是 Memory JSON 对象。');
  const candidate = value as Partial<MemoryExportDocument>;
  if (candidate.formatVersion !== 1 || !Array.isArray(candidate.entries)) {
    throw new Error('导入内容缺少受支持的 formatVersion/entries。');
  }
  for (const entry of candidate.entries) {
    if (!entry || typeof entry !== 'object') throw new Error('导入条目格式无效。');
    const item = entry as Partial<MemoryEntry>;
    if (typeof item.id !== 'string' || typeof item.title !== 'string' || typeof item.content !== 'string'
      || !Array.isArray(item.tags) || !item.tags.every((tag) => typeof tag === 'string')
      || !item.scope || typeof item.scope !== 'object'
      || !['explicitUser', 'imported'].includes(String(item.source))
      || typeof item.createdAt !== 'number' || typeof item.updatedAt !== 'number'
      || (item.archivedAt !== null && typeof item.archivedAt !== 'number')) {
      throw new Error('导入条目缺少必要字段。');
    }
  }
}

function sameScope(left: MemoryScope, right: MemoryScope): boolean {
  return left.kind === right.kind
    && left.workspaceRoot === right.workspaceRoot
    && (left.kind === 'workspace' || (right.kind === 'project' && left.projectId === right.projectId));
}

function capacityFor(entries: MemoryEntry[]): MemoryCapacityStatus {
  const truncated = entries.length >= API_LIMIT;
  return {
    observed: entries.length,
    limit: API_LIMIT,
    exact: !truncated,
    reason: truncated
      ? 'unavailable: hcodeMemory/search 在 200 条处截断，Runtime 未提供精确容量统计 API。'
      : null,
  };
}

function fingerprint(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
