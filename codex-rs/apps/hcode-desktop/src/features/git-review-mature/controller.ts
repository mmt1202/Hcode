import type { GitCapability, GitReviewCapabilities, GitRuntimeError } from './types';

export const NO_GIT_REVIEW_CAPABILITIES: GitReviewCapabilities = {
  refresh: false,
  stage: false,
  commit: false,
  branches: false,
  pullRequest: false,
  review: false,
  lineComments: false,
  conflictResolution: false,
  openExternal: false,
};

const CAPABILITY_LABELS: Record<GitCapability, string> = {
  refresh: '刷新仓库状态',
  stage: '暂存文件',
  commit: '创建提交',
  branches: '切换分支',
  pullRequest: '读取 Pull Request',
  review: '提交代码审查',
  lineComments: '逐行评论',
  conflictResolution: '解决冲突',
  openExternal: '打开外部链接',
};

export function unsupportedCapabilityError(capability: GitCapability): GitRuntimeError {
  return {
    code: 'unsupported-capability',
    title: '当前 Runtime 不支持',
    message: `${CAPABILITY_LABELS[capability]}尚未接入当前 HCode Runtime。`,
    recoverable: false,
  };
}

export function normalizeRuntimeError(error: unknown, fallbackTitle = 'Git 操作失败'): GitRuntimeError {
  if (isRuntimeError(error)) return error;
  if (error instanceof Error) {
    return { title: fallbackTitle, message: error.message, details: error.stack, recoverable: true };
  }
  return { title: fallbackTitle, message: String(error), recoverable: true };
}

function isRuntimeError(value: unknown): value is GitRuntimeError {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<GitRuntimeError>;
  return typeof candidate.title === 'string' && typeof candidate.message === 'string';
}

