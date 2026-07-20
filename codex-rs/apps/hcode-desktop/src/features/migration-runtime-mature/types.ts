export type MigrationSourceKind = 'android' | 'reactNative' | 'flutter' | 'miniProgram' | 'webH5';
export type MigrationBuildStage = 'installDependencies' | 'clean' | 'compile' | 'package';
export type MigrationVisualReviewStatus = 'pending' | 'matched' | 'different' | 'acceptedDifference';
export type MigrationPatchReason = 'generation' | 'repair';

export interface MigrationPaths { sourceRoot: string; targetProject: string }
export interface MigrationPlan extends MigrationPaths {
  sourceStack: string; riskLevel: string; pageMappingCount: number; componentMappingCount: number;
  routeMappingCount: number; apiMappingCount: number; stateMappingCount: number;
  resourceMappingCount: number; taskCount: number; risks: string[]; summary: string;
}
export interface MigrationPatchCandidate {
  targetPath: string; sourcePath: string | null; kind: 'createText' | 'copyBinaryResource';
  encoding: 'utf8' | 'base64'; content: string; requirementIds: string[];
}
export interface MigrationCoverage { requirementId: string; generatedFileCount: number; evidence: string[] }
export interface MigrationCapability { sourcePath: string; capability: string; sourceApi: string; harmonyApi: string; permission: string | null }
export interface MigrationBuildCommand { stage: MigrationBuildStage; program: string; args: string[]; cwd: string; requiresApproval: boolean }
export interface MigrationVisualComparison {
  sourcePath: string; targetPath: string; sourceSemantics: string[]; targetSemantics: string[];
  interactionSemantics: string[]; reviewChecklist: string[]; status: MigrationVisualReviewStatus;
  reviewerNote: string | null;
}
export interface MigrationGeneration {
  patchCandidates: MigrationPatchCandidate[]; patchCandidateCount: number;
  files: Array<{ targetPath: string; content: string }>; fileCount: number;
  platformCapabilities: MigrationCapability[]; buildCommands: MigrationBuildCommand[];
  buildStatus: string; visualComparisons: MigrationVisualComparison[];
  coverage: MigrationCoverage[]; writesApplied: boolean;
}
export interface MigrationBuildDiagnostic {
  kind: string; severity: string; code: string | null; message: string;
  sourcePath: string | null; line: number | null; patchGuidance: string[];
}
export interface MigrationBuildFeedback {
  stage: MigrationBuildStage; exitCode: number | null; succeeded: boolean;
  diagnostics: MigrationBuildDiagnostic[]; patchCandidates: MigrationPatchCandidate[];
  summary: string; commandsExecuted: boolean; writesApplied: boolean;
}
export interface MigrationBuildFeedbackInput extends MigrationPaths {
  stage: MigrationBuildStage; exitCode: number | null; stdout: string; stderr: string;
}
export interface MigrationRuntimeMethods {
  hcodeMigrationPlan(params: MigrationPaths): Promise<MigrationPlan>;
  hcodeMigrationGenerate(params: MigrationPaths): Promise<MigrationGeneration>;
  hcodeMigrationBuildFeedback(params: MigrationBuildFeedbackInput): Promise<MigrationBuildFeedback>;
}
export interface MigrationPatchBridge {
  submit(request: { targetProject: string; candidates: MigrationPatchCandidate[]; reason: MigrationPatchReason }): Promise<{
    requestId: string; status: 'pending' | 'approved' | 'declined' | 'failed';
  }>;
}
export type MigrationPatchSubmission =
  | { availability: 'unavailable'; message: string }
  | { availability: 'available'; requestId: string; status: 'pending' | 'approved' | 'declined' | 'failed' };
export interface MigrationRuntimeController {
  readonly patchAvailability: { availability: 'available' } | { availability: 'unavailable'; reason: string };
  plan(paths: MigrationPaths): Promise<MigrationPlan>;
  generate(paths: MigrationPaths): Promise<MigrationGeneration>;
  analyzeBuildFeedback(input: MigrationBuildFeedbackInput): Promise<MigrationBuildFeedback>;
  submitPatchCandidates(targetProject: string, candidates: MigrationPatchCandidate[], reason: MigrationPatchReason): Promise<MigrationPatchSubmission>;
}
export interface MigrationRuntimeWorkbenchProps {
  controller: MigrationRuntimeController;
  initialSourceKind?: MigrationSourceKind;
  initialSourceRoot?: string;
  initialTargetProject?: string;
  className?: string;
}
