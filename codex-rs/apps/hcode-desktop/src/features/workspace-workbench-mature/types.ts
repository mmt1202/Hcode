/**
 * App-server backed workspace workbench contracts. A host adapts thread/turn
 * items and pending approval requests into this snapshot; this feature never
 * invents filesystem, patch, terminal, or approval state.
 */
export type WorkbenchCapability = 'files' | 'fileContent' | 'fileReferences' | 'plan' | 'patches' | 'terminal' | 'terminalInput' | 'terminate' | 'approvals' | 'preview' | 'hcode' | 'inspector';
export type WorkbenchTab = 'plan' | 'files' | 'preview' | 'changes' | 'terminal' | 'approvals' | 'hcode';
export type WorkbenchOperation = 'loading' | 'readingFile' | 'expandingDirectory' | 'openingPatch' | 'writingTerminal' | 'terminatingTerminal' | 'respondingApproval';
export type WorkbenchFileKind = 'file' | 'directory';
export type WorkbenchChangeKind = 'added' | 'modified' | 'deleted' | 'renamed' | 'untracked';
export type WorkbenchPreviewKind = 'text' | 'markdown' | 'html' | 'image' | 'pdf' | 'binary';
export type WorkbenchTerminalState = 'running' | 'completed' | 'failed' | 'cancelled';
export type WorkbenchApprovalKind = 'commandExecution' | 'fileChange' | 'permissions';
export type WorkbenchApprovalDecision = 'approve' | 'approveForSession' | 'decline' | 'cancel';

export interface WorkbenchCapabilities { [capability: string]: { available: boolean; reason?: string } }
export interface WorkbenchFileNode { path: string; name: string; kind: WorkbenchFileKind; children?: WorkbenchFileNode[]; changeKind?: WorkbenchChangeKind; }
export interface WorkbenchDiffLine { kind: 'context' | 'addition' | 'deletion' | 'meta'; content: string; oldLineNumber?: number; newLineNumber?: number; }
export interface WorkbenchPatch { id: string; itemId: string; turnId: string; oldPath?: string; newPath?: string; status: WorkbenchChangeKind; additions: number; deletions: number; binary?: boolean; hunks: Array<{ header: string; lines: WorkbenchDiffLine[] }>; }
export interface WorkbenchPreview { path: string; kind: WorkbenchPreviewKind; content?: string; resourceUrl?: string; language?: string; size?: number; modifiedAt?: number; }
export interface WorkbenchTerminal { id: string; itemId: string; turnId: string; title: string; command: string; cwd?: string; state: WorkbenchTerminalState; output: string; exitCode?: number; }
export interface WorkbenchApproval { requestId: string; itemId: string; turnId: string; kind: WorkbenchApprovalKind; title: string; details: string; allowSession?: boolean; }
export interface WorkbenchPlanStep { id: string; title: string; status: 'pending' | 'inProgress' | 'completed'; }
export interface WorkbenchPlan { title?: string; steps: WorkbenchPlanStep[]; }
export interface WorkbenchPreviewCandidate { url: string; sourceItemId: string; riskNotice: string; }
export interface WorkbenchHcodeOverview { project?: string; toolchain?: string; diagnostics: Array<{ severity: 'error' | 'warning' | 'info'; message: string }>; devices: Array<{ id: string; name: string; status: string }>; docs?: Array<{ title: string; url: string }>; migrations?: Array<{ title: string; status: string }>; }
export interface WorkbenchRuntimeError { title: string; message: string; details?: string; recoverable?: boolean; }
export interface WorkspaceWorkbenchSnapshot { threadId: string; workspacePath?: string; activeTurnId?: string; plan?: WorkbenchPlan; files: WorkbenchFileNode[]; patches: WorkbenchPatch[]; terminals: WorkbenchTerminal[]; approvals: WorkbenchApproval[]; previewCandidates: WorkbenchPreviewCandidate[]; hcode?: WorkbenchHcodeOverview; capabilities: WorkbenchCapabilities; errors?: WorkbenchRuntimeError[]; refreshedAt: number; }

/** Controller adapter for existing app-server fs, command, item, and approval semantics. */
export interface WorkspaceWorkbenchController {
  load(threadId: string, signal?: AbortSignal): Promise<WorkspaceWorkbenchSnapshot>;
  readDirectory?(threadId: string, path: string): Promise<WorkbenchFileNode[]>;
  readFile?(threadId: string, path: string): Promise<WorkbenchPreview>;
  addFileReference?(threadId: string, path: string): Promise<void>;
  getPatch?(threadId: string, patchId: string): Promise<WorkbenchPatch>;
  writeTerminal?(threadId: string, processId: string, data: string): Promise<void>;
  terminateTerminal?(threadId: string, processId: string): Promise<void>;
  resolveApproval?(threadId: string, requestId: string, decision: WorkbenchApprovalDecision): Promise<void>;
}
export interface WorkspaceWorkbenchMatureProps { controller: WorkspaceWorkbenchController; threadId: string; className?: string; initialTab?: WorkbenchTab; onSelectFile?: (path: string) => void; }
