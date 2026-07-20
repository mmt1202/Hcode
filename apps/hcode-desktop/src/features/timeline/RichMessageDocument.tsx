import { Check, ChevronDown, ChevronUp, Copy, Maximize2 } from "lucide-react";
import { isValidElement, useEffect, useId, useMemo, useRef, useState, type ReactNode, type UIEvent } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";
import { TerminalOutput } from "./TerminalOutput";

const CODE_LINE_HEIGHT = 20;
const CODE_VIEWPORT_LINES = 24;
const CODE_OVERSCAN = 10;

export function RichMessageDocument({ text, onOpenReference }: {
  text: string;
  onOpenReference?: (path: string, line?: number) => void;
}) {
  const segments = splitLegacyAgentMarkup(text);
  return (
    <div className="hcode-conversation-message__document">
      {segments.map((segment, index) => segment.kind === "command"
        ? <details className="hcode-legacy-command-record" key={`command:${index}`}>
            <summary>{legacyCommandLabel(segment.text)} · {legacyCommandBody(segment.text).split(/\r?\n/).filter(Boolean).length} 行</summary>
            <TerminalOutput output={legacyCommandBody(segment.text)} running={false} title={`agent-command-${index + 1}.log`} />
          </details>
        : <MarkdownContent key={`markdown:${index}`} onOpenReference={onOpenReference} text={segment.text} />)}
    </div>
  );
}

