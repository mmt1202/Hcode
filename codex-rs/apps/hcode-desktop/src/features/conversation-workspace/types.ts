import type { ReactNode } from 'react';

export type TimelineStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface Attachment {
  id: string;
  name: string;
  path: string;
  kind?: 'file' | 'image';
  sizeLabel?: string;
  previewUrl?: string;
}

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface SkillOption extends SelectOption {
  path?: string;
  icon?: ReactNode;
}

export interface FileChange {
  path: string;
  kind: 'add' | 'modify' | 'delete' | 'rename';
  additions?: number;
  deletions?: number;
  previousPath?: string;
}

export interface PlanStep {
  id: string;
  text: string;
  status: 'pending' | 'inProgress' | 'completed';
}

export interface ApprovalRequest {
  id: string;
  title: string;
  description?: string;
  command?: string;
  cwd?: string;
  details?: string;
  allowSession?: boolean;
  resolvedAs?: 'approved' | 'approvedForSession' | 'denied';
}

interface TimelineItemBase {
  id: string;
  createdAt?: string;
  status?: TimelineStatus;
}

export type TimelineItem =
  | (TimelineItemBase & { type: 'user'; text: string; attachments?: Attachment[] })
  | (TimelineItemBase & { type: 'assistant'; markdown: string; streaming?: boolean })
  | (TimelineItemBase & { type: 'reasoning'; title?: string; content: string; streaming?: boolean })
  | (TimelineItemBase & { type: 'plan'; title?: string; steps: PlanStep[] })
  | (TimelineItemBase & { type: 'tool'; name: string; summary?: string; input?: string; output?: string })
  | (TimelineItemBase & { type: 'command'; command: string; cwd?: string; output?: string; exitCode?: number })
  | (TimelineItemBase & { type: 'fileChange'; title?: string; changes: FileChange[] })
  | (TimelineItemBase & { type: 'approval'; request: ApprovalRequest })
  | (TimelineItemBase & { type: 'notice'; tone?: 'info' | 'warning' | 'error'; text: string });

export interface ComposerSelection {
  model: string;
  reasoningEffort: string;
  approvalMode: string;
  skillIds: string[];
}

export interface ComposerSubmit {
  text: string;
  attachments: Attachment[];
  selection: ComposerSelection;
}

export interface ConversationWorkspaceController {
  send(input: ComposerSubmit): Promise<void> | void;
  steer(input: ComposerSubmit): Promise<void> | void;
  stop(): Promise<void> | void;
  pickFiles(): Promise<Attachment[] | void> | Attachment[] | void;
  removeAttachment?(attachment: Attachment): Promise<void> | void;
  resolveApproval(requestId: string, decision: 'approve' | 'approveForSession' | 'deny'): Promise<void> | void;
  openFile?(path: string): void;
}

export interface ConversationWorkspaceProps {
  items: TimelineItem[];
  controller: ConversationWorkspaceController;
  models: SelectOption[];
  reasoningEfforts: SelectOption[];
  approvalModes: SelectOption[];
  skills: SkillOption[];
  initialSelection: ComposerSelection;
  isRunning: boolean;
  isSending?: boolean;
  disabled?: boolean;
  error?: string | null;
  emptyState?: ReactNode;
  placeholder?: string;
  className?: string;
}
