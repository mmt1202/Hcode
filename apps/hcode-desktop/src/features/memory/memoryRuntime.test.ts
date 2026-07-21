import { describe, expect, it } from "vitest";
import { MemoryRuntime, sanitizeMemoryText, type MemoryExportDocument, type MemoryScope } from "./memoryRuntime";

const scope: MemoryScope = { kind: "workspace", workspaceRoot: "D:/workspace" };

function exportDocument(overrides: Partial<MemoryExportDocument["entries"][number]> = {}): MemoryExportDocument {
  return {
    formatVersion: 1,
    entries: [{
      id: "memory-1",
      scope,
      title: "Build notes",
      content: "Use local toolchain",
      tags: ["harmony"],
      source: "explicitUser",
      createdAt: 1,
      updatedAt: 2,
      archivedAt: null,
      ...overrides,
    }],
  };
}

describe("memory safety boundaries", () => {
  it("redacts assignment-style secrets", () => {
    expect(sanitizeMemoryText("token=abc123 password='secret'")).toBe("token=[REDACTED] password=[REDACTED]");
  });

  it("blocks high-risk credential material", () => {
    expect(sanitizeMemoryText("Authorization: Bearer very-secret")).toBe("[SENSITIVE CONTENT REDACTED]");
  });

  it("previews a same-scope import and redacts before commit", () => {
    const runtime = new MemoryRuntime("ws://127.0.0.1:4222");
    const preview = runtime.previewImport(scope, JSON.stringify(exportDocument({ content: "password=abc" })));
    expect(preview.entryCount).toBe(1);
    expect(preview.redactionCount).toBe(1);
    expect(preview.export.entries[0].content).toBe("password=[REDACTED]");
    expect(preview.fingerprint).toMatch(/^[a-f0-9]{8}$/);
  });

  it("rejects cross-scope imports", () => {
    const runtime = new MemoryRuntime("ws://127.0.0.1:4222");
    const otherScope: MemoryScope = { kind: "workspace", workspaceRoot: "D:/other" };
    expect(() => runtime.previewImport(scope, JSON.stringify(exportDocument({ scope: otherScope })))).toThrow(/scope/);
  });

  it("rejects unsupported format versions", () => {
    const runtime = new MemoryRuntime("ws://127.0.0.1:4222");
    expect(() => runtime.previewImport(scope, JSON.stringify({ ...exportDocument(), formatVersion: 2 }))).toThrow(/formatVersion/);
  });

  it("rejects malformed entry fields before any Runtime call", () => {
    const runtime = new MemoryRuntime("ws://127.0.0.1:4222");
    const malformed = exportDocument() as unknown as { formatVersion: number; entries: Array<Record<string, unknown>> };
    malformed.entries[0].tags = "not-an-array";
    expect(() => runtime.previewImport(scope, JSON.stringify(malformed))).toThrow(/必要字段|无效字段/);
  });
});
