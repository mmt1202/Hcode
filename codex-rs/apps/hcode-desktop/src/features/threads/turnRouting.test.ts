import { expect, test } from 'vitest';
import { routeComposerSubmission } from './turnRouting';

test('routes a follow-up to steer while the active turn is running', () => {
  expect(routeComposerSubmission('turn-running')).toEqual({ kind: 'steer', turnId: 'turn-running' });
});

test('starts a new turn when no task is active', () => {
  expect(routeComposerSubmission(null)).toEqual({ kind: 'start' });
});