export function readableMessageText(text: string) {
  return splitLegacyAgentMarkup(text)
    .filter((segment) => segment.kind === "markdown")
    .map((segment) => stripResidualInternalMarkup(segment.text))
    .filter(Boolean)
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function MarkdownContent({ text, onOpenReference }: { text: string; onOpenReference?: (path: string, line?: number) => void }) {
  const visibleText = stripResidualInternalMarkup(text);
  if (!visibleText.trim()) return null;
  return (
      <ReactMarkdown
        components={{
          a({ children, href, ...props }) {
            const reference = href ? parseFileReference(href) : null;
            return (
              <a
                {...props}
                href={href}
                onClick={reference && onOpenReference ? (event) => {
                  event.preventDefault();
                  onOpenReference(reference.path, reference.line);
                } : undefined}
                rel="noreferrer noopener"
                target={reference ? undefined : "_blank"}
              >{children}</a>
            );
          },
          code({ children, className, ...props }) {
            const value = codeText(children).trim();
            const reference = !className ? parseInlineFileReference(value) : null;
            if (reference && onOpenReference) return <button className="hcode-inline-file-reference" onClick={() => onOpenReference(reference.path, reference.line)} title={`打开 ${reference.path}${reference.line ? ` 第 ${reference.line} 行` : ""}`} type="button">{value}</button>;
            return <code {...props} className={className}>{children}</code>;
          },
          pre({ children }) {
            const textContent = codeText(children);
            const child = isValidElement<{ className?: string }>(children) ? children : null;
            const language = child?.props.className?.replace(/^language-/, "") ?? "";
            if (language.toLowerCase() === "mermaid") return <MermaidDiagram source={textContent} />;
            return <VirtualCodeBlock code={textContent} language={language} />;
          },
        }}
        rehypePlugins={[rehypeKatex]}
        remarkPlugins={[remarkGfm, remarkMath]}
        skipHtml
      >
        {visibleText}
      </ReactMarkdown>
  );
}

function legacyCommandBody(text: string) {
  return text
    .split(/\r?\n/)
    .filter((line) => !/^\s{0,3}#{1,6}\s+/.test(line))
    .join("\n")
    .trim();
}

function legacyCommandLabel(text: string) {
  if (/get-childitem|\b(?:ls|dir|find)\b/i.test(text)) return "扫描目录";
  if (/get-content|select-object|\b(?:cat|type)\b/i.test(text)) return "读取文件";
  if (/select-string|\b(?:rg|grep)\b/i.test(text)) return "搜索代码";
  if (/manifest|config|package\.json|cargo\.toml/i.test(text)) return "检查项目配置";
  return "命令执行记录";
}

function splitLegacyAgentMarkup(source: string): Array<{ kind: "command" | "markdown"; text: string }> {
  const normalized = decodeLegacyNotebookTags(source);
  const tagPattern = /<(\/)?(?:bash_notebook|powershell_notebook)(?:\s[^>]*)?>/gi;
  const segments: Array<{ kind: "command" | "markdown"; text: string }> = [];
  let commandOpen = false;
  let cursor = 0;
  for (const match of normalized.matchAll(tagPattern)) {
    const start = match.index ?? 0;
    const content = normalized.slice(cursor, start).trim();
    const closing = Boolean(match[1]);
    if (content) {
      // Some historical messages were persisted after streaming had already
      // dropped the opening marker. A lone closing marker still means the
      // preceding fragment was tool input, not assistant prose.
      segments.push({ kind: commandOpen || closing ? "command" : "markdown", text: content });
    }
    commandOpen = !closing;
    cursor = start + match[0].length;
  }
  const tail = normalized.slice(cursor).trim();
  if (tail) segments.push({ kind: commandOpen ? "command" : "markdown", text: tail });
  return segments.length ? segments : [{ kind: "markdown", text: normalized }];
}

function decodeLegacyNotebookTags(source: string) {
  // Historical rollouts contain both HTML-escaped and double-escaped tool
  // markers. Decode only these known internal tags; never decode arbitrary
  // assistant HTML into the ReactMarkdown surface.
  return source
    .replace(
      /(?:&amp;)*&lt;(\/?)((?:bash|powershell)_notebook)(?:\s[^&]*?)?(?:&amp;)*&gt;/gi,
      "<$1$2>",
    )
    .replace(/\\<\s*(\/?)\s*((?:bash|powershell)_notebook)(?:\s[^>]*)?\\?>/gi, "<$1$2>")
    .replace(/`\s*<\s*(\/?)\s*((?:bash|powershell)_notebook)(?:\s[^>]*)?>\s*`/gi, "<$1$2>");
}

function stripResidualInternalMarkup(source: string) {
  return source
    .replace(/\\?<\s*\/?\s*(?:bash|powershell)_notebook(?:\s[^>]*)?\\?>/gi, "")
    .replace(/(?:&amp;)*&lt;\s*\/?\s*(?:bash|powershell)_notebook(?:\s[^&]*?)?(?:&amp;)*&gt;/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function VirtualCodeBlock({ code, language }: { code: string; language: string }) {
  const lines = useMemo(() => code.replace(/\n$/, "").split("\n"), [code]);
  const isLong = lines.length > 36;
  const [expanded, setExpanded] = useState(!isLong);
  const [copied, setCopied] = useState(false);
  const [startLine, setStartLine] = useState(0);
  const visibleLineCount = expanded ? CODE_VIEWPORT_LINES : Math.min(16, lines.length);
  const renderStart = expanded ? Math.max(0, startLine - CODE_OVERSCAN) : 0;
  const renderEnd = expanded ? Math.min(lines.length, startLine + visibleLineCount + CODE_OVERSCAN) : visibleLineCount;

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    setStartLine(Math.floor(event.currentTarget.scrollTop / CODE_LINE_HEIGHT));
  }

  async function copy() {
    await navigator.clipboard?.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <div className={`hcode-markdown-code${isLong ? " hcode-markdown-code--long" : ""}`} data-language={language || undefined}>
      <div className="hcode-markdown-code__header">
        <span>{language || "code"}<small>{lines.length} 行</small></span>
        <div>
          {isLong ? (
            <button onClick={() => { setExpanded((value) => !value); setStartLine(0); }} type="button">
              {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}{expanded ? "折叠" : "展开"}
            </button>
          ) : null}
          <button aria-label="复制代码" onClick={() => void copy()} type="button">
            {copied ? <Check size={13} /> : <Copy size={13} />}{copied ? "已复制" : "复制"}
          </button>
        </div>
      </div>
      <div
        className="hcode-markdown-code__viewport"
        onScroll={expanded ? handleScroll : undefined}
        style={{ maxHeight: `${visibleLineCount * CODE_LINE_HEIGHT}px` }}
      >
        <div aria-hidden="true" style={{ height: renderStart * CODE_LINE_HEIGHT }} />
        <pre><code>{lines.slice(renderStart, renderEnd).map((line, index) => (
          <span className="hcode-code-line" key={renderStart + index}>
            <span aria-hidden="true" className="hcode-code-line__number">{renderStart + index + 1}</span>
            <span>{line || " "}</span>
          </span>
        ))}</code></pre>
        <div aria-hidden="true" style={{ height: Math.max(0, lines.length - renderEnd) * CODE_LINE_HEIGHT }} />
      </div>
      {!expanded && isLong ? <button className="hcode-markdown-code__fade" onClick={() => setExpanded(true)} type="button">显示其余 {lines.length - visibleLineCount} 行</button> : null}
    </div>
  );
}

function MermaidDiagram({ source }: { source: string }) {
  const id = useId().replace(/:/g, "-");
  const [svg, setSvg] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [large, setLarge] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void import("mermaid").then(async ({ default: mermaid }) => {
      mermaid.initialize({ securityLevel: "strict", startOnLoad: false, theme: "neutral" });
      const result = await mermaid.render(`hcode-mermaid-${id}`, source);
      if (!cancelled) setSvg(result.svg);
    }).catch((reason) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "图表渲染失败");
    });
    return () => { cancelled = true; };
  }, [id, source]);

  return (
    <div className={`hcode-mermaid${large ? " hcode-mermaid--large" : ""}`}>
      <header><span>Mermaid 图表</span><button onClick={() => setLarge((value) => !value)} type="button"><Maximize2 size={13} />{large ? "还原" : "放大"}</button></header>
      {error ? <pre className="hcode-mermaid__error">{source}\n\n{error}</pre> : svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="hcode-mermaid__loading">正在渲染图表…</div>}
    </div>
  );
}

function parseFileReference(href: string): { path: string; line?: number } | null {
  const decoded = decodeURIComponent(href.replace(/^file:\/\//, ""));
  if (!/^(?:[A-Za-z]:[\\/]|\/)/.test(decoded)) return null;
  const match = decoded.match(/^(.*?)(?:#L(\d+)|:(\d+)(?::\d+)?)?$/);
  if (!match) return null;
  return { path: match[1], line: Number(match[2] ?? match[3]) || undefined };
}

function parseInlineFileReference(value: string): { path: string; line?: number } | null {
  const normalized = value.replace(/^file:\/\//, "");
  const match = normalized.match(/^((?:[A-Za-z]:[\\/]|\/)?[^\n<>:"|?*]+?\.(?:arkts|ets|ts|tsx|js|jsx|json5?|rs|go|py|java|kt|kts|c|cc|cpp|h|hpp|md|toml|yaml|yml|xml|gradle|css|scss|html))(?:#L(\d+)|:(\d+)(?::\d+)?)?$/i);
  if (!match) return null;
  return { path: match[1], line: Number(match[2] ?? match[3]) || undefined };
}

function codeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(codeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return codeText(node.props.children).replace(/\n$/, "");
  return "";
}
