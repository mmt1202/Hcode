import type { ProjectCapabilities, ProjectCapability, ProjectRuntimeError } from './types';
const DEFAULT_REASON = '当前 app-server 或受信任桌面边界未提供此能力。';
export function projectCapabilityReason(capabilities: ProjectCapabilities, capability: ProjectCapability) { const value = capabilities[capability]; return value?.available ? undefined : value?.reason ?? DEFAULT_REASON; }
export function normalizeProjectError(error: unknown, fallback = '项目 Runtime 操作失败'): ProjectRuntimeError { if (error && typeof error === 'object' && 'title' in error && 'message' in error) return error as ProjectRuntimeError; if (error instanceof Error) return { title: fallback, message: error.message, details: error.stack, recoverable: true }; return { title: fallback, message: String(error), recoverable: true }; }
