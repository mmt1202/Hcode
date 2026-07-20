import type { DocsIndexOperation, DocsLicense, DocsRuntimeRequest, DocsRuntimeSnapshot, DocsSearchInput, DocsSearchResponse, DocsSource, DocsUnavailableReason } from './types';

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue => typeof value === 'object' && value !== null ? value as RecordValue : {};
const records = (value: unknown): RecordValue[] => Array.isArray(value) ? value.map(record) : [];
const string = (value: unknown): string | null => typeof value === 'string' ? value : null;
const number = (value: unknown): number => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const reason = (value: unknown): DocsUnavailableReason | null => string(value);
const messageFrom = (error: unknown): string => error instanceof Error ? error.message : String(error);
const isRemoteRoot = (root: string): boolean => /^(?:[a-z][a-z\d+.-]*:\/\/|git@)/i.test(root.trim());
export const isSafeRelativeDocumentPath = (path: string): boolean => {
  const normalized = path.replace(/\\/g, '/');
  return normalized.length > 0 && !normalized.startsWith('/') && !/^[a-z]:\//i.test(normalized) && !normalized.split('/').includes('..');
};

function licenseFrom(value: unknown): DocsLicense { const item = record(value); return { identifier: string(item.identifier) ?? 'unknown', notice: string(item.notice), sourceUrl: string(item.sourceUrl) }; }
function sourceFrom(value: unknown): DocsSource { const item = record(value); return { id: string(item.id) ?? 'unknown', root: string(item.root) ?? '', label: string(item.label) ?? string(item.id) ?? 'unknown', license: licenseFrom(item.license) }; }
function unavailableOperation(unavailableReason: DocsUnavailableReason, message: string): DocsIndexOperation { return { availability: 'unavailable', unavailableReason, sourceId: null, indexed: 0, reused: 0, removed: 0, skippedOversized: 0, documentCount: 0, indexedBytes: 0, message }; }

export function describeUnavailable(value: DocsUnavailableReason | null): string {
  const labels: Record<string, string> = { sourceMissing: '本地来源目录不存在。', sourceNotDirectory: '所选路径不是目录。', emptyQuery: '请输入搜索关键词。', indexMissing: '本地索引尚未建立。', sourceNotRegistered: '该来源尚未登记。', capacityExceeded: '索引已达到安全容量上限。', remoteAccessUnsupported: '仅支持本机目录，Runtime 不会抓取远端内容。', invalidDocument: '文档内容无效或无法解析。', ioError: '本地索引读写失败。' };
  return value ? labels[value] ?? `Runtime 返回 unavailable：${value}` : 'Runtime 当前不可用。';
}

export class DocsRuntimeController {
  constructor(private readonly request: DocsRuntimeRequest) {}

  async load(): Promise<DocsRuntimeSnapshot> {
    try {
      const [sourceValue, statusValue] = await Promise.all([this.request('hcodeDocs/source/list', {}), this.request('hcodeDocs/index/status', {})]);
      const sourceResponse = record(sourceValue); const statusResponse = record(statusValue);
      const sourceAvailable = sourceResponse.available === true; const statusAvailable = statusResponse.available === true;
      const unavailableReason = reason(statusResponse.unavailableReason) ?? reason(sourceResponse.unavailableReason);
      return { availability: sourceAvailable || statusAvailable ? 'ready' : 'unavailable', unavailableReason, sources: records(sourceResponse.sources).map(sourceFrom), status: { availability: statusAvailable ? 'ready' : 'unavailable', unavailableReason: reason(statusResponse.unavailableReason), version: typeof statusResponse.version === 'number' ? statusResponse.version : null, sourceCount: number(statusResponse.sourceCount), documentCount: number(statusResponse.documentCount), indexedBytes: number(statusResponse.indexedBytes) }, error: null };
    } catch (error) {
      return { availability: 'error', unavailableReason: null, sources: [], status: { availability: 'error', unavailableReason: null, version: null, sourceCount: 0, documentCount: 0, indexedBytes: 0 }, error: messageFrom(error) };
    }
  }

  async register(source: DocsSource): Promise<DocsIndexOperation> {
    if (!source.id.trim() || !source.root.trim() || !source.label.trim() || !source.license.identifier.trim()) return unavailableOperation('invalidDocument', '来源 ID、目录、名称与许可证标识均为必填项。');
    if (isRemoteRoot(source.root)) return unavailableOperation('remoteAccessUnsupported', describeUnavailable('remoteAccessUnsupported'));
    try { return this.operationFrom(await this.request('hcodeDocs/source/register', { source }), '来源已登记并完成本地索引。'); }
    catch (error) { return { ...unavailableOperation('ioError', `登记失败：${messageFrom(error)}`), availability: 'error' }; }
  }

  async update(sourceId: string): Promise<DocsIndexOperation> {
    if (!sourceId.trim()) return unavailableOperation('sourceNotRegistered', describeUnavailable('sourceNotRegistered'));
    try { return this.operationFrom(await this.request('hcodeDocs/index/update', { sourceId }), '增量索引已完成。'); }
    catch (error) { return { ...unavailableOperation('ioError', `更新失败：${messageFrom(error)}`), availability: 'error' }; }
  }

  async search(input: DocsSearchInput): Promise<DocsSearchResponse> {
    if (!input.query.trim()) return { availability: 'unavailable', unavailableReason: 'emptyQuery', query: input.query, results: [], error: null };
    try {
      const response = record(await this.request('hcodeDocs/local/search', { query: input.query, sourceIds: input.sourceIds.length ? input.sourceIds : null, projectContext: input.projectContext.length ? input.projectContext : null, limit: Math.max(1, Math.min(100, input.limit)) }));
      const unavailableReason = reason(response.unavailableReason);
      return { availability: response.available === true ? 'ready' : 'unavailable', unavailableReason, query: string(response.query) ?? input.query, results: response.available === true ? records(response.results).map((item) => ({ sourceId: string(item.sourceId) ?? 'unknown', relativePath: string(item.relativePath) ?? '', title: string(item.title) ?? 'Untitled', summary: string(item.summary) ?? '', score: number(item.score), line: Math.max(1, number(item.line)), column: Math.max(1, number(item.column)), sourceUrl: string(item.sourceUrl), license: licenseFrom(item.license) })) : [], error: null };
    } catch (error) { return { availability: 'error', unavailableReason: null, query: input.query, results: [], error: messageFrom(error) }; }
  }

  private operationFrom(value: unknown, successMessage: string): DocsIndexOperation {
    const response = record(value); const unavailableReason = reason(response.unavailableReason);
    if (response.available !== true) return unavailableOperation(unavailableReason ?? 'ioError', describeUnavailable(unavailableReason));
    return { availability: 'ready', unavailableReason: null, sourceId: string(response.sourceId), indexed: number(response.indexed), reused: number(response.reused), removed: number(response.removed), skippedOversized: number(response.skippedOversized), documentCount: number(response.documentCount), indexedBytes: number(response.indexedBytes), message: successMessage };
  }
}
