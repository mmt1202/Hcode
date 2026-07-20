import type { CommandExecResponse } from '@generated/app-server/v2/CommandExecResponse';
import type { HcodeDiagnosticsSummarizeResponse } from '@generated/app-server/v2/HcodeDiagnosticsSummarizeResponse';
import type { HcodeDocsSearchResponse } from '@generated/app-server/v2/HcodeDocsSearchResponse';
import type { HcodeMigrationGenerateResponse } from '@generated/app-server/v2/HcodeMigrationGenerateResponse';
import type { HcodeMigrationPlanResponse } from '@generated/app-server/v2/HcodeMigrationPlanResponse';
import type { HcodeProjectAnalyzeResponse } from '@generated/app-server/v2/HcodeProjectAnalyzeResponse';
import type { HcodeToolAction } from '@generated/app-server/v2/HcodeToolAction';
import type { HcodeToolsDetectResponse } from '@generated/app-server/v2/HcodeToolsDetectResponse';

export type HarmonyWorkbenchSection = 'overview' | 'toolchain' | 'diagnostics' | 'devices' | 'logs' | 'docs' | 'migration' | 'preview' | 'appgallery';

export interface HarmonyPreviewResource {
  id: string;
  title: string;
  kind: 'web' | 'video';
  url: string;
  subtitle?: string;
}

export interface HarmonyWorkbenchController {
  analyzeProject(projectRoot: string): Promise<HcodeProjectAnalyzeResponse>;
  detectTools(workspaceRoot: string): Promise<HcodeToolsDetectResponse>;
  runToolAction(workspaceRoot: string, action: HcodeToolAction): Promise<{ execution: CommandExecResponse; diagnostics: HcodeDiagnosticsSummarizeResponse }>;
  summarizeDiagnostics(input: { tool: 'hvigor' | 'ohpm' | 'hdc' | 'hilog'; stdout: string; stderr: string }): Promise<HcodeDiagnosticsSummarizeResponse>;
  searchDocs(query: string): Promise<HcodeDocsSearchResponse>;
  planMigration(sourceRoot: string, targetProject: string): Promise<HcodeMigrationPlanResponse>;
  generateMigration(sourceRoot: string, targetProject: string): Promise<HcodeMigrationGenerateResponse>;
  openResource?(resource: HarmonyPreviewResource): Promise<void>;
}

export interface HarmonyWorkbenchProps {
  controller: HarmonyWorkbenchController;
  workspaceRoot: string | null;
  previewResources?: HarmonyPreviewResource[];
  initialSection?: HarmonyWorkbenchSection;
  className?: string;
}
