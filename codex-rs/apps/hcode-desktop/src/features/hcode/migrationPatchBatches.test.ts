import { describe, expect, it } from 'vitest';
import { createMigrationPatchBatches } from './migrationPatchBatches';

describe('migration patch batches', () => {
  it('creates bounded agent turns that require the existing Patch approval path', () => {
    const batches = createMigrationPatchBatches({
      fileCount: 2,
      files: [
        { targetPath: 'entry/src/main/ets/pages/Home.ets', content: `@Entry\nstruct Home {}\n${'x'.repeat(240)}` },
        { targetPath: 'entry/src/main/resources/base/profile/main_pages.json', content: `{"src":["pages/Home"]}\n${'y'.repeat(240)}` },
      ],
    }, 'D:/target', 700);

    expect(batches).toHaveLength(2);
    expect(batches[0].paths).toEqual(['entry/src/main/ets/pages/Home.ets']);
    expect(batches[0].prompt).toContain('现有 Patch/文件审批');
    expect(batches[0].prompt).toContain('D:/target');
    expect(batches[0].prompt).toContain('@Entry');
    expect(batches.every((batch) => batch.prompt.length <= 700)).toBe(true);
  });

  it('rejects a generated file that cannot fit safely in one model turn', () => {
    expect(() => createMigrationPatchBatches({
      fileCount: 1,
      files: [{ targetPath: 'huge.ets', content: 'x'.repeat(2_000) }],
    }, 'D:/target', 500)).toThrow('过大');
  });
});
