import type { ComposerCapabilities, ComposerCapability, ComposerRuntimeError } from './types';
const DEFAULT_REASON = '当前 app-server 未暴露此 Composer Runtime 能力。';
export function composerCapabilityReason(capabilities: ComposerCapabilities, capability: ComposerCapability) { const value = capabilities[capability]; return value?.available ? undefined : value?.reason ?? DEFAULT_REASON; }
export function normalizeComposerError(error: unknown, fallback = 'Composer 操作失败'): ComposerRuntimeError { if (error && typeof error === 'object' && 'title' in error && 'message' in error) return error as ComposerRuntimeError; if (error instanceof Error) return { title: fallback, message: error.message, details: error.stack }; return { title: fallback, message: String(error) }; }
