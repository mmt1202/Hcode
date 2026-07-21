import type { HcodeMigrationGenerateParams } from "../../generated/app-server/v2/HcodeMigrationGenerateParams";
import type { HcodeMigrationGenerateResponse } from "../../generated/app-server/v2/HcodeMigrationGenerateResponse";
import type { HcodeMigrationPlanParams } from "../../generated/app-server/v2/HcodeMigrationPlanParams";
import type { HcodeMigrationPlanResponse } from "../../generated/app-server/v2/HcodeMigrationPlanResponse";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { requestAdvancedRuntime } from "../../app-server/advancedRuntimeClient";

export type MigrationBuildStage = "installDependencies" | "clean" | "compile" | "package";

export interface MigrationBuildFeedbackParams {
  sourceRoot: string;
  targetProject: string;
  stage: MigrationBuildStage;
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

export interface MigrationBuildDiagnostic {
  kind: string;
  severity: string;
  code: string | null;
  message: string;
  sourcePath: string | null;
  line: number | null;
  patchGuidance: string[];
}

export interface MigrationPatchCandidate {
  targetPath: string;
  sourcePath: string | null;
  kind: string;
  encoding: string;
  content: string;
  requirementIds: string[];
}

export interface MigrationBuildFeedbackResponse {
  stage: MigrationBuildStage;
  exitCode: number | null;
  succeeded: boolean;
  diagnostics: MigrationBuildDiagnostic[];
  patchCandidates: MigrationPatchCandidate[];
  summary: string;
  commandsExecuted: boolean;
  writesApplied: boolean;
}

export interface MigrationRuntimeController {
  plan(params: HcodeMigrationPlanParams): Promise<HcodeMigrationPlanResponse>;
  generate(params: HcodeMigrationGenerateParams): Promise<HcodeMigrationGenerateResponse>;
  buildFeedback(params: MigrationBuildFeedbackParams): Promise<MigrationBuildFeedbackResponse>;
}

function validateFeedback(value: unknown): MigrationBuildFeedbackResponse {
  if (!value || typeof value !== "object") throw new Error("hcodeMigration/buildFeedback 未返回对象");
  const response = value as Partial<MigrationBuildFeedbackResponse>;
  if (!["installDependencies", "clean", "compile", "package"].includes(String(response.stage))
    || typeof response.succeeded !== "boolean"
    || !Array.isArray(response.diagnostics)
    || !Array.isArray(response.patchCandidates)
    || typeof response.summary !== "string"
    || typeof response.commandsExecuted !== "boolean"
    || typeof response.writesApplied !== "boolean") {
    throw new Error("hcodeMigration/buildFeedback 返回结构无效");
  }
  return response as MigrationBuildFeedbackResponse;
}

export function createMigrationRuntimeController(runtime: AppServerRuntimeController): MigrationRuntimeController {
  return {
    plan: (params) => runtime.planMigration(params),
    generate: (params) => runtime.generateMigration(params),
    async buildFeedback(params) {
      const response = await requestAdvancedRuntime<unknown>(runtime.connection.url, "hcodeMigration/buildFeedback", params);
      return validateFeedback(response);
    },
  };
}
