import { ArrowDown, Check, Copy, Download, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const MAX_RENDERED_LINES = 320;
const MAX_SEARCH_RESULTS = 500;

export function TerminalOutput({ output, running, title = "command-output.log" }: { output: string; running: boolean; title?: string }) {
  const viewportRef = useRef<HTMLPreElement>(null);
  const [query, setQuery] = useState("");
  const [follow, setFollow] = useState(true);
  const [copied, setCopied] = useState(false);
  const allLines = useMemo(() => output.replace(/\r\n/g, "\n").split("\n"), [output]);
  const matchedLines = useMemo(() => query
    ? allLines.map((line, index) => ({ index, line })).filter(({ line }) => line.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    : null, [allLines, query]);
  const visibleLines = matchedLines?.slice(0, MAX_SEARCH_RESULTS) ?? allLines.slice(-MAX_RENDERED_LINES).map((line, offset) => ({ index: Math.max(0, allLines.length - MAX_RENDERED_LINES) + offset, line }));

  useEffect(() => {
    if (follow) viewportRef.current?.scrollTo({ top: viewportRef.current.scrollHeight });
  }, [follow, output]);

  async function copy() {
    await navigator.clipboard?.writeText(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = title.replace(/[^\w.-]+/g, "-");
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="hcode-terminal-output">
      <div className="hcode-terminal-output__toolbar">
        <label><Search size={12} /><input aria-label="搜索命令输出" onChange={(event) => setQuery(event.target.value)} placeholder="搜索日志" value={query} />{query ? <button aria-label="清除搜索" onClick={() => setQuery("")} type="button"><X size={11} /></button> : null}</label>
        <span>{query ? `${matchedLines?.length ?? 0} 处匹配${(matchedLines?.length ?? 0) > MAX_SEARCH_RESULTS ? ` · 显示前 ${MAX_SEARCH_RESULTS} 处` : ""}` : `${allLines.length} 行`}</span>
        <button onClick={() => void copy()} title="复制全部输出" type="button">{copied ? <Check size={12} /> : <Copy size={12} />}</button>
        <button onClick={download} title="下载日志" type="button"><Download size={12} /></button>
        <button className={follow ? "is-active" : undefined} onClick={() => setFollow((value) => !value)} title="自动滚动" type="button"><ArrowDown size={12} /></button>
      </div>
      <pre
        aria-live={running ? "polite" : "off"}
        onScroll={(event) => {
          const node = event.currentTarget;
          if (node.scrollHeight - node.scrollTop - node.clientHeight > 28) setFollow(false);
        }}
        ref={viewportRef}
      >
        {allLines.length > MAX_RENDERED_LINES && !query ? <span className="hcode-terminal-output__truncated">已隐藏前 {allLines.length - MAX_RENDERED_LINES} 行，下载可查看完整日志。{"\n"}</span> : null}
        {visibleLines.map(({ index, line }) => <span className={query ? "is-match" : undefined} key={index}><i>{index + 1}</i>{line || " "}{"\n"}</span>)}
        {running ? <span className="hcode-terminal-output__cursor">▌</span> : null}
      </pre>
    </div>
  );
}
