# HCode Desktop Timeline Enhancements Integration Guide

这个文档提供了九大功能闭环的集成说明和使用示例。

## 1. 时间线虚拟滚动

使用 `VirtualTimelineContainer` 包装大型时间线（>500 items）

```tsx
import { VirtualTimelineContainer } from "./VirtualTimelineContainer";

const virtualItems = items.map((item) => ({
  key: item.key,
  estimatedHeight: estimateItemHeight(item),
  render: () => <TimelineItem item={item} />,
}));

<VirtualTimelineContainer
  items={virtualItems}
  overscan={3}
  scrollAnchor={currentAnchor}
  onScrollToBottom={() => markAllAsRead()}
/>
```

## 2. 时间线搜索与高亮

```tsx
import { TimelineSearch, useTimelineSearch } from "./TimelineSearchHighlight";

const { query, matches, currentMatch, currentMatchIndex, matchCount, next, previous, clear, setQuery } = useTimelineSearch(items);

<TimelineSearch
  onSearch={setQuery}
  onClear={clear}
  matchCount={matchCount}
  currentMatch={currentMatchIndex}
  onNext={next}
  onPrevious={previous}
/>
```

## 3. 未读消息标记

```tsx
import { UnreadMarker, useUnreadItems } from "./UnreadMarker";

const { unreadKeys, unreadCount, markAsRead, markAllAsRead } = useUnreadItems(items, threadId);

<UnreadMarker threadId={threadId} latestItemKey={items[items.length - 1]?.key} />
```

## 4. Provider 错误专项 UI

```tsx
import { ProviderErrorPanel, parseProviderError } from "../errors/ProviderErrorPanel";

const handleSendError = (error: unknown) => {
  const providerError = parseProviderError(error);
  if (providerError) {
    setCurrentError(providerError);
  }
};

{currentError && (
  <ProviderErrorPanel
    error={currentError}
    onRetry={() => {
      setCurrentError(null);
      performPrimaryAction();
    }}
    onDismiss={() => setCurrentError(null)}
    onOpenSettings={() => {
      setCurrentError(null);
      navigateToSettings();
    }}
  />
)}
```

## 5. 连接恢复

```tsx
import { ConnectionRecoveryBanner, RuntimeCrashRecovery } from "../recovery/RecoveryComponents";

<ConnectionRecoveryBanner
  isConnected={runtime.connection.status === "connected"}
  isReconnecting={runtime.connection.status === "connecting"}
  onRetry={() => runtime.refresh()}
  lastError={runtime.connection.error}
/>
```

详细示例请参考 `EnhancedTimeline.tsx` 的完整实现。
