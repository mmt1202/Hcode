import type { Thread } from '@generated/app-server/v2/Thread';
import type { ThreadItem } from '@generated/app-server/v2/ThreadItem';
import type { AppState } from './appStore';
import type { ApprovalAction } from '@/services/app-server/approvalResponses';
import type { ToolRequestUserInputQuestion } from '@generated/app-server/v2/ToolRequestUserInputQuestion';
import type { ToolRequestUserInputResponse } from '@generated/app-server/v2/ToolRequestUserInputResponse';

export type DisplayItemType =
  | 'userMessage'
  | 'agentMessage'
  | 'commandExecution'
  | 'fileChange'
  | 'mcpTool'
  | 'approval'
  | 'userInput'
  | 'reasoning'
  | 'warning'
  | 'turnSummary';

export interface DisplayItem {
  id: string;
  type: DisplayItemType;
  threadId: string;
  turnId?: string;
  // userMessage
  text?: string;
  // agentMessage
  markdown?: string;
  isStreaming?: boolean;
  // commandExecution
  command?: string;
  commandStatus?: string;
  output?: string;
  exitCode?: number | null;
  // fileChange
  changes?: unknown[];
  fileChangeStatus?: string;
  // mcpTool
  server?: string;
  tool?: string;
  toolStatus?: string;
  toolArguments?: unknown;
  // reasoning
  summary?: string[];
  reasoningContent?: string[];
  // approval
  approval?: {
    requestId: string;
    type: string;
    payload: unknown;
    resolve: (decision: ApprovalAction) => void;
  };
  userInput?: {
    requestId: string;
    questions: ToolRequestUserInputQuestion[];
    resolve: (response: ToolRequestUserInputResponse) => void;
  };
  // warning
  message?: string;
  // raw item
  raw?: ThreadItem;
}

/**
 * Builds an ordered list of DisplayItems for the active thread,
 * merging live delta buffers for in-progress items.
 */
export function getDisplayItems(
  threadId: string,
  store: AppState,
): DisplayItem[] {
  const thread: Thread | undefined = store.threads.get(threadId);
  if (!thread) return [];

  const turns = store.turnsByThread.get(threadId);
  const itemsMap = store.itemsByThread.get(threadId);
  const result: DisplayItem[] = [];
  const renderedItemIds = new Set<string>();

  // If we have explicit items in the store, use those ordered by turns
  if (turns && turns.size > 0) {
    const sortedTurns = Array.from(turns.values()).sort(
      (a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0),
    );

    for (const turn of sortedTurns) {
      const turnItems: ThreadItem[] =
        itemsMap
          ? turn.items.map((i) => itemsMap.get(i.id) ?? i)
          : turn.items;

      for (const item of turnItems) {
        if (renderedItemIds.has(item.id)) {
          continue;
        }
        const display = mapItemToDisplay(item, threadId, turn.id, store);
        if (display) {
          renderedItemIds.add(item.id);
          result.push(display);
        }
      }
    }
  } else if (itemsMap && itemsMap.size > 0) {
    // Fallback: items without turn ordering
    for (const item of itemsMap.values()) {
      if (renderedItemIds.has(item.id)) {
        continue;
      }
      const display = mapItemToDisplay(item, threadId, undefined, store);
      if (display) {
        renderedItemIds.add(item.id);
        result.push(display);
      }
    }
  }

  // Inject pending approvals as approval items
  for (const [_reqId, approval] of store.pendingApprovals) {
    if (approval.threadId !== threadId) {
      continue;
    }
    result.push({
      id: `approval-${approval.requestId}`,
      type: 'approval',
      threadId,
      approval: {
        requestId: approval.requestId,
        type: approval.type,
        payload: approval.payload,
        resolve: approval.resolve,
      },
    });
  }

  for (const [_requestId, request] of store.pendingUserInputs) {
    if (request.threadId !== threadId) {
      continue;
    }
    result.push({
      id: `user-input-${request.requestId}`,
      type: 'userInput',
      threadId,
      userInput: request,
    });
  }

  return result;
}

function mapItemToDisplay(
  item: ThreadItem,
  threadId: string,
  turnId: string | undefined,
  store: AppState,
): DisplayItem | null {
  switch (item.type) {
    case 'userMessage':
      return {
        id: item.id,
        type: 'userMessage',
        threadId,
        turnId,
        text: item.content
          .filter((c) => c.type === 'text')
          .map((c) => (c.type === 'text' ? c.text : ''))
          .join(''),
        raw: item,
      };

    case 'agentMessage': {
      const streamingText = store.agentMessageDeltaBuffer.get(item.id);
      const isStreaming = streamingText !== undefined;
      return {
        id: item.id,
        type: 'agentMessage',
        threadId,
        turnId,
        markdown: isStreaming ? streamingText : item.text,
        isStreaming,
        raw: item,
      };
    }

    case 'commandExecution': {
      const buffered = store.commandOutputBuffer.get(item.id);
      const output = buffered !== undefined ? buffered : (item.aggregatedOutput ?? '');
      return {
        id: item.id,
        type: 'commandExecution',
        threadId,
        turnId,
        command: item.command,
        commandStatus: item.status as string,
        output: output.slice(0, 5000),
        exitCode: item.exitCode,
        raw: item,
      };
    }

    case 'fileChange':
      return {
        id: item.id,
        type: 'fileChange',
        threadId,
        turnId,
        changes: item.changes,
        fileChangeStatus: item.status as string,
        raw: item,
      };

    case 'mcpToolCall':
      return {
        id: item.id,
        type: 'mcpTool',
        threadId,
        turnId,
        server: item.server,
        tool: item.tool,
        toolStatus: item.status as string,
        toolArguments: item.arguments,
        raw: item,
      };

    case 'reasoning':
      return {
        id: item.id,
        type: 'reasoning',
        threadId,
        turnId,
        summary: item.summary,
        reasoningContent: item.content,
        raw: item,
      };

    case 'plan':
      return {
        id: item.id,
        type: 'agentMessage',
        threadId,
        turnId,
        markdown: item.text,
        isStreaming: false,
        raw: item,
      };

    default:
      return null;
  }
}
