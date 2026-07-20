import type { TranscriptItem } from "../threads/threadTypes";

export type TimelineItemKind = "approval" | "change" | "command" | "event" | "message" | "plan" | "reasoning" | "tool";
export type TimelineItemTone = "active" | "attention" | "danger" | "neutral" | "success";

export interface TimelineItemViewModel {
  isCollapsible: boolean;
  isRunning: boolean;
  item: TranscriptItem;
  kind: TimelineItemKind;
  status: string;
  summary: string;
  title: string;
  tone: TimelineItemTone;
}

function firstLine(text: string) {
  return text.split("\n").find((line) => line.trim())?.trim() ?? "";
}

function executionTone(status: string): TimelineItemTone {
  if (status === "running" || status === "queued") return "active";
  if (status === "failed") return "danger";
  return "success";
}

function commandTitle(command: string) {
  if (/get-childitem|\b(?:ls|dir|find)\b/i.test(command)) return "扫描目录";
  if (/get-content|select-object|\b(?:cat|type)\b/i.test(command)) return "读取文件";
  if (/select-string|\b(?:rg|grep)\b/i.test(command)) return "搜索代码";
  const line = firstLine(command);
  return line.length > 72 ? `${line.slice(0, 69)}…` : line || "执行命令";
}

function assertNever(value: never): never {
  throw new Error(`Unsupported timeline item: ${JSON.stringify(value)}`);
}

export function createTimelineItemViewModel(item: TranscriptItem): TimelineItemViewModel {
  switch (item.type) {
    case "userMessage": {
      const isRunning = Boolean(item.pending);
      return {
        isCollapsible: false,
        isRunning,
        item,
        kind: "message",
        status: isRunning ? "sending" : "complete",
        summary: firstLine(item.text),
        title: "你",
        tone: isRunning ? "active" : "neutral",
      };
    }
    case "agentMessage": {
      return {
        isCollapsible: false,
        isRunning: false,
        item,
        kind: "message",
        status: "complete",
        summary: firstLine(item.text),
        title: "HCode",
        tone: "neutral",
      };
    }
    case "commandExecution": {
      const isRunning = item.status === "running" || item.status === "queued";
      return {
        isCollapsible: true,
        isRunning,
        item,
        kind: "command",
        status: item.status,
        summary: firstLine(item.output) || "等待命令输出…",
        title: commandTitle(item.command),
        tone: executionTone(item.status),
      };
    }
    case "toolCall": {
      const isRunning = item.status === "running" || item.status === "queued";
      const categoryLabel = item.category === "mcp" ? "MCP"
        : item.category === "skill" ? "Skill"
          : item.category === "subAgent" ? "子 Agent"
            : item.category === "web" ? "Web"
              : item.category === "exploration" ? "探索"
                : "工具";
      return {
        isCollapsible: true,
        isRunning,
        item,
        kind: "tool",
        status: item.status,
        summary: firstLine(item.output) || firstLine(item.input) || "等待工具结果…",
        title: `${categoryLabel} · ${item.name}`,
        tone: executionTone(item.status),
      };
    }
    case "diff":
      return {
        isCollapsible: true,
        isRunning: false,
        item,
        kind: "change",
        status: item.status ?? "completed",
        summary: `${item.hunks.length} 个变更块`,
        title: item.filePath,
        tone: item.status === "failed" ? "danger" : "success",
      };
    case "approvalRequest":
      return {
        isCollapsible: false,
        isRunning: item.status === "submitting",
        item,
        kind: "approval",
        status: item.status,
        summary: firstLine(item.error ?? item.description),
        title: item.title,
        tone: item.status === "failed" ? "danger" : item.status === "approved" ? "success" : "attention",
      };
    case "reasoning":
      return {
        isCollapsible: true,
        isRunning: false,
        item,
        kind: "reasoning",
        status: "complete",
        summary: firstLine(item.text),
        title: "推理",
        tone: "neutral",
      };
    case "plan":
      return {
        isCollapsible: true,
        isRunning: false,
        item,
        kind: "plan",
        status: "complete",
        summary: firstLine(item.text),
        title: "计划",
        tone: "neutral",
      };
    case "event":
      return {
        isCollapsible: true,
        isRunning: item.status === "running" || item.status === "inProgress",
        item,
        kind: "event",
        status: item.status,
        summary: firstLine(item.description),
        title: item.title,
        tone: item.status === "failed" || item.status === "error" || item.status === "denied" || item.status === "timedOut" || item.status === "aborted" || item.status === "blocked"
          ? "danger"
          : item.status === "warning" || item.status === "running" || item.status === "inProgress"
            ? "attention"
            : "neutral",
      };
    default:
      return assertNever(item);
  }
}
