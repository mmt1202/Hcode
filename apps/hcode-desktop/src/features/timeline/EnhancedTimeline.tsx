import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { TranscriptItem } from "../threads/threadTypes";
import { VirtualTimelineContainer } from "./VirtualTimelineContainer";
import { TimelineSearch, useTimelineSearch } from "./TimelineSearchHighlight";
import { useUnreadItems } from "./UnreadMarker";
import { ProcessGroup } from "./ProcessGroup";
import { groupTranscriptItems, type ProcessGroupModel } from "./processGrouping";
import { TranscriptItem as TimelineItemComponent } from "../layout/TranscriptItem";

interface EnhancedTimelineProps {
  runtime: AppServerRuntimeController;
  onInspect?: (item: TranscriptItem) => void;
}

export function EnhancedTimeline({ runtime, onInspect }: EnhancedTimelineProps) {
  const thread = runtime.selectedThread;
  const items = thread?.items ?? [];
  const threadId = thread?.threadId ?? null;

  // 搜索功能
  const searchableItems = items.map((item) => ({
    key: item.key,
    text: item.type === "agentMessage" ? item.text :
          item.type === "userMessage" ? item.text :
          item.type === "toolCall" ? item.name + " " + item.input :
          "",
  }));
  const { query, matches, currentMatch, currentMatchIndex, matchCount, next, previous, clear, setQuery } = useTimelineSearch(searchableItems);

  // 未读功能
  const { unreadKeys, unreadCount, markAsRead, markAllAsRead } = useUnreadItems(items, threadId);

  // 分组功能
  const transcriptEntries = groupTranscriptItems(items);
  const groups = transcriptEntries
    .filter((entry): entry is { kind: "processGroup"; group: ProcessGroupModel } => entry.kind === "processGroup")
    .map((entry) => entry.group);

  // 虚拟滚动（仅在超过 500 items 时启用）
  const shouldVirtualize = items.length > 500;

  // 找到第一个未读消息的索引
  const firstUnreadIndex = items.findIndex((item) => unreadKeys.has(item.key));

  // 自动滚动到底部
  const handleScrollToBottom = () => {
    if (unreadCount > 0) {
      markAllAsRead();
    }
  };

  // 监听搜索事件
  useEffect(() => {
    const handleSearch = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.query) {
        setQuery(detail.query);
      }
    };
    window.addEventListener("hcode:timelineSearch", handleSearch);
    return () => window.removeEventListener("hcode:timelineSearch", handleSearch);
  }, [setQuery]);

  if (!shouldVirtualize) {
    // 非虚拟化渲染（<500 items）
    return (
      <div className="enhanced-timeline">
        {query && (
          <TimelineSearch
            currentMatch={currentMatchIndex}
            matchCount={matchCount}
            onClear={clear}
            onNext={next}
            onPrevious={previous}
            onSearch={setQuery}
          />
        )}
        <div className="timeline-content">
          {groups.map((group: ProcessGroupModel, groupIndex: number) => {
            const groupItems = group.items;
            const firstUnreadInGroup = groupItems.findIndex((item) => unreadKeys.has(item.key));

            return (
              <div key={group.id}>
                {/* 如果这个组包含第一个未读消息，显示未读标记 */}
                {firstUnreadInGroup >= 0 && groupIndex > 0 && (
                  <div className="timeline-unread-marker" />
                )}
                <ProcessGroup
                  group={group}
                  onInspect={onInspect}
                  runtime={runtime}
                />
              </div>
            );
          })}
        </div>
        {unreadCount > 0 && (
          <button
            className="timeline-mark-read-button"
            onClick={markAllAsRead}
            type="button"
          >
            标记 {unreadCount} 条消息为已读
          </button>
        )}
      </div>
    );
  }

  // 虚拟化渲染（>=500 items）
  const virtualItems = groups.map((group: ProcessGroupModel) => ({
    estimatedHeight: estimateGroupHeight(group),
    key: group.id,
    render: () => (
      <ProcessGroup
        group={group}
        onInspect={onInspect}
        runtime={runtime}
      />
    ),
  }));

  return (
    <div className="enhanced-timeline enhanced-timeline--virtualized">
      {query && (
        <TimelineSearch
          currentMatch={currentMatchIndex}
          matchCount={matchCount}
          onClear={clear}
          onNext={next}
          onPrevious={previous}
          onSearch={setQuery}
        />
      )}
      <VirtualTimelineContainer
        className="timeline-content"
        items={virtualItems}
        onScrollToBottom={handleScrollToBottom}
        overscan={3}
        scrollAnchor={currentMatch}
      />
      {unreadCount > 0 && (
        <button
          className="timeline-mark-read-button"
          onClick={markAllAsRead}
          type="button"
        >
          标记 {unreadCount} 条消息为已读
        </button>
      )}
    </div>
  );
}

function estimateGroupHeight(group: { items: TranscriptItem[] }): number {
  // 估算组高度的简单启发式
  let height = 60; // 组头部
  for (const item of group.items) {
    if (item.type === "agentMessage") {
      const textLength = item.text.length;
      height += Math.max(80, Math.min(400, textLength / 3));
    } else if (item.type === "userMessage") {
      height += 60;
    } else if (item.type === "toolCall") {
      height += 120;
    } else if (item.type === "commandExecution") {
      height += 100;
    } else {
      height += 40;
    }
  }
  return height;
}
