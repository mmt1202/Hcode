import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import { TranscriptItem } from "./TranscriptItem";
import { ArrowDown, Bug, Code2, SearchCode, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { hcodeNewTaskSuggestions } from "../hcode/hcodeActions";
import type { HcodeLifecycleRequest, HcodeLifecycleRun } from "../hcode/lifecycleTypes";
import { HcodeLifecycleItem } from "../timeline/HcodeLifecycleItem";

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

export function Transcript({ lifecycleRuns, onRunLifecycle, runtime }: {
  lifecycleRuns: HcodeLifecycleRun[];
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<string>;
  runtime: AppServerRuntimeController;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [followingTail, setFollowingTail] = useState(true);
  const itemCount = runtime.selectedThread?.items.length ?? 0;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport && followingTail) {
      viewport.scrollTo({ behavior: "smooth", top: viewport.scrollHeight });
    }
  }, [followingTail, itemCount]);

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

  if (!runtime.selectedThread || runtime.selectedThread.items.length === 0) {
    return <NewSessionWelcome
      onChoose={(id, prompt) => {
        if (id === "build") void onRunLifecycle({ mode: "build" });
        else if (id === "diagnose") void onRunLifecycle({ mode: "diagnose" });
        else if (id === "understand") void onRunLifecycle({ mode: "analyze" });
        else void runtime.sendMessage(prompt);
      }}
    />;
  }

  const approvals = runtime.pendingApprovals.filter(
    (approval) => approval.threadId === runtime.selectedThread?.threadId,
  );
  const items: TranscriptItemType[] = [
    ...runtime.selectedThread.items,
    ...approvals.map(approvalToTranscriptItem),
  ];

  return (
    <div
      className="transcript"
      onScroll={(event) => {
        const viewport = event.currentTarget;
        setFollowingTail(viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 96);
      }}
      ref={viewportRef}
    >
      {runtime.lastActionError ? (
        <div className="action-error" role="alert">{runtime.lastActionError}</div>
      ) : null}
      {items.map((item) => (
        <TranscriptItem
          key={item.key}
          item={item}
          onApprovalDecision={(id, decision) => runtime.answerApproval(id, decision)}
        />
      ))}
      {lifecycleRuns.filter((run) => run.threadId === runtime.selectedThread?.threadId).map((run) => (
        <HcodeLifecycleItem key={run.id} run={run} />
      ))}
      {!followingTail ? (
        <button
          aria-label="回到最新"
          className="transcript-follow-tail"
          onClick={() => {
            setFollowingTail(true);
            viewportRef.current?.scrollTo({ behavior: "smooth", top: viewportRef.current.scrollHeight });
          }}
          type="button"
        >
          <ArrowDown size={15} /> 回到最新
        </button>
      ) : null}
    </div>
  );
}

type HcodeSuggestionId = (typeof hcodeNewTaskSuggestions)[number]["id"];

function NewSessionWelcome({ onChoose }: { onChoose: (id: HcodeSuggestionId, prompt: string) => void }) {
  const icons = { build: Wrench, diagnose: Bug, review: Code2, understand: SearchCode } as const;
  return (
    <div className="new-session-welcome">
      <div className="welcome-agent-mark">›_</div>
      <h1>我们该构建什么？</h1>
      <div className="welcome-suggestions">
        {hcodeNewTaskSuggestions.map(({ id, label, prompt }) => {
          const Icon = icons[id];
          return <button key={id} onClick={() => onChoose(id, prompt)} type="button"><Icon size={20} /><span>{label}</span></button>;
        })}
      </div>
    </div>
  );
}
