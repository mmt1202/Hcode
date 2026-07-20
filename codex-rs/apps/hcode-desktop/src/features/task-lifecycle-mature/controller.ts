import type { TaskLifecycleCapabilities, TaskLifecycleCapability, TaskRuntimeError } from './types';

const DEFAULT_REASON = '当前 Runtime 尚未提供此能力。';

export function taskLifecycleCapabilityReason(capabilities: TaskLifecycleCapabilities, capability: TaskLifecycleCapability) {
  const value = capabilities[capability];
  return value?.available ? undefined : value?.reason ?? DEFAULT_REASON;
}

export function normalizeTaskRuntimeError(error: unknown, fallbackTitle = '任务操作失败'): TaskRuntimeError {
  if (error && typeof error === 'object' && 'title' in error && 'message' in error) return error as TaskRuntimeError;
  if (error instanceof Error) return { kind: 'runtime', title: fallbackTitle, message: error.message, details: error.stack, recoverable: true };
  return { kind: 'unknown', title: fallbackTitle, message: String(error), recoverable: true };
}
