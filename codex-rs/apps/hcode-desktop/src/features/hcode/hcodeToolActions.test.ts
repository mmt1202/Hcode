import { describe, expect, it } from 'vitest';
import { createHcodeToolAction } from './hcodeToolActions';

describe('HCode tool actions', () => {
  it('builds every supported protocol action from desktop form values', () => {
    expect(createHcodeToolAction('build', { buildTask: 'assembleHap' }))
      .toEqual({ hvigorBuild: { task: 'assembleHap' } });
    expect(createHcodeToolAction('dependencies', {})).toBe('ohpmInstall');
    expect(createHcodeToolAction('devices', {})).toBe('hdcListTargets');
    expect(createHcodeToolAction('install', { packagePath: 'entry/build/default/app.hap' }))
      .toEqual({ hdcInstall: { package_path: 'entry/build/default/app.hap' } });
    expect(createHcodeToolAction('launch', { bundleName: 'com.example.app', abilityName: 'EntryAbility' }))
      .toEqual({ hdcLaunch: { bundle_name: 'com.example.app', ability_name: 'EntryAbility' } });
    expect(createHcodeToolAction('logs', { logLines: '500' }))
      .toEqual({ hilogRead: { lines: 500 } });
  });

  it('rejects an incomplete action before asking app-server to build a command', () => {
    expect(() => createHcodeToolAction('install', { packagePath: ' ' })).toThrow('HAP/HSP');
    expect(() => createHcodeToolAction('launch', { bundleName: '', abilityName: '' })).toThrow('Bundle');
  });
});
