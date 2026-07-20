import { Bot, Check, Copy, Play, RotateCcw, ThumbsDown, ThumbsUp, UserRound } from "lucide-react";
import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { TranscriptItem } from "../threads/threadTypes";
import { MessageAttachments } from "./MessageAttachments";
import { readableMessageText, RichMessageDocument } from "./RichMessageDocument";

type MessageItem = Extract<TranscriptItem, { type: "userMessage" | "agentMessage" }>;

export function AgentMessageItem({ item, runtime }: { item: MessageItem; runtime?: AppServerRuntimeController }) {
  const isUser = item.type === "userMessage";
  const isPending = item.type === "userMessage" && Boolean(item.pending);
  const [feedback, setFeedback] = useState<"positive" | "negative" | null>(null);
  const [actionPending, setActionPending] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const timelineItems = runtime?.selectedThread?.items ?? [];
  const itemIndex = timelineItems.findIndex((candidate) => candidate.key === item.key);
  const lastAgentItem = [...timelineItems].reverse().find((candidate) => candidate.type === "agentMessage");
  const isStreaming = !isUser
    && runtime?.selectedThread?.activeTurnId === item.turnId
    && lastAgentItem?.key === item.key;
  const sourceUserMessage = itemIndex > 0
    ? [...timelineItems.slice(0, itemIndex)].reverse().find((candidate) => candidate.type === "userMessage")
    : null;

  async function runAction(name: string, action: () => Promise<unknown>) {
    if (actionPending) return;
    setActionPending(name);
    setActionError(null);
    try { await action(); } catch (error) { setActionError(error instanceof Error ? error.message : "消息操作失败"); } finally { setActionPending(null); }
  }
  return (
    <article
      aria-label={isUser ? "你的消息" : "HCode 回复"}
      className={`hcode-conversation-message ${isUser ? "hcode-conversation-message--user" : "hcode-conversation-message--assistant"}${!isUser && item.phase === "commentary" ? " hcode-conversation-message--commentary" : ""}`}
      data-item-key={item.key}
      data-testid={`conversation-message-${item.id}`}
    >
      <header className="hcode-conversation-message__meta">
        <span className="hcode-conversation-message__author-icon" aria-hidden="true">
          {isUser ? <UserRound size={14} /> : <Bot size={14} />}
        </span>
        <span>{isUser ? "你" : item.phase === "commentary" ? "HCode · 工作进度" : "HCode"}</span>
        {isPending ? <small>{item.type === "userMessage" && item.pendingMode === "steer" ? "正在追加" : "发送中"}</small> : null}
      </header>
      {item.type === "userMessage" && item.attachments?.length ? (
        <MessageAttachments attachments={item.attachments} runtime={runtime} />
      ) : null}
      <RichMessageDocument
        onOpenReference={(path, line) => {
          window.dispatchEvent(new CustomEvent("hcode:openReference", { detail: { line, path } }));
        }}
        text={item.text}
      />
      {isStreaming ? <span className="streaming-caret" aria-label="正在生成" /> : null}
      {!isPending ? (
        <div className="hcode-conversation-message__actions">
          <button aria-label="复制消息" onClick={() => void navigator.clipboard?.writeText(readableMessageText(item.text))} title="复制消息" type="button">
            <Copy size={13} />
          </button>
          {!isUser && runtime ? (
            <>
              <button
                aria-label="这个回复有帮助"
                className={feedback === "positive" ? "is-active" : undefined}
                disabled={Boolean(actionPending)}
                onClick={() => void runAction("positive", async () => { await runtime.submitMessageFeedback("positive", item.id); setFeedback("positive"); })}
                title="这个回复有帮助"
                type="button"
              >{feedback === "positive" ? <Check size={13} /> : <ThumbsUp size={13} />}</button>
              <button
                aria-label="这个回复需要改进"
                className={feedback === "negative" ? "is-active" : undefined}
                disabled={Boolean(actionPending)}
                onClick={() => void runAction("negative", async () => { await runtime.submitMessageFeedback("negative", item.id); setFeedback("negative"); })}
                title="这个回复需要改进"
                type="button"
              ><ThumbsDown size={13} /></button>
              <button
                aria-label="重新生成回复"
                disabled={Boolean(actionPending) || Boolean(runtime.selectedThread?.activeTurnId)}
                onClick={() => void runAction("regenerate", () => runtime.sendMessage(
                  sourceUserMessage?.type === "userMessage" ? `重新回答这条原始要求，并保持原始任务目标不变：\n\n${sourceUserMessage.text}` : "请重新生成上一条回复，并保持原始任务目标不变。",
                  sourceUserMessage?.type === "userMessage" ? (sourceUserMessage.attachments ?? []).map((attachment) => ({ kind: attachment.kind === "image" || attachment.kind === "localImage" ? "image" as const : attachment.kind === "skill" ? "skill" as const : "file" as const, name: attachment.label, path: attachment.source })) : [],
                ))}
                title="通过真实新 Turn 重新生成"
                type="button"
              ><RotateCcw size={13} /></button>
              <button
                aria-label="继续执行"
                disabled={Boolean(actionPending)}
                onClick={() => void runAction("continue", () => runtime.selectedThread?.activeTurnId ? runtime.steerSelectedTurn("继续执行当前任务。") : runtime.sendMessage("继续执行当前任务。"))}
                title="继续执行当前任务"
                type="button"
              ><Play size={13} /></button>
            </>
          ) : null}
        </div>
      ) : null}
      {actionError ? <p className="message-action-error" role="alert">{actionError}</p> : null}
    </article>
  );
}
