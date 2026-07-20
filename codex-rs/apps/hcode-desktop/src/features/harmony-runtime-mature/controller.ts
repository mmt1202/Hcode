import type { HcodeToolAction } from '@generated/app-server/v2/HcodeToolAction';
import type { HarmonyRuntimeController, HarmonyRuntimeMethods } from './types';

export function createHarmonyRuntimeController(methods: HarmonyRuntimeMethods): HarmonyRuntimeController {
  return {
    analyze: (projectRoot) => methods.hcodeProjectAnalyze({ projectRoot }),
    detectTools: (workspaceRoot) => methods.hcodeToolsDetect({ workspaceRoot }),
    prepareCommand: (workspaceRoot, action: HcodeToolAction) => methods.hcodeToolsBuildCommand({ workspaceRoot, action }),
    diagnose: ({ tool, output }) => methods.hcodeDiagnosticsSummarize({ tool, status: 'failed', exitCode: null, stdout: output, stderr: '' }),
    planMigration: (sourceRoot, targetProject) => methods.hcodeMigrationPlan({ sourceRoot, targetProject }),
    generateMigration: (sourceRoot, targetProject) => methods.hcodeMigrationGenerate({ sourceRoot, targetProject }),
  };
}
