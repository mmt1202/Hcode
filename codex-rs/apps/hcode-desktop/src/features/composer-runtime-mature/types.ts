import type { ReactNode } from 'react';
export type ComposerCapability = 'threadStart' | 'turnStart' | 'turnInterrupt' | 'skills' | 'models' | 'attachments' | 'drafts' | 'approvals' | 'slashCommands';
export type ComposerAttachmentKind = 'file' | 'image';
export interface ComposerCapabilities { [capability: string]: { available: boolean; reason?: string } }
export interface ComposerModel { id: string; label: string; description?: string; reasoningEfforts?: string[]; }
export interface ComposerSkill { id: string; name: string; path: string; description?: string; enabled?: boolean; }
export interface ComposerAttachment { id: string; name: string; path: string; kind: ComposerAttachmentKind; sizeLabel?: string; previewUrl?: string; }
export interface ComposerSlashCommand { name: string; description: string; insertText?: string; }
export interface ComposerSelection { modelId?: string; reasoningEffort?: string; speed?: 'normal' | 'fast'; approvalMode?: string; skillIds: string[]; }
export interface ComposerDraft { threadId?: string; text: string; selection: ComposerSelection; attachments: ComposerAttachment[]; updatedAt: number; }
export interface ComposerRuntimeError { title: string; message: string; details?: string; }
export interface ComposerRuntimeSnapshot { threadId?: string; cwd?: string; isRunning: boolean; models: ComposerModel[]; skills: ComposerSkill[]; slashCommands: ComposerSlashCommand[]; draft?: ComposerDraft; capabilities: ComposerCapabilities; errors?: ComposerRuntimeError[]; }
export interface ComposerSubmission { threadId?: string; cwd?: string; text: string; attachments: ComposerAttachment[]; selection: ComposerSelection; }
/** Adapter for existing thread/start, turn/start, turn/interrupt, skills/list, model/list and approval flow. */
export interface ComposerRuntimeController { load(threadId?: string, cwd?: string, signal?: AbortSignal): Promise<ComposerRuntimeSnapshot>; pickAttachments?(): Promise<ComposerAttachment[]>; startThread?(cwd?: string, selection?: ComposerSelection): Promise<string>; startTurn?(submission: ComposerSubmission): Promise<void>; interruptTurn?(threadId: string): Promise<void>; saveDraft?(draft: ComposerDraft): Promise<void>; clearDraft?(threadId?: string): Promise<void>; resolveApproval?(requestId: string, decision: 'approve' | 'approveForSession' | 'deny'): Promise<void>; }
export interface ComposerRuntimeMatureProps { controller: ComposerRuntimeController; threadId?: string; cwd?: string; className?: string; placeholder?: string; onThreadStarted?: (threadId: string) => void; header?: ReactNode; }
