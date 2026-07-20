import { useEffect, useState } from "react";

interface UnreadMarkerProps {
  threadId: string | null;
  latestItemKey: string | null;
}

export function UnreadMarker({ threadId, latestItemKey }: UnreadMarkerProps) {
  const [lastReadKey, setLastReadKey] = useState<string | null>(() => getLastReadKey(threadId));
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!threadId) return;
    setLastReadKey(getLastReadKey(threadId));
  }, [threadId]);

  useEffect(() => {
    if (!latestItemKey || !threadId) return;
    // Mark as read when user scrolls to bottom or actively views
    const markRead = () => {
      setLastReadKey(latestItemKey);
      saveLastReadKey(threadId, latestItemKey);
    };
    const timer = window.setTimeout(markRead, 2000);
    return () => window.clearTimeout(timer);
  }, [latestItemKey, threadId]);

  return null;
}

export function useUnreadItems(items: Array<{ key: string }>, threadId: string | null) {
  const [lastReadKey, setLastReadKey] = useState<string | null>(() => getLastReadKey(threadId));
  const [unreadKeys, setUnreadKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!threadId) {
      setUnreadKeys(new Set());
      return;
    }
    const lastRead = getLastReadKey(threadId);
    setLastReadKey(lastRead);
    if (!lastRead) {
      setUnreadKeys(new Set());
      return;
    }
    const lastReadIndex = items.findIndex((item) => item.key === lastRead);
    if (lastReadIndex < 0) {
      setUnreadKeys(new Set());
      return;
    }
    const unread = new Set(items.slice(lastReadIndex + 1).map((item) => item.key));
    setUnreadKeys(unread);
  }, [items, threadId]);

  const markAsRead = (key: string) => {
    if (!threadId) return;
    setLastReadKey(key);
    saveLastReadKey(threadId, key);
    setUnreadKeys(new Set());
  };

  const markAllAsRead = () => {
    if (!threadId || items.length === 0) return;
    const lastKey = items[items.length - 1].key;
    setLastReadKey(lastKey);
    saveLastReadKey(threadId, lastKey);
    setUnreadKeys(new Set());
  };

  return { markAllAsRead, markAsRead, unreadCount: unreadKeys.size, unreadKeys };
}

function getLastReadKey(threadId: string | null): string | null {
  if (!threadId) return null;
  try {
    return sessionStorage.getItem(`hcode:unread:${threadId}`);
  } catch {
    return null;
  }
}

function saveLastReadKey(threadId: string, key: string) {
  try {
    sessionStorage.setItem(`hcode:unread:${threadId}`, key);
  } catch {
    // Ignore storage errors
  }
}
