import type { HcodeToolAction } from '@generated/app-server/v2/HcodeToolAction';

export type HarmonyRuntimeSection = 'project' | 'toolchain' | 'diagnostics' | 'devices' | 'hilog' | 'runtime' | 'appGallery' | 'migration';
export type RuntimeStatus = 'idle' | 'loading' | 'ready' | 'unavailable' | 'notExecuted' | 'error';

export interface HarmonyRuntimeCommand {
  tool: 'hvigor' | 'ohpm' | 'hdc' | 'hilog';
  program: string;
  args: string[];
  workingDir: string;
  actionDescription: string;
}

export interface HarmonyRuntimeMethods {
  hcodeProjectAnalyze(params: { projectRoot: string }): Promise<HarmonyProjectReport>;
  hcodeToolsDetect(params: { workspaceRoot: string }): Promise<HarmonyToolReport>;
  hcodeToolsBuildCommand(params: { workspaceRoot: string; action: HcodeToolAction }): Promise<HarmonyRuntimeCommand>;
  hcodeDiagnosticsSummarize(params: { tool: 'hvigor' | 'ohpm' | 'hdc' | 'hilog'; status: 'succeeded' | 'failed'; exitCode: number | null; stdout: string; stderr: string }): Promise<HarmonyDiagnosticsReport>;
  hcodeMigrationPlan(params: { sourceRoot: string; targetProject: string }): Promise<HarmonyMigrationPlan>;
  hcodeMigrationGenerate(params: { sourceRoot: string; targetProject: string }): Promise<HarmonyMigrationGenerate>;
}

export interface HarmonyProjectReport {
  projectRoot: string; isHarmonyProject: boolean; projectType: string; moduleCount: number; pageCount: number; componentCount: number; risks: string[]; recommendations: string[]; summary: string;
  appGalleryPreflight?: { releaseReady: boolean; checks: Array<{ id: string; status: string; location: string | null; message: string; remediation: string }> };
  deviceWorkflow?: { toolStatus: string; artifactPath: string | null; bundleName: string | null; abilityName: string | null; actions: HcodeToolAction[] };
}
export interface HarmonyToolReport { reports: Array<{ tool: string; status: 'available' | 'missing'; detected: { resolvedPath: string } | null; candidateCommands: string[] }>; summary: string; }
export interface HarmonyDiagnosticsReport { diagnostics: Array<{ kind: string; severity: string; location: string | null; message: string }>; summary: string; }
export interface HarmonyMigrationPlan { targetProject: string; riskLevel: string; taskCount: number; summary: string; }
export interface HarmonyMigrationGenerate { patchCandidateCount: number; buildStatus: string; writesApplied: boolean; }

export interface HarmonyRuntimeController {
  analyze(projectRoot: string): Promise<HarmonyProjectReport>;
  detectTools(workspaceRoot: string): Promise<HarmonyToolReport>;
  prepareCommand(workspaceRoot: string, action: HcodeToolAction): Promise<HarmonyRuntimeCommand>;
  diagnose(input: { tool: 'hvigor' | 'ohpm' | 'hdc' | 'hilog'; output: string }): Promise<HarmonyDiagnosticsReport>;
  planMigration(sourceRoot: string, targetProject: string): Promise<HarmonyMigrationPlan>;
  generateMigration(sourceRoot: string, targetProject: string): Promise<HarmonyMigrationGenerate>;
}

export interface HarmonyRuntimeProps { controller: HarmonyRuntimeController; workspaceRoot: string | null; initialSection?: HarmonyRuntimeSection; className?: string; onCommandReady?: (command: HarmonyRuntimeCommand) => void; }
