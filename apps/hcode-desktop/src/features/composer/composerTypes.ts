import type { ComposerTrigger } from "./triggers";

export type ComposerMode = "code" | "daily" | "goal" | "plan";
export type ApprovalMode = "fullAccess" | "onRequest" | "readOnly" | "workspaceWrite";

export interface ComposerOption {
  id: string;
  label: string;
  value: string;
  trigger: ComposerTrigger["trigger"];
}
