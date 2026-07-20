import { describe, expect, it, vi } from 'vitest';

import { MemoryRuntimeController, sanitizeMemoryText } from './controller';
import type { MemoryScope } from './types';

const scope: MemoryScope = {
  kind: 'project',
  workspaceRoot: '/workspace',
  projectId: 'project-a',
};

describe('MemoryRuntimeController', () => {
  it('maps explicit save and scoped search to the real v2 methods', async () => {
    const request = vi.fn(async (method: string, _params: Record<string, unknown>) => {
      if (method === 'hcodeMemory/save') {
        return { entry: entry('memory-1', 'password=server-value') };
      }
      return { data: [entry('memory-1', 'password=server-value')] };
    });
    const controller = new MemoryRuntimeController(request);

    const saved = await controller.save(scope, {
      title: 'Explicit decision',
      content: 'password=local-value',
      tags: ['manual'],
    });
    const snapshot = await controller.search(scope, 'decision', true);

    expect(request).toHaveBeenNthCalledWith(1, 'hcodeMemory/save', {
      scope,
      title: 'Explicit decision',
      content: 'password=[REDACTED]',
      tags: ['manual'],
    });
    expect(request).toHaveBeenNthCalledWith(2, 'hcodeMemory/search', {
      scope,
      query: 'decision',
      limit: 200,
      includeArchived: true,
    });
    expect(saved.content).toBe('password=[REDACTED]');
    expect(snapshot.entries[0].content).toBe('password=[REDACTED]');
  });

  it('never sends an import until the caller explicitly commits a safe preview', async () => {
    const request = vi.fn(async (_method: string, _params: Record<string, unknown>) => ({ imported: [entry('memory-2', 'safe')] }));
    const controller = new MemoryRuntimeController(request);
    const raw = JSON.stringify({
      formatVersion: 1,
      entries: [entry('external-id', 'token=plain-import-value')],
    });

    const preview = controller.previewImport(scope, raw);
    expect(request).not.toHaveBeenCalled();
    expect(JSON.stringify(preview.export)).not.toContain('plain-import-value');

    await controller.commitImport(scope, preview);
    expect(request).toHaveBeenCalledWith('hcodeMemory/import', {
      scope,
      export: preview.export,
    });
  });

  it('sanitizes exports again and reports exact capacity as unavailable when truncated', async () => {
    const entries = Array.from({ length: 200 }, (_, index) =>
      entry(`memory-${index}`, index === 0 ? 'api_key=server-leak' : 'safe'),
    );
    const request = vi.fn(async (method: string, _params: Record<string, unknown>) => {
      if (method === 'hcodeMemory/export') return { export: { formatVersion: 1, entries } };
      return { data: entries };
    });
    const controller = new MemoryRuntimeController(request);

    const exported = await controller.prepareExport(scope, true);
    const snapshot = await controller.search(scope, '', true);

    expect(exported.json).not.toContain('server-leak');
    expect(exported.json).toContain('[SENSITIVE CONTENT REDACTED]');
    expect(snapshot.capacity.exact).toBe(false);
    expect(snapshot.capacity.reason).toContain('unavailable');
  });

  it('uses scope for get archive and delete', async () => {
    const request = vi.fn(async (method: string, _params: Record<string, unknown>) => {
      if (method === 'hcodeMemory/delete') return { deleted: entry('memory-1', 'safe') };
      return { entry: entry('memory-1', 'safe') };
    });
    const controller = new MemoryRuntimeController(request);

    await controller.get(scope, 'memory-1');
    await controller.archive(scope, 'memory-1');
    await controller.delete(scope, 'memory-1');

    expect(request.mock.calls.map(([method]) => method)).toEqual([
      'hcodeMemory/get',
      'hcodeMemory/archive',
      'hcodeMemory/delete',
    ]);
    expect(request.mock.calls.every(([, params]) => params.scope === scope)).toBe(true);
  });
});

describe('sanitizeMemoryText', () => {
  it('redacts assignment values and blocks high-risk credential shapes', () => {
    expect(sanitizeMemoryText('password = "two words"; mode=local')).toBe(
      'password = [REDACTED]; mode=local',
    );
    expect(sanitizeMemoryText('Authorization: Bearer abc123')).toBe(
      '[SENSITIVE CONTENT REDACTED]',
    );
  });
});

function entry(id: string, content: string) {
  return {
    id,
    scope,
    title: 'Decision',
    content,
    tags: ['manual'],
    source: 'explicitUser' as const,
    createdAt: 1_700_000_000,
    updatedAt: 1_700_000_100,
    archivedAt: null,
  };
}
