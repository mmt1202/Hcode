import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import { TranscriptItem } from "./TranscriptItem";
import { ArrowDown, ArrowUp, ClipboardCopy, Download, FileDiff, Search, Wrench, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { HcodeLifecycleRequest, HcodeLifecycleRun } from "../hcode/lifecycleTypes";
import { HcodeLifecycleItem } from "../timeline/HcodeLifecycleItem";
import { ProcessGroup } from "../timeline/ProcessGroup";
import { groupTranscriptItems } from "../timeline/processGrouping";
import { calculateTimelineWindow } from "../timeline/timelineWindow";
import { readableMessageText } from "../timeline/RichMessageDocument";

type TimelineScrollState = { anchorKey: string | null; offset: number; scrollTop: number };

function readTimelineScrollState(threadId: string): TimelineScrollState | null {
  try {
    const saved = localStorage.getItem(`hcode:timeline:scroll:${threadId}`);
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved) as TimelineScrollState;
      return typeof parsed.scrollTop === "number" ? parsed : null;
    } catch {
      const scrollTop = Number(saved);
      return Number.isFinite(scrollTop) ? { anchorKey: null, offset: 0, scrollTop } : null;
    }
  } catch {
    return null;
  }
}

function approvalToTranscriptItem(
  approval: AppServerRuntimeController["pendingApprovals"][number],
): TranscriptItemType {
  return {
    createdAt: Date.now(),
    description: approval.description,
    error: approval.error,
    id: String(approval.id),
    key: `${approval.threadId}:approval:${String(approval.id)}`,
    protocolItemId: approval.itemId || null,
    source: "notification",
    status: approval.status === "resolved" ? "approved" : approval.status,
    threadId: approval.threadId,
    title: approval.title,
    turnId: approval.turnId || null,
    type: "approvalRequest",
  };
}

function timelineItemText(item: TranscriptItemType) {
  return [
    "text" in item ? readableMessageText(item.text) : "",
    "command" in item ? item.command : "",
    "output" in item ? item.output : "",
    "title" in item ? item.title : "",
    "description" in item ? item.description : "",
    "filePath" in item ? item.filePath : "",
    "hunks" in item ? item.hunks.join("\n") : "",
    "attachments" in item ? (item.attachments ?? []).map((attachment) => `[${attachment.label}](${attachment.source})`).join("\n") : "",
    "attachment" in item && item.attachment ? `[${item.attachment.label}](${item.attachment.source})` : "",
  ].join("\n").trim();
}

function planStepRelevance(item: TranscriptItemType, step: string) {
  const content = timelineItemText(item).toLocaleLowerCase();
  const query = step.toLocaleLowerCase().trim();
  if (!content || !query) return 0;
  if (content.includes(query)) return 1000;
  return query
    .split(/[\s,，。；;：:、()（）\[\]【】]+/)
    .filter((term) => term.length >= 2)
    .reduce((score, term) => score + (content.includes(term) ? Math.min(term.length, 12) : 0), 0);
}

