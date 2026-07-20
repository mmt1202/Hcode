import { describe, expect, it } from 'vitest';
import { validateRuntimeListenUrl } from './runtime-listen-url.cts';

describe('validateRuntimeListenUrl', () => {
  it('returns the loopback endpoint without a trailing slash for the Core CLI', () => {
    expect(validateRuntimeListenUrl('ws://127.0.0.1:4222')).toBe('ws://127.0.0.1:4222');
  });
});
