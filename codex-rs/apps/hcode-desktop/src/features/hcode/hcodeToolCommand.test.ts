import { describe, expect, it } from 'vitest';
import { toCommandExecParams } from './hcodeToolCommand';

describe('HCode tool command execution', () => {
  it('preserves program and arguments as an argv vector', () => {
    expect(toCommandExecParams({
      tool: 'hvigor',
      program: 'D:/DevEco/tools/hvigorw.bat',
      args: ['assembleHap', '--mode', 'module - debug'],
      workingDir: 'D:/Projects/My App',
      actionDescription: '构建 HAP',
    })).toEqual({
      command: ['D:/DevEco/tools/hvigorw.bat', 'assembleHap', '--mode', 'module - debug'],
      cwd: 'D:/Projects/My App',
      timeoutMs: 120_000,
      outputBytesCap: 2_000_000,
    });
  });
});
