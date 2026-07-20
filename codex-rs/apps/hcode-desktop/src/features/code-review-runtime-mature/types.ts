export type CodeReviewRequest = (method: string, params: Record<string, unknown>) => Promise<unknown>;
export type Availability = 'ready' | 'unavailable' | 'error';

export interface ReviewTurn { id: string; status: string; createdAt: number | null; error: string | null; }
export interface ThreadReviewContext { availability: Availability; threadId: string; title: string; cwd: string | null; modelProvider: string | null; gitInfo: string | null; turns: ReviewTurn[]; error: string | null; }
export interface DiffLine { oldLine: number | null; newLine: number | null; kind: 'add' | 'delete' | 'context'; text: string; }
export interface ReviewDiff { filePath: string; lines: readonly DiffLine[]; }
export interface InlineComment { id: string; filePath: string; line: number; body: string; author: string; createdAt: number; }
export interface PatchApproval { id: string; title: string; detail: string; threadId: string; turnId: string; itemId: string; requestedAt: number; }

export interface CodeReviewBridge {
  listDiffs(threadId: string): Promise<readonly ReviewDiff[]>;
  listComments(threadId: string): Promise<readonly InlineComment[]>;
  addComment(input: Omit<InlineComment, 'id' | 'createdAt' | 'author'> & { threadId: string }): Promise<void>;
  listPatchApprovals(threadId: string): readonly PatchApproval[];
  resolvePatchApproval(id: string, decision: 'approve' | 'deny'): Promise<void>;
}

export interface CodeReviewSnapshot { context: ThreadReviewContext; diffs: readonly ReviewDiff[] | null; comments: readonly InlineComment[] | null; approvals: readonly PatchApproval[] | null; }
export interface ReviewActionResult { availability: Availability; message: string; }
