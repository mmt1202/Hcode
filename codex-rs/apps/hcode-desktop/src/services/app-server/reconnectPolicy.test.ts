import { describe, expect, it } from 'vitest';
import { reconnectDelayMs } from './reconnectPolicy';

describe('app-server reconnect policy', () => {
  it('backs off quickly and caps retries for a desktop runtime restart', () => {
    expect([0, 1, 2, 3, 4, 8].map(reconnectDelayMs)).toEqual([
      250,
      500,
      1_000,
      2_000,
      4_000,
      8_000,
    ]);
  });
});