export function Transcript({ lifecycleRuns, onInspectItem, onRunLifecycle, runtime }: {
  lifecycleRuns: HcodeLifecycleRun[];
  onInspectItem?: (item: TranscriptItemType) => void;
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<string>;
  runtime: AppServerRuntimeController;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [followingTail, setFollowingTail] = useState(true);
  const [requestedStart, setRequestedStart] = useState<number | undefined>();
  const [visibleCount, setVisibleCount] = useState(60);
  const [lastSeenItemCount, setLastSeenItemCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [matchIndex, setMatchIndex] = useState(0);
  const navigationIndexRef = useRef<Record<string, number>>({ tool: -1, change: -1 });
  const itemCount = runtime.selectedThread?.items.length ?? 0;
  const currentLifecycleRuns = lifecycleRuns.filter((run) => run.threadId === runtime.selectedThread?.threadId);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport && followingTail) {
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      viewport.scrollTo?.({ behavior: reduceMotion ? "auto" : "smooth", top: viewport.scrollHeight });
      setLastSeenItemCount(itemCount);
    }
  }, [followingTail, itemCount]);

  useEffect(() => {
    setFollowingTail(true);
    setRequestedStart(undefined);
    const viewport = viewportRef.current;
    const threadId = runtime.selectedThread?.threadId;
    const saved = threadId ? readTimelineScrollState(threadId) : null;
    if (viewport && saved) {
      const anchorIndex = saved.anchorKey ? (runtime.selectedThread?.items ?? []).findIndex((item) => item.key === saved.anchorKey) : -1;
      if (anchorIndex >= 0) setRequestedStart(Math.max(0, anchorIndex - 8));
      setFollowingTail(false);
      window.setTimeout(() => {
        const anchor = saved.anchorKey ? viewport.querySelector<HTMLElement>(`[data-timeline-key="${CSS.escape(saved.anchorKey)}"]`) : null;
        if (anchor) viewport.scrollTop += anchor.getBoundingClientRect().top - viewport.getBoundingClientRect().top - saved.offset;
        else viewport.scrollTop = saved.scrollTop;
      }, 0);
    }
  }, [runtime.selectedThread?.threadId]);

  useEffect(() => {
    const locate = (event: Event) => {
      const detail = (event as CustomEvent<{ query?: string; turnId?: string } | string>).detail;
      const query = typeof detail === "string" ? detail : detail?.query ?? "";
      const turnId = typeof detail === "string" ? null : detail?.turnId ?? null;
      const sourceItems = runtime.selectedThread?.items ?? [];
      const candidates = turnId ? sourceItems.filter((item) => item.turnId === turnId) : sourceItems;
      const ranked = candidates
        .map((item) => ({ item, score: planStepRelevance(item, query) }))
        .sort((left, right) => right.score - left.score);
      const target = ranked[0]?.score
        ? ranked[0].item
        : [...candidates].reverse().find((item) => item.type === "toolCall" || item.type === "commandExecution" || item.type === "diff") ?? candidates.at(-1);
      const exactMatch = target && timelineItemText(target).toLocaleLowerCase().includes(query.toLocaleLowerCase());
      setSearchQuery(exactMatch ? query : "");
      setMatchIndex(0);
      if (!target) return;
      const absoluteIndex = sourceItems.findIndex((item) => item.key === target.key);
      setRequestedStart(Math.max(0, absoluteIndex - 8));
      setFollowingTail(false);
      requestAnimationFrame(() => document.querySelector(`[data-timeline-key="${CSS.escape(target.key)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    };
    window.addEventListener("hcode:timelineSearch", locate);
    return () => window.removeEventListener("hcode:timelineSearch", locate);
  }, [runtime.selectedThread]);

  if (runtime.connection.status === "connecting") {
    return <div className="transcript-empty">正在连接真实 app-server：{runtime.connection.url}</div>;
  }

  if (runtime.connection.status === "error") {
    return (
      <div className="transcript-empty transcript-error">
        <h2>无法连接真实 app-server</h2>
        <p>{runtime.connection.errorMessage}</p>
        <p>启动命令：<code>hcode app-server --listen ws://127.0.0.1:4222</code></p>
      </div>
    );
  }

  if (!runtime.selectedThread || (runtime.selectedThread.items.length === 0 && currentLifecycleRuns.length === 0)) {
    return <NewSessionWelcome />;
  }

  const approvals = runtime.pendingApprovals.filter(
    (approval) => approval.threadId === runtime.selectedThread?.threadId,
  );
  const items: TranscriptItemType[] = [
    ...runtime.selectedThread.items,
    ...approvals.map(approvalToTranscriptItem),
  ];
  const matches = searchQuery.trim() ? items.filter((item) => timelineItemText(item).toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())) : [];
  const displayItems = searchQuery.trim() ? matches : items;
  const timelineWindow = calculateTimelineWindow({
    itemKeys: displayItems.map((item) => item.key),
    requestedStart: followingTail ? undefined : requestedStart,
    visibleCount,
  });
  const visibleItems = displayItems.slice(timelineWindow.start, timelineWindow.end);
  const presentationEntries = groupTranscriptItems(visibleItems);
  const unreadCount = Math.max(0, itemCount - lastSeenItemCount);
  const unreadStartKey = !followingTail && !searchQuery.trim() && unreadCount > 0
    ? items[lastSeenItemCount]?.key ?? null
    : null;

  function serializeTask() {
    const metadata = [
      `# ${runtime.selectedThread?.title || "HCode 任务"}`,
      "",
      runtime.selectedThread?.cwd ? `- 工作区：\`${runtime.selectedThread.cwd}\`` : "",
      `- 任务 ID：\`${runtime.selectedThread?.threadId ?? ""}\``,
      `- 导出时间：${new Date().toLocaleString()}`,
    ].filter(Boolean).join("\n");
    const body = items.map((item) => {
      const label = item.type === "userMessage" ? "用户" : item.type === "agentMessage" ? "Agent" : item.type;
      return `## ${label}\n\n${timelineItemText(item)}`;
    }).join("\n\n---\n\n");
    return `${metadata}\n\n${body}`;
  }

  function downloadTask() {
    const blob = new Blob([serializeTask()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `${runtime.selectedThread?.title || "HCode-task"}.md`; anchor.click(); URL.revokeObjectURL(url);
  }

  function navigateMatch(offset: number) {
    if (!matches.length) return;
    const next = (matchIndex + offset + matches.length) % matches.length; setMatchIndex(next);
    const target = matches[next];
    setRequestedStart(Math.max(0, items.findIndex((item) => item.key === target.key) - 8)); setFollowingTail(false);
    requestAnimationFrame(() => document.querySelector(`[data-timeline-key="${CSS.escape(target.key)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }

  function navigateTimelineKind(kind: "tool" | "change", offset: number) {
    const targets = items.filter((item) => kind === "tool" ? item.type === "toolCall" || item.type === "commandExecution" : item.type === "diff");
    if (!targets.length) return;
    const next = (navigationIndexRef.current[kind] + offset + targets.length) % targets.length;
    navigationIndexRef.current[kind] = next;
    const target = targets[next]; const absoluteIndex = items.findIndex((item) => item.key === target.key);
    setRequestedStart(Math.max(0, absoluteIndex - 8)); setFollowingTail(false);
    requestAnimationFrame(() => document.querySelector(`[data-timeline-key="${CSS.escape(target.key)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }

  function copyLatestTurn() {
    const latestTurnId = [...items].reverse().find((item) => item.turnId)?.turnId;
    const turnItems = latestTurnId ? items.filter((item) => item.turnId === latestTurnId) : items;
    void navigator.clipboard.writeText(turnItems.map(timelineItemText).filter(Boolean).join("\n\n"));
  }

  return (
    <div
      className="transcript"
      onScroll={(event) => {
        const viewport = event.currentTarget;
        const nextFollowingTail = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 96;
        const viewportTop = viewport.getBoundingClientRect().top;
        const anchor = [...viewport.querySelectorAll<HTMLElement>("[data-timeline-key]")].find((node) => node.getBoundingClientRect().bottom >= viewportTop);
        const scrollState: TimelineScrollState = {
          anchorKey: anchor?.dataset.timelineKey ?? null,
          offset: anchor ? anchor.getBoundingClientRect().top - viewportTop : 0,
          scrollTop: viewport.scrollTop,
        };
        try {
          localStorage.setItem(`hcode:timeline:scroll:${runtime.selectedThread?.threadId ?? ""}`, JSON.stringify(scrollState));
        } catch {
          // Timeline interaction must remain usable when browser storage is unavailable or full.
        }
        setFollowingTail(nextFollowingTail);
        if (nextFollowingTail) {
          setRequestedStart(undefined);
        } else {
          setRequestedStart(Math.max(0, Math.floor(viewport.scrollTop / 96)));
          setVisibleCount(Math.max(20, Math.ceil(viewport.clientHeight / 96)));
        }
      }}
      ref={viewportRef}
    >
      <div className="timeline-toolbar">
        <div className="timeline-search"><Search size={14} /><input aria-label="搜索当前任务时间线" onChange={(event) => { setSearchQuery(event.target.value); setMatchIndex(0); }} placeholder="搜索消息、工具、命令或文件" value={searchQuery} />{searchQuery ? <button aria-label="清除搜索" onClick={() => setSearchQuery("")} type="button"><X size={13} /></button> : null}</div>
        {searchQuery ? <span>{matches.length ? `${matchIndex + 1}/${matches.length}` : "无结果"}</span> : null}
        <button aria-label="上一个匹配项" disabled={!matches.length} onClick={() => navigateMatch(-1)} type="button"><ArrowUp size={14} /></button>
        <button aria-label="下一个匹配项" disabled={!matches.length} onClick={() => navigateMatch(1)} type="button"><ArrowDown size={14} /></button>
        <button aria-label="上一个工具调用" onClick={() => navigateTimelineKind("tool", -1)} type="button"><Wrench size={14} /><ArrowUp size={11} /></button>
        <button aria-label="下一个工具调用" onClick={() => navigateTimelineKind("tool", 1)} type="button"><Wrench size={14} /><ArrowDown size={11} /></button>
        <button aria-label="上一个文件变更" onClick={() => navigateTimelineKind("change", -1)} type="button"><FileDiff size={14} /><ArrowUp size={11} /></button>
        <button aria-label="下一个文件变更" onClick={() => navigateTimelineKind("change", 1)} type="button"><FileDiff size={14} /><ArrowDown size={11} /></button>
        <button aria-label="复制最新一轮对话" onClick={copyLatestTurn} type="button"><ClipboardCopy size={14} /><span>本轮</span></button>
        <button aria-label="复制整个任务" onClick={() => void navigator.clipboard.writeText(serializeTask())} type="button"><ClipboardCopy size={14} /></button>
        <button aria-label="导出任务" onClick={downloadTask} type="button"><Download size={14} /></button>
      </div>
      {runtime.lastActionError ? (
        <div className="action-error" role="alert">{runtime.lastActionError}</div>
      ) : null}
      {runtime.selectedThread.lastTurnError ? <TurnRecoveryCard runtime={runtime} /> : null}
      {timelineWindow.topSpacerPx > 0 ? <div aria-hidden="true" className="timeline-window-spacer" style={{ height: timelineWindow.topSpacerPx }} /> : null}
      {presentationEntries.map((entry, index) => {
        const first = entry.kind === "processGroup" ? entry.group.items[0] : entry.item;
        const previousEntry = presentationEntries[index - 1];
        const previous = previousEntry ? (previousEntry.kind === "processGroup" ? previousEntry.group.items.at(-1) : previousEntry.item) : null;
        const entryItems = entry.kind === "processGroup" ? entry.group.items : [entry.item];
        const dateChanged = first && (!previous || new Date(first.createdAt).toDateString() !== new Date(previous.createdAt).toDateString());
        const turnChanged = first?.turnId && previous?.turnId && first.turnId !== previous.turnId;
        return <div data-timeline-key={first?.key} key={entry.kind === "processGroup" ? entry.group.id : entry.item.key}>
          {unreadStartKey && entryItems.some((item) => item.key === unreadStartKey) ? <div className="timeline-unread-separator"><span>新消息</span></div> : null}
          {dateChanged ? <div className="timeline-date-separator"><span>{new Date(first.createdAt).toLocaleDateString()}</span></div> : null}
          {turnChanged ? <div className="timeline-turn-separator"><span>新一轮</span></div> : null}
          {entry.kind === "processGroup" ? <ProcessGroup
          group={entry.group}
          onApprovalDecision={(id, decision) => runtime.answerApproval(id, decision)}
          onInspect={onInspectItem}
          runtime={runtime}
        /> : <TranscriptItem
          item={entry.item}
          runtime={runtime}
          onApprovalDecision={(id, decision) => runtime.answerApproval(id, decision)}
          onInspect={onInspectItem}
        />}
        </div>;
      })}
      {timelineWindow.bottomSpacerPx > 0 ? <div aria-hidden="true" className="timeline-window-spacer" style={{ height: timelineWindow.bottomSpacerPx }} /> : null}
      {currentLifecycleRuns.map((run) => (
        <HcodeLifecycleItem key={run.id} run={run} />
      ))}
      {!followingTail ? (
        <button
          aria-label="回到最新"
          className="transcript-follow-tail"
          onClick={() => {
            setFollowingTail(true);
            setRequestedStart(undefined);
            const viewport = viewportRef.current;
            viewport?.scrollTo?.({ behavior: "smooth", top: viewport.scrollHeight });
          }}
          type="button"
        >
          <ArrowDown size={15} /> 回到最新{unreadCount > 0 ? ` · ${unreadCount}` : ""}
        </button>
      ) : null}
    </div>
  );
}

function TurnRecoveryCard({ runtime }: { runtime: AppServerRuntimeController }) {
  const error = runtime.selectedThread?.lastTurnError;
  if (!error) return null;
  const lastUserMessage = [...(runtime.selectedThread?.items ?? [])]
    .reverse()
    .find((item) => item.type === "userMessage");
  const contextExceeded = error.code === "contextWindowExceeded";
  const authFailed = error.code === "unauthorized";
  const limited = error.code === "usageLimitExceeded" || error.code === "serverOverloaded" || error.code === "responseTooManyFailedAttempts";
  const retryAttachments = lastUserMessage?.type === "userMessage" ? (lastUserMessage.attachments ?? []).map((attachment) => ({
    kind: attachment.kind === "image" || attachment.kind === "localImage" ? "image" as const : attachment.kind === "skill" ? "skill" as const : "file" as const,
    name: attachment.label,
    path: attachment.source,
  })) : [];
  return <section className={`turn-recovery-card turn-error-${error.code ?? "other"}`} role="alert">
    <div><strong>{contextExceeded ? "上下文已达到上限" : authFailed ? "Provider 认证已失效" : limited ? "Provider 当前受限" : "上一轮执行失败"}</strong><p>{error.message}</p>{error.details ? <small>{error.details}</small> : null}</div>
    <div>
      {contextExceeded ? <button onClick={() => void runtime.compactSelectedThread()} type="button">压缩上下文</button> : null}
      {authFailed ? <button onClick={() => window.dispatchEvent(new Event("hcode:openSettings"))} type="button">打开 Provider 设置</button> : null}
      {limited ? <button onClick={() => runtime.refresh()} type="button">刷新连接状态</button> : null}
      {lastUserMessage?.type === "userMessage" ? <button onClick={() => void runtime.sendMessage(lastUserMessage.text, retryAttachments)} type="button">重试上一轮</button> : null}
      <button onClick={() => void runtime.sendMessage("从上一轮失败或中断的位置继续执行。先检查已经完成的工作和失败原因，不要重复已完成的修改。", [])} type="button">从失败处继续</button>
      <button onClick={() => void runtime.resumeSelectedThread()} type="button">重新加载任务</button>
    </div>
  </section>;
}

function NewSessionWelcome() {
  return (
    <div className="new-session-welcome">
      <div className="welcome-agent-mark">›_</div>
      <h1>开始新任务</h1>
      <p className="welcome-subtitle">在下方输入目标，HCode Agent 将在当前项目中读取、修改并验证真实文件。</p>
    </div>
  );
}
