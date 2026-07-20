import { useEffect, useRef, useState, type ReactNode } from "react";

export interface VirtualTimelineItem {
  key: string;
  estimatedHeight: number;
  render: () => ReactNode;
}

interface VirtualTimelineContainerProps {
  items: VirtualTimelineItem[];
  overscan?: number;
  className?: string;
  onScrollToBottom?: () => void;
  scrollAnchor?: string | null;
}

interface ItemLayout {
  key: string;
  offset: number;
  height: number;
}

const SCROLL_THROTTLE_MS = 16;
const RESIZE_DEBOUNCE_MS = 150;

export function VirtualTimelineContainer({
  items,
  overscan = 3,
  className,
  onScrollToBottom,
  scrollAnchor,
}: VirtualTimelineContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const [layouts, setLayouts] = useState<ItemLayout[]>([]);
  const measureCache = useRef<Map<string, number>>(new Map());
  const lastScrollTime = useRef(0);
  const resizeTimer = useRef<number | null>(null);
  const scrollAnchorRef = useRef(scrollAnchor);

  // Update layouts when items change or measurements update
  useEffect(() => {
    let offset = 0;
    const newLayouts: ItemLayout[] = items.map((item) => {
      const measuredHeight = measureCache.current.get(item.key);
      const height = measuredHeight ?? item.estimatedHeight;
      const layout = { height, key: item.key, offset };
      offset += height;
      return layout;
    });
    setLayouts(newLayouts);
  }, [items]);

  // Measure rendered items
  useEffect(() => {
    if (!contentRef.current) return;
    const elements = contentRef.current.querySelectorAll<HTMLElement>("[data-item-key]");
    let needsUpdate = false;
    elements.forEach((element) => {
      const key = element.dataset.itemKey;
      if (!key) return;
      const height = element.offsetHeight;
      const cached = measureCache.current.get(key);
      if (cached !== height) {
        measureCache.current.set(key, height);
        needsUpdate = true;
      }
    });
    if (needsUpdate) {
      let offset = 0;
      const updatedLayouts: ItemLayout[] = items.map((item) => {
        const height = measureCache.current.get(item.key) ?? item.estimatedHeight;
        const layout = { height, key: item.key, offset };
        offset += height;
        return layout;
      });
      setLayouts(updatedLayouts);
    }
  });

  // Handle scroll with throttling
  const handleScroll = () => {
    const now = Date.now();
    if (now - lastScrollTime.current < SCROLL_THROTTLE_MS) return;
    lastScrollTime.current = now;

    const container = containerRef.current;
    if (!container) return;

    const newScrollTop = container.scrollTop;
    setScrollTop(newScrollTop);

    // Check if at bottom
    if (onScrollToBottom) {
      const atBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
      if (atBottom) onScrollToBottom();
    }

    // Save scroll position
    saveScrollPosition(newScrollTop);
  };

  // Handle resize with debouncing
  const handleResize = () => {
    if (resizeTimer.current) window.clearTimeout(resizeTimer.current);
    resizeTimer.current = window.setTimeout(() => {
      const container = containerRef.current;
      if (container) setContainerHeight(container.clientHeight);
    }, RESIZE_DEBOUNCE_MS);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    setContainerHeight(container.clientHeight);
    const observer = new ResizeObserver(handleResize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Restore scroll position or anchor
  useEffect(() => {
    const container = containerRef.current;
    if (!container || layouts.length === 0) return;

    if (scrollAnchor && scrollAnchor !== scrollAnchorRef.current) {
      scrollAnchorRef.current = scrollAnchor;
      const layout = layouts.find((l) => l.key === scrollAnchor);
      if (layout) {
        container.scrollTop = layout.offset;
        return;
      }
    }

    // Restore saved position on mount
    const saved = restoreScrollPosition();
    if (saved !== null && container.scrollTop === 0) {
      container.scrollTop = saved;
    }
  }, [layouts, scrollAnchor]);

  // Calculate visible range
  const totalHeight = layouts.length > 0 ? layouts[layouts.length - 1].offset + layouts[layouts.length - 1].height : 0;
  const startIndex = Math.max(0, layouts.findIndex((layout) => layout.offset + layout.height >= scrollTop) - overscan);
  const endIndex = Math.min(layouts.length - 1, layouts.findIndex((layout) => layout.offset > scrollTop + containerHeight) + overscan);
  const visibleItems = endIndex >= startIndex ? items.slice(startIndex, endIndex + 1) : [];
  const offsetY = startIndex >= 0 && layouts[startIndex] ? layouts[startIndex].offset : 0;

  return (
    <div
      className={className}
      onScroll={handleScroll}
      ref={containerRef}
      style={{ height: "100%", overflow: "auto", position: "relative" }}
    >
      <div style={{ height: `${totalHeight}px`, position: "relative" }}>
        <div ref={contentRef} style={{ transform: `translateY(${offsetY}px)`, willChange: "transform" }}>
          {visibleItems.map((item) => (
            <div data-item-key={item.key} key={item.key}>
              {item.render()}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function saveScrollPosition(position: number) {
  try {
    sessionStorage.setItem("hcode:timeline:scroll", String(position));
  } catch {
    // Ignore storage errors
  }
}

function restoreScrollPosition(): number | null {
  try {
    const saved = sessionStorage.getItem("hcode:timeline:scroll");
    return saved ? Number(saved) : null;
  } catch {
    return null;
  }
}
