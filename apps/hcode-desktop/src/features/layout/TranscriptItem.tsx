import { Bot, Brain, FileDiff, GitPullRequest, LockKeyhole, PanelRightOpen, Plug, Route, Sparkles, Terminal, Wrench } from "lucide-react";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { AgentMessageItem } from "../timeline/AgentMessageItem";
import { ApprovalItem } from "../timeline/ApprovalItem";
import { CommandItem } from "../timeline/CommandItem";
import { FileChangeItem } from "../timeline/FileChangeItem";
import { PlanItem } from "../timeline/PlanItem";
import { ReasoningItem } from "../timeline/ReasoningItem";
import { ToolCallItem } from "../timeline/ToolCallItem";
import { createTimelineItemViewModel } from "../timeline/timelineItemViewModel";
import { TimelineCard } from "../timeline/TimelineCard";

function assertNever(value: never): never {
  throw new Error(`Unsupported timeline item: ${JSON.stringify(value)}`);
}

const statusLabels: Record<string, string> = {
  approved: "已允许",
  aborted: "已终止",
  blocked: "已阻止",
  complete: "已完成",
  completed: "已完成",
  denied: "已拒绝",
  failed: "失败",
  inProgress: "进行中",
  pending: "等待审批",
  queued: "排队中",
  running: "运行中",
  sending: "发送中",
  streaming: "生成中",
  submitting: "提交中",
  timedOut: "已超时",
  warning: "需要注意",
};

function TimelineIcon({ item, kind }: { item: TranscriptItemType; kind: ReturnType<typeof createTimelineItemViewModel>["kind"] }) {
  if (kind === "command") return <Terminal size={16} />;
  if (kind === "tool" && item.type === "toolCall") {
    if (item.category === "mcp") return <Plug size={16} />;
    if (item.category === "skill") return <Sparkles size={16} />;
    if (item.category === "subAgent") return <Bot size={16} />;
    return <Wrench size={16} />;
  }
  if (kind === "approval") return <LockKeyhole size={16} />;
  if (kind === "change") return <FileDiff size={16} />;
  if (kind === "reasoning") return <Brain size={16} />;
  if (kind === "plan") return <Route size={16} />;
  if (kind === "event") return <GitPullRequest size={16} />;
  return null;
}

export function TranscriptItem({ item, onApprovalDecision, onInspect, runtime }: {
  item: TranscriptItemType;
  runtime?: AppServerRuntimeController;
  onApprovalDecision?: (id: string, decision: "accept" | "decline") => void;
  onInspect?: (item: TranscriptItemType) => void;
}) {
  const viewModel = createTimelineItemViewModel(item);
  const activelyStreaming = item.type === "agentMessage"
    && runtime?.selectedThread?.activeTurnId === item.turnId
    && [...(runtime.selectedThread?.items ?? [])].reverse().find((candidate) => candidate.type === "agentMessage")?.key === item.key;
  let content;

  switch (item.type) {
    case "userMessage":
    case "agentMessage":
      content = <AgentMessageItem item={item} runtime={runtime} />;
      break;
    case "commandExecution":
      content = <CommandItem item={item} runtime={runtime} />;
      break;
    case "toolCall":
    case "event":
      content = <ToolCallItem item={item} runtime={runtime} />;
      break;
    case "reasoning":
      content = <ReasoningItem item={item} />;
      break;
    case "plan":
      content = <PlanItem item={item} />;
      break;
    case "approvalRequest":
      content = <ApprovalItem item={item} onDecision={onApprovalDecision} />;
      break;
    case "diff":
      content = <FileChangeItem item={item} />;
      break;
    default:
      return assertNever(item);
  }

  const presentedContent = viewModel.kind === "message" ? content : (
    <TimelineCard
      collapsible={viewModel.isCollapsible}
      defaultExpanded={viewModel.isRunning || viewModel.tone === "danger"}
      icon={<TimelineIcon item={item} kind={viewModel.kind} />}
      isRunning={viewModel.isRunning}
      status={statusLabels[viewModel.status] ?? viewModel.status}
      summary={viewModel.summary}
      title={viewModel.title}
      tone={viewModel.tone}
    >
      {content}
    </TimelineCard>
  );

  return (
    <div
      aria-busy={activelyStreaming || viewModel.isRunning}
      className={`timeline-item-shell timeline-tone-${viewModel.tone}`}
      data-status={viewModel.status}
      data-testid={`timeline-item-${item.id}`}
      data-timeline-kind={viewModel.kind}
      data-tone={viewModel.tone}
    >
      {presentedContent}
      {viewModel.kind !== "message" && onInspect ? (
        <button
          aria-label={`在详情中打开 ${viewModel.kind === "change" ? "文件变更" : viewModel.title}`}
          className="timeline-inspect-button"
          onClick={() => onInspect(item)}
          title="在详情中打开"
          type="button"
        >
          <PanelRightOpen size={14} />
        </button>
      ) : null}
    </div>
  );
}
