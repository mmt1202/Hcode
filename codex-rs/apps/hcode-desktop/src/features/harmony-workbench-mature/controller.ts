import { toCommandExecParams } from '../hcode/hcodeToolCommand';
import type { HarmonyWorkbenchController } from './types';

type HcodeMethods = {
  hcodeProjectAnalyze: (params: { projectRoot: string }) => ReturnType<HarmonyWorkbenchController['analyzeProject']>;
  hcodeToolsDetect: (params: { workspaceRoot: string }) => ReturnType<HarmonyWorkbenchController['detectTools']>;
  hcodeToolsBuildCommand: (params: { workspaceRoot: string; action: Parameters<HarmonyWorkbenchController['runToolAction']>[1] }) => Promise<Parameters<typeof toCommandExecParams>[0]>;
  commandExec: (params: ReturnType<typeof toCommandExecParams>) => Promise<Awaited<ReturnType<HarmonyWorkbenchController['runToolAction']>>['execution']>;
  hcodeDiagnosticsSummarize: (params: { tool: 'hvigor' | 'ohpm' | 'hdc' | 'hilog'; status: 'succeeded' | 'failed'; exitCode: number | null; stdout: string; stderr: string }) => Promise<Awaited<ReturnType<HarmonyWorkbenchController['summarizeDiagnostics']>>>;
  hcodeDocsSearch: (params: { indexJson: string; query: string }) => ReturnType<HarmonyWorkbenchController['searchDocs']>;
  hcodeMigrationPlan: (params: { sourceRoot: string; targetProject: string }) => ReturnType<HarmonyWorkbenchController['planMigration']>;
  hcodeMigrationGenerate: (params: { sourceRoot: string; targetProject: string }) => ReturnType<HarmonyWorkbenchController['generateMigration']>;
};

export function createHarmonyWorkbenchController(methods: HcodeMethods): HarmonyWorkbenchController {
  return {
    analyzeProject: (projectRoot) => methods.hcodeProjectAnalyze({ projectRoot }),
    detectTools: (workspaceRoot) => methods.hcodeToolsDetect({ workspaceRoot }),
    async runToolAction(workspaceRoot, action) {
      const command = await methods.hcodeToolsBuildCommand({ workspaceRoot, action });
      const execution = await methods.commandExec(toCommandExecParams(command));
      const diagnostics = await methods.hcodeDiagnosticsSummarize({
        tool: command.tool,
        status: execution.exitCode === 0 ? 'succeeded' : 'failed',
        exitCode: execution.exitCode,
        stdout: execution.stdout,
        stderr: execution.stderr,
      });
      return { execution, diagnostics };
    },
    summarizeDiagnostics: ({ tool, stdout, stderr }) => methods.hcodeDiagnosticsSummarize({ tool, status: 'failed', exitCode: null, stdout, stderr }),
    searchDocs: (query) => methods.hcodeDocsSearch({ indexJson: '{"documents":[]}', query }),
    planMigration: (sourceRoot, targetProject) => methods.hcodeMigrationPlan({ sourceRoot, targetProject }),
    generateMigration: (sourceRoot, targetProject) => methods.hcodeMigrationGenerate({ sourceRoot, targetProject }),
  };
}
