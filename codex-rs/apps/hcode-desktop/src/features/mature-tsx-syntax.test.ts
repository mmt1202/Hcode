import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import ts from 'typescript';

function parseDiagnostics(relativePath: string): readonly ts.DiagnosticWithLocation[] {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  return (ts.createSourceFile(relativePath, source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TSX) as ts.SourceFile & { parseDiagnostics: readonly ts.DiagnosticWithLocation[] }).parseDiagnostics;
}

describe('mature runtime TSX modules', () => {
  it('parses the agent orchestration runtime', () => {
    expect(parseDiagnostics('./agent-orchestration-runtime-mature/AgentOrchestrationRuntime.tsx')).toEqual([]);
  });

  it('parses the task lifecycle runtime', () => {
    expect(parseDiagnostics('./task-lifecycle-mature/TaskLifecycleMature.tsx')).toEqual([]);
  });
});
