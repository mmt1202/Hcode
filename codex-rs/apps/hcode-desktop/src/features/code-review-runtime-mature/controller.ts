import type { CodeReviewBridge, CodeReviewRequest, CodeReviewSnapshot, InlineComment, ReviewActionResult, ThreadReviewContext } from './types';

type RecordValue = Record<string, unknown>;
const failure = (error: unknown) => error instanceof Error ? error.message : String(error);
const unavailable = (message: string): ReviewActionResult => ({ availability: 'unavailable', message });
const records = (value: unknown): RecordValue[] => Array.isArray(value) ? value.filter((item): item is RecordValue => typeof item === 'object' && item !== null) : [];
const text = (value: unknown): string | null => typeof value === 'string' ? value : null;

export class CodeReviewRuntimeController {
  constructor(private readonly request: CodeReviewRequest, private readonly bridge?: CodeReviewBridge) {}

  async load(threadId: string): Promise<CodeReviewSnapshot> {
    const context = await this.loadContext(threadId);
    if (!this.bridge) return { context, diffs: null, comments: null, approvals: null };
    try {
      const [diffs, comments] = await Promise.all([this.bridge.listDiffs(threadId), this.bridge.listComments(threadId)]);
      return { context, diffs, comments, approvals: this.bridge.listPatchApprovals(threadId) };
    } catch (error) { return { context: { ...context, error: context.error ?? `审阅桥接失败：${failure(error)}` }, diffs: null, comments: null, approvals: null }; }
  }

  async addInlineComment(threadId: string, comment: Omit<InlineComment, 'id' | 'createdAt' | 'author'>): Promise<ReviewActionResult> {
    if (!this.bridge) return unavailable('尚未接入真实 diff/评论桥接，不能保存行内评论。');
    try { await this.bridge.addComment({ ...comment, threadId }); return { availability: 'ready', message: '行内评论已提交。' }; } catch (error) { return { availability: 'error', message: `提交评论失败：${failure(error)}` }; }
  }
  async resolvePatchApproval(id: string, decision: 'approve' | 'deny'): Promise<ReviewActionResult> {
    if (!this.bridge) return unavailable('尚未接入现有 approval handler，不能处理补丁审批。');
    try { await this.bridge.resolvePatchApproval(id, decision); return { availability: 'ready', message: decision === 'approve' ? '补丁审批已提交。' : '补丁拒绝已提交。' }; } catch (error) { return { availability: 'error', message: `补丁审批失败：${failure(error)}` }; }
  }
  createReviewTask(): ReviewActionResult { return unavailable('当前 app-server 未提供审阅任务创建 API。'); }

  private async loadContext(threadId: string): Promise<ThreadReviewContext> {
    try {
      const response = await this.request('thread/read', { threadId, includeTurns: true }) as RecordValue;
      const thread = response.thread as RecordValue;
      const git = thread.gitInfo as RecordValue | null;
      return { availability: 'ready', threadId, title: text(thread.name) ?? text(thread.preview) ?? threadId, cwd: text(thread.cwd), modelProvider: text(thread.modelProvider), gitInfo: git ? text(git.branch) ?? text(git.commitHash) : null, turns: records(thread.turns).map((turn) => ({ id: text(turn.id) ?? 'unknown', status: text(turn.status) ?? 'unknown', createdAt: typeof turn.createdAt === 'number' ? turn.createdAt : null, error: text((turn.error as RecordValue | null)?.message) })), error: null };
    } catch (error) { return { availability: 'error', threadId, title: threadId, cwd: null, modelProvider: null, gitInfo: null, turns: [], error: failure(error) }; }
  }
}
