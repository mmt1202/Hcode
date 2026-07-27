import type { TranscriptItem } from "../threads/threadTypes";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { Bot, Braces, Clock3, FilePenLine, Globe2, Plug, RotateCcw, Search, Sparkles, TerminalSquare } from "lucide-react";
import { MessageAttachments } from "./MessageAttachments";
import { TerminalOutput } from "./TerminalOutput";

type ToolTimelineItem = Extract<TranscriptItem, { type: "toolCall" | "event" }>;

export function ToolCallItem({ item, runtime }: { item: ToolTimelineItem; runtime?: AppServerRuntimeController }) {
  if (item.type === "event") {
    return <div className="timeline-event-detail" data-item-key={item.key}><p>{item.description}</p>{item.attachment ? <MessageAttachments attachments={[item.attachment]} runtime={runtime} /> : null}</div>;
  }

  const category = item.category ?? (/read|search|find|list|glob|grep|scan/i.test(item.name) ? "exploration" : "generic");
  const input = category === "exploration" ? explorationSummary(item.input) : item.input;
  const Icon = category === "mcp" ? Plug
    : category === "skill" ? Sparkles
    : category === "subAgent" ? Bot
    : category === "web" ? Globe2
    : category === "exploration" ? Search
    : category === "modification" ? FilePenLine
    : category === "shell" ? TerminalSquare
    : Braces;
  const retryMcp = category === "mcp" && runtime ? async () => {
    const separator = item.name.indexOf(".");
    if (separator < 1) return;
    let args: unknown = {};
    try { args = item.input ? JSON.parse(item.input) : {}; } catch { args = {}; }
    await runtime.runMcpTool({
      arguments: args as never,
      server: item.name.slice(0, separator),
      threadId: item.threadId,
      tool: item.name.slice(separator + 1),
    });
  } : null;
  const retryThroughAgent = category !== "mcp" && runtime ? async () => {
    const input = item.input?.trim();
    await runtime.sendMessage([
      `重试刚才失败的 ${category === "skill" ? "Skill" : category === "subAgent" ? "子 Agent" : "工具"}调用：${item.name}。`,
      input ? `保持原始输入：\n${input}` : "保持原始目标和上下文。",
      "先确认失败原因，再重新执行；不要把未执行的结果当作成功。",
    ].join("\n\n"));
  } : null;

  return (
    <div className={`timeline-card-detail timeline-tool-detail timeline-tool-detail--${category}`} data-item-key={item.key}>
      <div className="timeline-tool-kind"><Icon size={13} /><span>{category === "mcp" ? "MCP" : category === "skill" ? "Skill" : category === "subAgent" ? "子 Agent" : category === "web" ? "Web" : category === "exploration" ? "探索" : category === "modification" ? "文件修改" : category === "shell" ? "命令" : "工具"}</span>{item.durationMs ? <small><Clock3 size={11} />{formatDuration(item.durationMs)}</small> : null}</div>
      {input ? <section><h4>{category === "exploration" ? "目标" : "输入"}</h4><pre>{input}</pre></section> : null}
      {item.output ? <section><h4>{item.status === "failed" ? "失败原因" : "输出"}</h4><TerminalOutput output={item.output} running={item.status === "running"} title={`${safeLogName(item.name)}.log`} /></section> : item.status === "running" ? <p className="timeline-muted">等待工具输出…</p> : null}
      {item.status === "failed" && (retryMcp || retryThroughAgent) ? <button className="timeline-retry-tool" onClick={() => void (retryMcp ?? retryThroughAgent)?.()} type="button"><RotateCcw size={12} />{retryMcp ? "重试 MCP 调用" : "重试失败工具"}</button> : null}
    </div>
  );
}

function explorationSummary(input: string) {
  const value = input.trim();
  if (!value) return "";
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    const path = parsed.path ?? parsed.file ?? parsed.cwd ?? parsed.directory ?? parsed.root;
    const query = parsed.query ?? parsed.pattern ?? parsed.search ?? parsed.glob;
    const parts = [path ? `范围：${String(path)}` : "", query ? `查找：${String(query)}` : ""].filter(Boolean);
    if (parts.length) return parts.join("\n");
  } catch {
    // Historical tool inputs may be plain text rather than JSON.
  }
  const lines = value.split(/\r?\n/).filter(Boolean);
  return lines.length > 4 ? `${lines.slice(0, 4).join("\n")}\n…` : value;
}

function safeLogName(name: string) {
  return name.replace(/[^a-z0-9._-]+/gi, "-") || "tool-output";
}

function formatDuration(durationMs: number) {
  return durationMs < 1000 ? `${durationMs}ms` : `${(durationMs / 1000).toFixed(1)}s`;
}
