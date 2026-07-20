import { expect, test } from 'vitest';
import { groupTasksByProject } from './projectTasks';

test('groups materialized tasks under their working directory and hides ephemeral tasks', () => {
  const projects = groupTasksByProject([
    { id: 'one', cwd: 'D:/work/harmony-app', name: '修复登录', preview: '', updatedAt: 2, ephemeral: false },
    { id: 'two', cwd: 'D:/work/harmony-app', name: null, preview: '分析工程', updatedAt: 1, ephemeral: false },
    { id: 'draft', cwd: 'D:/work/harmony-app', name: null, preview: '', updatedAt: 3, ephemeral: true },
  ]);

  expect(projects).toEqual([
    {
      cwd: 'D:/work/harmony-app',
      name: 'harmony-app',
      tasks: [
        { id: 'one', title: '修复登录' },
        { id: 'two', title: '分析工程' },
      ],
    },
  ]);
});
