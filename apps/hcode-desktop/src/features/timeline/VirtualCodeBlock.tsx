import { Check, ChevronDown, ChevronUp, Copy, Maximize2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const CODE_LINE_HEIGHT = 20;
const CODE_VIEWPORT_LINES = 30;
const CODE_OVERSCAN = 10;
const VIRTUALIZATION_THRESHOLD = 200;

interface VirtualCodeBlockProps {
  code: string;
  language?: string;
}

export function VirtualCodeBlock({ code, language }: VirtualCodeBlockProps) {
  const lines = useMemo(() => code.replace(/\n$/, "").split("\n"), [code]);
  const shouldVirtualize = lines.length > VIRTUALIZATION_THRESHOLD;
  const isLong = lines.length > 36;
  const [expanded, setExpanded] = useState(!isLong);
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    await navigator.clipboard?.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  if (!shouldVirtualize) {
    return (
      <div className="hcode-code-block">
        <div className="hcode-code-block__header">
          {language ? <span className="hcode-code-block__language">{language}</span> : null}
          <span className="hcode-code-block__meta">{lines.length} 行</span>
          <button onClick={() => void copyCode()} title="复制代码" type="button">
            {copied ? <Check size={13} /> : <Copy size={13} />}
          </button>
          {isLong ? (
            <button onClick={() => setExpanded((v) => !v)} title={expanded ? "折叠代码" : "展开代码"} type="button">
              {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          ) : null}
        </div>
        <pre className={expanded ? "expanded" : "collapsed"}>
          <code className={language ? `language-${language}` : undefined}>
            {lines.map((line, index) => (
              <span className="code-line" key={index}>
                <span className="code-line-number">{index + 1}</span>
                <span className="code-line-content">{line || " "}</span>
                {"\n"}
              </span>
            ))}
          </code>
        </pre>
        {!expanded && isLong ? (
          <button className="hcode-code-block__expand" onClick={() => setExpanded(true)} type="button">
            <ChevronDown size={14} />
            展开查看剩余 {lines.length - 20} 行
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <VirtualizedCodeBlock
      code={code}
      copied={copied}
      expanded={expanded}
      language={language}
      lines={lines}
      onCopy={copyCode}
      onToggleExpand={() => setExpanded((v) => !v)}
    />
  );
}

interface VirtualizedCodeBlockProps {
  code: string;
  lines: string[];
  language?: string;
  expanded: boolean;
  copied: boolean;
  onToggleExpand: () => void;
  onCopy: () => void;
}

function VirtualizedCodeBlock({
  code,
  lines,
  language,
  expanded,
  copied,
  onToggleExpand,
  onCopy,
}: VirtualizedCodeBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => {
      setContainerHeight(container.clientHeight);
    });
    observer.observe(container);
    setContainerHeight(container.clientHeight);
    return () => observer.disconnect();
  }, []);

  const handleScroll = () => {
    const container = containerRef.current;
    if (container) setScrollTop(container.scrollTop);
  };

  const totalHeight = lines.length * CODE_LINE_HEIGHT;
  const visibleLines = expanded ? CODE_VIEWPORT_LINES * 2 : CODE_VIEWPORT_LINES;
  const maxHeight = expanded ? totalHeight : visibleLines * CODE_LINE_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / CODE_LINE_HEIGHT) - CODE_OVERSCAN);
  const endIndex = Math.min(lines.length - 1, Math.ceil((scrollTop + containerHeight) / CODE_LINE_HEIGHT) + CODE_OVERSCAN);
  const visibleLineItems = lines.slice(startIndex, endIndex + 1);
  const offsetY = startIndex * CODE_LINE_HEIGHT;

  return (
    <div className="hcode-code-block hcode-code-block--virtualized">
      <div className="hcode-code-block__header">
        {language ? <span className="hcode-code-block__language">{language}</span> : null}
        <span className="hcode-code-block__meta">{lines.length} 行 · 虚拟滚动</span>
        <button onClick={onCopy} title="复制代码" type="button">
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
        <button onClick={onToggleExpand} title={expanded ? "折叠代码" : "展开代码"} type="button">
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>
      <div
        className="hcode-code-block__viewport"
        onScroll={handleScroll}
        ref={containerRef}
        style={{ height: `${maxHeight}px`, overflow: "auto", position: "relative" }}
      >
        <div style={{ height: `${totalHeight}px`, position: "relative" }}>
          <pre style={{ transform: `translateY(${offsetY}px)`, willChange: "transform" }}>
            <code className={language ? `language-${language}` : undefined}>
              {visibleLineItems.map((line, index) => {
                const lineNumber = startIndex + index + 1;
                return (
                  <span className="code-line" key={lineNumber}>
                    <span className="code-line-number">{lineNumber}</span>
                    <span className="code-line-content">{line || " "}</span>
                    {"\n"}
                  </span>
                );
              })}
            </code>
          </pre>
        </div>
      </div>
      {!expanded ? (
        <button className="hcode-code-block__expand" onClick={onToggleExpand} type="button">
          <ChevronDown size={14} />
          展开查看全部 {lines.length} 行
        </button>
      ) : null}
    </div>
  );
}
