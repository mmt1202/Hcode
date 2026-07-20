import { expect, test } from 'vitest';
import { buildTurnInput } from './composerInput';

test('preserves text and turns selected local files into real app-server inputs', () => {
  expect(buildTurnInput('检查这些资源', ['D:/work/logo.png', 'D:/work/config.json'], [{ name: 'hcode-arkts-fix', path: 'D:/Hcode/skills/arkts/SKILL.md' }])).toEqual([
    { type: 'text', text: '检查这些资源', text_elements: [] },
    { type: 'localImage', path: 'D:/work/logo.png', detail: 'auto' },
    { type: 'mention', name: 'config.json', path: 'D:/work/config.json' },
    { type: 'skill', name: 'hcode-arkts-fix', path: 'D:/Hcode/skills/arkts/SKILL.md' },
  ]);
});
