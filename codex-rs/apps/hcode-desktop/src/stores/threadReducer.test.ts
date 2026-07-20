import { expect, test } from 'vitest';
import { getDisplayItems } from './threadReducer';
import type { AppState } from './appStore';
import type { Thread } from '@generated/app-server/v2/Thread';
import type { ThreadItem } from '@generated/app-server/v2/ThreadItem';
import type { Turn } from '@generated/app-server/v2/Turn';

test('renders a server item only once when it appears in multiple turn snapshots', () => {
  const userItem = {
    id: 'item-user-1',
    type: 'userMessage',
    content: [{ type: 'text', text: '修复重复回复', textElements: [] }],
  } as unknown as ThreadItem;
  const firstTurn = { id: 'turn-1', startedAt: 1, items: [userItem] } as unknown as Turn;
  const completedTurn = { id: 'turn-2', startedAt: 2, items: [userItem] } as unknown as Turn;
  const store = {
    threads: new Map([['thread-1', { id: 'thread-1' } as Thread]]),
    turnsByThread: new Map([['thread-1', new Map([['turn-1', firstTurn], ['turn-2', completedTurn]])]]),
    itemsByThread: new Map([['thread-1', new Map([['item-user-1', userItem]])]]),
    agentMessageDeltaBuffer: new Map(),
    commandOutputBuffer: new Map(),
    pendingApprovals: new Map(),
    pendingUserInputs: new Map(),
  } as unknown as AppState;

  expect(getDisplayItems('thread-1', store).map((item) => item.id)).toEqual(['item-user-1']);
});

test('shows a pending approval only in the task that requested it', () => {
  const resolve = () => undefined;
  const store = {
    threads: new Map([['thread-1', { id: 'thread-1' } as Thread], ['thread-2', { id: 'thread-2' } as Thread]]),
    turnsByThread: new Map(),
    itemsByThread: new Map(),
    agentMessageDeltaBuffer: new Map(),
    commandOutputBuffer: new Map(),
    pendingApprovals: new Map([['approval-1', { requestId: 'approval-1', threadId: 'thread-2', type: 'fileChange', payload: {}, resolve }]]),
    pendingUserInputs: new Map(),
  } as unknown as AppState;

  expect(getDisplayItems('thread-1', store)).toEqual([]);
});

test('shows a pending user question only in the task that requested it', () => {
  const resolve = () => undefined;
  const store = {
    threads: new Map([['thread-1', { id: 'thread-1' } as Thread], ['thread-2', { id: 'thread-2' } as Thread]]),
    turnsByThread: new Map(),
    itemsByThread: new Map(),
    agentMessageDeltaBuffer: new Map(),
    commandOutputBuffer: new Map(),
    pendingApprovals: new Map(),
    pendingUserInputs: new Map([['question-1', {
      requestId: 'question-1',
      threadId: 'thread-2',
      questions: [{
        id: 'target',
        header: '目标',
        question: '选择迁移目标',
        isOther: false,
        isSecret: false,
        options: [{ label: 'HarmonyOS', description: '生成 ArkTS 工程' }],
      }],
      resolve,
    }]]),
  } as unknown as AppState;

  expect(getDisplayItems('thread-1', store)).toEqual([]);
  expect(getDisplayItems('thread-2', store)).toMatchObject([{
    id: 'user-input-question-1',
    type: 'userInput',
    threadId: 'thread-2',
  }]);
});
