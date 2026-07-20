import { describe, expect, it } from 'vitest';
import { formatRuntimeError, redactConfigSecrets } from './settingsRuntime';

describe('redactConfigSecrets', () => {
  it('removes secret values before configuration enters UI state', () => {
    const config = 'api_key = "super-secret"\nendpoint = "https://example.com"\ntoken = "another-secret"';

    const result = redactConfigSecrets(config);

    expect(result).toContain('api_key = "<已隐藏>"');
    expect(result).toContain('token = "<已隐藏>"');
    expect(result).toContain('endpoint = "https://example.com"');
    expect(result).not.toContain('super-secret');
    expect(result).not.toContain('another-secret');
  });
});

describe('formatRuntimeError', () => {
  it('returns a safe Chinese fallback for unknown runtime failures', () => {
    expect(formatRuntimeError(new Error('connection refused'))).toBe('运行时请求失败，请检查 app-server 连接后重试。');
  });
});
