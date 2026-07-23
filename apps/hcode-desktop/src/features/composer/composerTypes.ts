import type { ComposerTrigger } from "./triggers";

export type ComposerMode = "code" | "daily" | "goal" | "plan";
export type ApprovalMode = "fullAccess" | "onRequest" | "readOnly" | "workspaceWrite";

export interface ComposerOption {
  id: string;
  label: string;
  value: string;
  trigger: ComposerTrigger["trigger"];
}

export type ComposerAttachment =
  | { kind: "file"; path: string; name: string; extension: string }
  | { kind: "image"; path: string; name: string; extension: string; previewUrl: string | null };

export interface ComposerMention {
  kind: "command" | "file" | "mcp" | "skill" | "workspace" | "docs" | "thread" | "memory";
  label: string;
  value: string;
  path?: string;
  summary?: string;
  sourceId?: string;
  range: { start: number; end: number };
}

export interface ComposerDraft {
  text: string;
  attachments: ComposerAttachment[];
  mentions: ComposerMention[];
  selectedSkillPaths: string[];
}

export function attachmentFromPath(path: string): ComposerAttachment {
  const name = path.split(/[\\/]/).pop() ?? path;
  const extension = name.includes(".") ? name.split(".").pop()?.toLowerCase() ?? "" : "";
  if (["avif", "bmp", "gif", "jpeg", "jpg", "png", "svg", "webp"].includes(extension)) {
    return { extension, kind: "image", name, path, previewUrl: null };
  }
  return { extension, kind: "file", name, path };
}
