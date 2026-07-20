export type GitCapability =
  | 'refresh'
  | 'stage'
  | 'commit'
  | 'branches'
  | 'pullRequest'
  | 'review'
  | 'lineComments'
  | 'conflictResolution'
  | 'openExternal';

export type GitOperation =
  | 'loading'
  | 'refreshing'
  | 'loadingDiff'
  | 'staging'
  | 'committing'
  | 'switchingBranch'
  | 'submittingReview'
  | 'savingComment'
  | 'resolvingConflict';

export type GitChangeKind = 'added' | 'modified' | 'deleted' | 'renamed' | 'copied' | 'untracked' | 'conflicted';
export type GitChangeArea = 'staged' | 'unstaged' | 'untracked' | 'conflicted';
export type GitDiffViewMode = 'unified' | 'split';
export type GitDiffLineKind = 'context' | 'addition' | 'deletion' | 'meta';
export type PullRequestState = 'draft' | 'open' | 'merged' | 'closed';
export type ReviewDisposition = 'comment' | 'approve' | 'requestChanges';
export type ReviewCommentSide = 'old' | 'new';

export interface GitReviewCapabilities {
  refresh: boolean;
  stage: boolean;
  commit: boolean;
  branches: boolean;
  pullRequest: boolean;
  review: boolean;
  lineComments: boolean;
  conflictResolution: boolean;
  openExternal: boolean;
}

export interface GitBranchRef {
  name: string;
  current?: boolean;
  remote?: boolean;
  ahead?: number;
  behind?: number;
  lastCommit?: string;
}

export interface GitRemoteRef {
  name: string;
  url?: string;
}

export interface GitChangeFile {
  id: string;
  path: string;
  previousPath?: string;
  kind: GitChangeKind;
  area: GitChangeArea;
  additions: number;
  deletions: number;
  binary?: boolean;
  conflictMessage?: string;
}

export interface GitRepositoryState {
  id: string;
  name: string;
  rootPath: string;
  currentBranch: string | null;
  headSha?: string;
  upstream?: string;
  ahead: number;
  behind: number;
  detached?: boolean;
  rebasing?: boolean;
  merging?: boolean;
  branches: GitBranchRef[];
  remotes?: GitRemoteRef[];
  changes: GitChangeFile[];
  error?: GitRuntimeError;
}

export interface GitDiffLine {
  id: string;
  kind: GitDiffLineKind;
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface GitDiffHunk {
  id: string;
  header: string;
  lines: GitDiffLine[];
}

export interface GitDiffFile {
  fileId: string;
  oldPath?: string;
  newPath?: string;
  language?: string;
  kind: GitChangeKind;
  additions: number;
  deletions: number;
  binary?: boolean;
  tooLarge?: boolean;
  hunks: GitDiffHunk[];
}

export interface ReviewAuthor {
  id: string;
  name: string;
  avatarUrl?: string;
}

export interface GitReviewComment {
  id: string;
  fileId: string;
  path: string;
  line: number;
  side: ReviewCommentSide;
  body: string;
  author: ReviewAuthor;
  createdAt: number;
  updatedAt?: number;
  pending?: boolean;
  resolved?: boolean;
}

export interface PullRequestSummary {
  id: string;
  number?: number;
  title: string;
  description?: string;
  url?: string;
  state: PullRequestState;
  sourceBranch: string;
  targetBranch: string;
  author?: ReviewAuthor;
  reviewers?: ReviewAuthor[];
  checks?: { total: number; passed: number; failed: number; pending: number };
  additions: number;
  deletions: number;
  changedFiles: number;
  comments: GitReviewComment[];
  reviewStatus?: 'pending' | 'approved' | 'changesRequested';
}

export interface GitRuntimeError {
  code?: string;
  title: string;
  message: string;
  details?: string;
  recoverable?: boolean;
  conflictedFiles?: string[];
}

export interface GitReviewSnapshot {
  repositories: GitRepositoryState[];
  activeRepositoryId?: string;
  pullRequest?: PullRequestSummary | null;
  capturedAt: number;
}

export interface GitCommitInput {
  message: string;
  description?: string;
  amend?: boolean;
  signoff?: boolean;
}

export interface GitBranchSwitchInput {
  branch: string;
  create?: boolean;
  startPoint?: string;
}

export interface GitLineCommentInput {
  fileId: string;
  path: string;
  line: number;
  side: ReviewCommentSide;
  body: string;
}

export interface GitReviewSubmission {
  disposition: ReviewDisposition;
  summary?: string;
  comments: GitLineCommentInput[];
}

export interface GitConflictResolutionInput {
  fileId: string;
  strategy: 'ours' | 'theirs' | 'markResolved';
}

export interface GitReviewController {
  capabilities: GitReviewCapabilities;
  load(signal?: AbortSignal): Promise<GitReviewSnapshot>;
  loadDiff(repositoryId: string, fileId: string, signal?: AbortSignal): Promise<GitDiffFile>;
  refresh?(): Promise<GitReviewSnapshot>;
  stageFiles?(repositoryId: string, fileIds: string[]): Promise<GitReviewSnapshot>;
  unstageFiles?(repositoryId: string, fileIds: string[]): Promise<GitReviewSnapshot>;
  commit?(repositoryId: string, input: GitCommitInput): Promise<GitReviewSnapshot>;
  switchBranch?(repositoryId: string, input: GitBranchSwitchInput): Promise<GitReviewSnapshot>;
  submitReview?(repositoryId: string, pullRequestId: string, input: GitReviewSubmission): Promise<GitReviewSnapshot>;
  saveLineComment?(repositoryId: string, pullRequestId: string, input: GitLineCommentInput): Promise<GitReviewSnapshot>;
  updateLineComment?(repositoryId: string, pullRequestId: string, commentId: string, body: string): Promise<GitReviewSnapshot>;
  deleteLineComment?(repositoryId: string, pullRequestId: string, commentId: string): Promise<GitReviewSnapshot>;
  resolveConflict?(repositoryId: string, input: GitConflictResolutionInput): Promise<GitReviewSnapshot>;
  openExternal?(url: string): Promise<void> | void;
}

export interface GitReviewWorkbenchProps {
  controller: GitReviewController;
  initialRepositoryId?: string;
  className?: string;
  onClose?: () => void;
}

