import type { HcodeToolKind } from "../../generated/app-server/v2/HcodeToolKind";

export type HcodeLifecycleMode = "analyze" | "build" | "diagnose" | "device" | "deploy";
export type HcodeLifecycleStatus = "queued" | "running" | "succeeded" | "failed";
export type HcodeLifecycleStageStatus = "pending" | "running" | "succeeded" | "failed" | "skipped";

export type HcodeLifecycleStageId =
  | "detect"
  | "analyze"
  | "dependencies"
  | "build"
  | "targets"
  | "install"
  | "launch"
  | "hilog"
  | "diagnose";

export interface HcodeLifecycleRequest {
  mode: HcodeLifecycleMode;
  workspaceRoot?: string;
  buildTask?: string;
  packagePath?: string;
  bundleName?: string;
  abilityName?: string;
}

export interface HcodeLifecycleStage {
  id: HcodeLifecycleStageId;
  label: string;
  status: HcodeLifecycleStageStatus;
  tool?: HcodeToolKind;
  command?: string;
  detail?: string;
  output?: string;
  exitCode?: number | null;
  startedAt?: number;
  completedAt?: number;
}

export interface HcodeLifecycleRun {
  id: string;
  threadId: string;
  workspaceRoot: string;
  mode: HcodeLifecycleMode;
  status: HcodeLifecycleStatus;
  stages: HcodeLifecycleStage[];
  createdAt: number;
  completedAt?: number;
  error?: string;
}
