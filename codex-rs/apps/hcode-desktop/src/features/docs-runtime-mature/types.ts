export type DocsRuntimeRequest = (method: string, params: Record<string, unknown>) => Promise<unknown>;
export type DocsAvailability = 'ready' | 'unavailable' | 'error';
export type DocsUnavailableReason = 'sourceMissing' | 'sourceNotDirectory' | 'emptyQuery' | 'indexMissing' | 'sourceNotRegistered' | 'capacityExceeded' | 'remoteAccessUnsupported' | 'invalidDocument' | 'ioError' | string;

export interface DocsLicense { identifier: string; notice: string | null; sourceUrl: string | null; }
export interface DocsSource { id: string; root: string; label: string; license: DocsLicense; }
export interface DocsIndexStatus { availability: DocsAvailability; unavailableReason: DocsUnavailableReason | null; version: number | null; sourceCount: number; documentCount: number; indexedBytes: number; }
export interface DocsRuntimeSnapshot { availability: DocsAvailability; unavailableReason: DocsUnavailableReason | null; sources: DocsSource[]; status: DocsIndexStatus; error: string | null; }
export interface DocsIndexOperation { availability: DocsAvailability; unavailableReason: DocsUnavailableReason | null; sourceId: string | null; indexed: number; reused: number; removed: number; skippedOversized: number; documentCount: number; indexedBytes: number; message: string; }
export interface DocsSearchInput { query: string; sourceIds: string[]; projectContext: string[]; limit: number; }
export interface DocsSearchResult { sourceId: string; relativePath: string; title: string; summary: string; score: number; line: number; column: number; sourceUrl: string | null; license: DocsLicense; }
export interface DocsSearchResponse { availability: DocsAvailability; unavailableReason: DocsUnavailableReason | null; query: string; results: DocsSearchResult[]; error: string | null; }
