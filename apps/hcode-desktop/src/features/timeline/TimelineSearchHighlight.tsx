import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

interface TimelineSearchProps {
  onSearch: (query: string) => void;
  onClear: () => void;
  matchCount: number;
  currentMatch: number;
  onNext: () => void;
  onPrevious: () => void;
}

export function TimelineSearch({
  onSearch,
  onClear,
  matchCount,
  currentMatch,
  onNext,
  onPrevious,
}: TimelineSearchProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleOpen = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.query) {
        setQuery(detail.query);
        onSearch(detail.query);
      }
      setIsOpen(true);
    };
    window.addEventListener("hcode:timelineSearch", handleOpen);
    return () => window.removeEventListener("hcode:timelineSearch", handleOpen);
  }, [onSearch]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isOpen) return;
      if (event.key === "Enter") {
        event.preventDefault();
        if (event.shiftKey) onPrevious();
        else onNext();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onNext, onPrevious]);

  const handleClose = () => {
    setIsOpen(false);
    setQuery("");
    onClear();
  };

  const handleChange = (value: string) => {
    setQuery(value);
    onSearch(value);
  };

  if (!isOpen) return null;

  return (
    <div className="timeline-search-bar">
      <Search size={14} />
      <input
        autoFocus
        onChange={(e) => handleChange(e.target.value)}
        placeholder="搜索时间线"
        type="text"
        value={query}
      />
      {matchCount > 0 ? (
        <span className="timeline-search-count">
          {currentMatch + 1} / {matchCount}
        </span>
      ) : query ? (
        <span className="timeline-search-count">无匹配</span>
      ) : null}
      <button
        aria-label="上一个匹配"
        disabled={matchCount === 0}
        onClick={onPrevious}
        type="button"
      >
        ↑
      </button>
      <button
        aria-label="下一个匹配"
        disabled={matchCount === 0}
        onClick={onNext}
        type="button"
      >
        ↓
      </button>
      <button aria-label="关闭搜索" onClick={handleClose} type="button">
        <X size={14} />
      </button>
    </div>
  );
}

export function useTimelineSearch(items: Array<{ key: string; text?: string }>) {
  const [query, setQuery] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [matches, setMatches] = useState<string[]>([]);

  useEffect(() => {
    if (!query.trim()) {
      setMatches([]);
      setCurrentIndex(0);
      return;
    }
    const lowerQuery = query.toLowerCase();
    const found = items
      .filter((item) => {
        const text = item.text?.toLowerCase() ?? "";
        return text.includes(lowerQuery);
      })
      .map((item) => item.key);
    setMatches(found);
    setCurrentIndex(0);
  }, [query, items]);

  const next = () => {
    if (matches.length === 0) return;
    setCurrentIndex((current) => (current + 1) % matches.length);
  };

  const previous = () => {
    if (matches.length === 0) return;
    setCurrentIndex((current) => (current - 1 + matches.length) % matches.length);
  };

  const clear = () => {
    setQuery("");
    setMatches([]);
    setCurrentIndex(0);
  };

  return {
    clear,
    currentMatch: matches[currentIndex] ?? null,
    currentMatchIndex: currentIndex,
    matchCount: matches.length,
    matches,
    next,
    previous,
    query,
    setQuery,
  };
}
