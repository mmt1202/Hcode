import { describe, expect, it, vi } from 'vitest';

import { DocsRuntimeController, isSafeRelativeDocumentPath } from './controller';

describe('DocsRuntimeController', () => {
  it('loads sources and index status from the real local Docs APIs', async () => {
    const request = vi.fn(async (method: string) => method === 'hcodeDocs/source/list'
      ? { available: true, unavailableReason: null, sources: [{ id: 'sdk', root: 'C:/sdk/docs', label: 'SDK', license: { identifier: 'Apache-2.0', notice: null, sourceUrl: null } }] }
      : { available: true, unavailableReason: null, version: 1, sourceCount: 1, documentCount: 12, indexedBytes: 4096 });
    const snapshot = await new DocsRuntimeController(request).load();
    expect(request.mock.calls.map(([method]) => method)).toEqual(['hcodeDocs/source/list', 'hcodeDocs/index/status']);
    expect(snapshot.sources[0]?.license.identifier).toBe('Apache-2.0');
    expect(snapshot.status.documentCount).toBe(12);
  });

  it('rejects remote roots without making a request', async () => {
    const request = vi.fn();
    const result = await new DocsRuntimeController(request).register({ id: 'remote', root: 'https://example.invalid/docs', label: 'Remote', license: { identifier: 'Apache-2.0', notice: null, sourceUrl: null } });
    expect(result.availability).toBe('unavailable');
    expect(request).not.toHaveBeenCalled();
  });

  it('does not invent results when local search is unavailable', async () => {
    const request = vi.fn(async () => ({ available: false, unavailableReason: 'indexMissing', query: 'Ability', results: [] }));
    const response = await new DocsRuntimeController(request).search({ query: 'Ability', sourceIds: [], projectContext: [], limit: 20 });
    expect(response.availability).toBe('unavailable');
    expect(response.results).toEqual([]);
    expect(response.unavailableReason).toBe('indexMissing');
  });

  it('accepts only source-relative result paths for host navigation', () => {
    expect(isSafeRelativeDocumentPath('guides/ability.md')).toBe(true);
    expect(isSafeRelativeDocumentPath('../secrets.txt')).toBe(false);
    expect(isSafeRelativeDocumentPath('C:/secrets.txt')).toBe(false);
  });
});
