import { ArrowDown, ArrowUp, Bot, Brain, Bug, ChevronDown, FileCode2, FolderSearch2, Hammer, ListPlus, Mic, MicOff, Paperclip, Pencil, Plus, Search, Send, Server, ShieldCheck, Smartphone, Sparkles, Square, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { RuntimeMessageAttachment } from "../../app-server/runtimeTypes";
import { ComposerAttachment } from "./ComposerAttachment";
import { deriveComposerAction } from "./composerAction";
import { attachmentFromPath, type ComposerDraft, type ComposerMention } from "./composerTypes";
import { findComposerTrigger, replaceComposerTrigger } from "./triggers";
import type { HcodeLifecycleRequest } from "../hcode/lifecycleTypes";

type ComposerPanel = "access" | "add" | "harmony" | "model" | "skills" | null;
type QueuedComposerMessage = { attachments?: RuntimeMessageAttachment[]; id: string; text: string };

const accessModes = [
  { id: "untrusted", label: "请求批准", detail: "编辑外部文件和使用互联网时始终询问" },
  { id: "on-request", label: "替我审批", detail: "仅对检测到的风险操作请求批准" },
  { id: "never", label: "完全访问权限", detail: "可不受限制地访问互联网和您电脑上的文件" },
] as const;

const effortLabels: Record<string, string> = {
  low: "轻度",
  medium: "中",
  high: "高",
  xhigh: "极高",
};

const slashCommands = [
  "/analyze", "/build", "/compact", "/diagnose", "/docs", "/files", "/fork", "/mcp",
  "/migrate", "/new", "/resume", "/review", "/search", "/skills", "/stop", "/threads",
] as const;

function composeDraftText(draft: ComposerDraft) {
  const attachmentPaths = new Set(draft.attachments.map((attachment) => attachment.path));
  const references = draft.mentions
    .filter((mention) => mention.kind !== "command" && !(mention.kind === "file" && attachmentPaths.has(mention.value)) && !(mention.kind === "skill" && mention.path))
    .map((mention) => mention.kind === "file" ? `@${mention.value.includes(" ") ? `"${mention.value}"` : mention.value}` : mention.value);
  return [[...new Set(references)].join(" "), draft.text.trim()].filter(Boolean).join("\n");
}

function runtimeDraftAttachments(draft: ComposerDraft): RuntimeMessageAttachment[] {
  return [
    ...draft.attachments.map((attachment) => ({ kind: attachment.kind, name: attachment.name, path: attachment.path })),
    ...draft.mentions.filter((mention) => mention.kind === "skill" && mention.path).map((mention) => ({ kind: "skill" as const, name: mention.label, path: mention.path! })),
  ];
}

function emptyDraft(): ComposerDraft {
  return { attachments: [], mentions: [], selectedSkillPaths: [], text: "" };
}

function restoreDraft(value: string | null): ComposerDraft {
  if (!value) return emptyDraft();
  const parsed = JSON.parse(value) as Partial<ComposerDraft> | null;
  if (!parsed || typeof parsed !== "object") return emptyDraft();
  return {
    attachments: Array.isArray(parsed.attachments) ? parsed.attachments.filter((attachment) => attachment && typeof attachment.path === "string" && typeof attachment.name === "string") : [],
    mentions: Array.isArray(parsed.mentions) ? parsed.mentions.filter((mention) => mention && typeof mention.value === "string" && typeof mention.label === "string") : [],
    selectedSkillPaths: Array.isArray(parsed.selectedSkillPaths) ? parsed.selectedSkillPaths.filter((path): path is string => typeof path === "string") : [],
    text: typeof parsed.text === "string" ? parsed.text : "",
  };
}

function restoreQueue(value: string | null): QueuedComposerMessage[] {
  if (!value) return [];
  const parsed = JSON.parse(value) as unknown;
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((entry): entry is QueuedComposerMessage => Boolean(
    entry
    && typeof entry === "object"
    && "id" in entry
    && typeof entry.id === "string"
    && "text" in entry
    && typeof entry.text === "string",
  ));
}

function createSuggestions(runtime: AppServerRuntimeController) {
  const skillItems = (runtime.skills?.data ?? []).flatMap((entry) => entry.skills).slice(0, 24).map((skill) => `$${skill.interface?.displayName ?? skill.name}`);
  const mcpItems = (runtime.mcpServers?.data ?? []).slice(0, 16).map((server) => `@mcp:${server.name}`);
  return {
    "/": slashCommands,
    "@": ["@docs", "@workspace", "@file", "@thread", "@diff", ...mcpItems],
    "$": skillItems.length > 0 ? skillItems : ["$skill"],
  } as const;
}

export function Composer({ disabled, modelLabel, onRunLifecycle, onSend, runtime }: {
  disabled?: boolean;
  modelLabel: string;
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<string>;
  onSend: (text: string) => Promise<void>;
  runtime: AppServerRuntimeController;
}) {
  const [draft, setDraft] = useState<ComposerDraft>({ attachments: [], mentions: [], selectedSkillPaths: [], text: "" });
  const [isSending, setIsSending] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [panel, setPanel] = useState<ComposerPanel>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isListening, setIsListening] = useState(false);
  const [queuedMessages, setQueuedMessages] = useState<QueuedComposerMessage[]>([]);
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const composerRef = useRef<HTMLElement>(null);
  const recognitionRef = useRef<{ start(): void; stop(): void } | null>(null);
  const skipNextDraftSaveRef = useRef(true);
  const skipNextQueueSaveRef = useRef(true);
  const cursor = textareaRef.current?.selectionStart ?? draft.text.length;
  const suggestions = useMemo(() => createSuggestions(runtime), [runtime.mcpServers, runtime.skills]);
  const trigger = useMemo(() => findComposerTrigger(draft.text, cursor), [draft.text, cursor]);
  const visibleSuggestions = trigger ? suggestions[trigger.trigger].filter((item) => item.toLowerCase().includes(trigger.query.toLowerCase())) : [];
  const models = (runtime.modelList?.data ?? []).filter((model) => !model.hidden);
  const selectedModel = models.find((model) => model.model === modelLabel || model.id === modelLabel) ?? models.find((model) => model.isDefault) ?? null;
  const configuredEffort = String(runtime.config?.config.model_reasoning_effort ?? selectedModel?.defaultReasoningEffort ?? "medium");
  const approvalMode = String(runtime.config?.config.approval_policy ?? "on-request");
  const hasContent = Boolean(draft.text.trim() || draft.attachments.length > 0 || draft.mentions.length > 0);
  const action = deriveComposerAction({
    activeTurnId: runtime.selectedThread?.activeTurnId ?? null,
    hasContent,
    sending: isSending,
  });
  const draftKey = `hcode:composer:draft:${runtime.selectedThreadId ?? "new"}`;
  const queueKey = `hcode:composer:queue:${runtime.selectedThreadId ?? "new"}`;
  const inputHistory = useMemo<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("hcode:composer:history") ?? "[]") as string[]; } catch { return []; }
  }, [runtime.selectedThreadId, isSending]);
  const estimatedTokens = Math.ceil((composeDraftText(draft).length + draft.attachments.length * 120) / 3.4);
  const usage = runtime.selectedThread?.usage;
  const contextTokens = usage ? usage.promptTokens + usage.completionTokens + usage.reasoningTokens : 0;
  const contextPercent = usage?.contextWindow ? Math.min(100, Math.round((contextTokens / usage.contextWindow) * 100)) : null;

  useEffect(() => {
    const focusComposer = () => textareaRef.current?.focus();
    window.addEventListener("hcode:focus-composer", focusComposer);
    return () => window.removeEventListener("hcode:focus-composer", focusComposer);
  }, []);

  useEffect(() => {
    skipNextDraftSaveRef.current = true;
    try {
      setDraft(restoreDraft(localStorage.getItem(draftKey)));
    } catch {
      setDraft(emptyDraft());
    }
    setHistoryIndex(-1);
  }, [draftKey]);

  useEffect(() => {
    if (skipNextDraftSaveRef.current) {
      skipNextDraftSaveRef.current = false;
      return;
    }
    try {
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch (error) {
      setSubmitError(error instanceof Error ? `草稿暂存失败：${error.message}` : "草稿暂存失败，请先复制当前输入");
    }
  }, [draft, draftKey]);

  useEffect(() => {
    skipNextQueueSaveRef.current = true;
    try { setQueuedMessages(restoreQueue(localStorage.getItem(queueKey))); } catch { setQueuedMessages([]); }
  }, [queueKey]);

  useEffect(() => {
    if (skipNextQueueSaveRef.current) {
      skipNextQueueSaveRef.current = false;
      return;
    }
    try {
      localStorage.setItem(queueKey, JSON.stringify(queuedMessages));
    } catch (error) {
      setSubmitError(error instanceof Error ? `排队消息暂存失败：${error.message}` : "排队消息暂存失败");
    }
  }, [queueKey, queuedMessages]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    textarea.style.height = `${Math.min(Math.max(textarea.scrollHeight, 54), 260)}px`;
  }, [draft.text]);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!composerRef.current?.contains(event.target as Node)) setPanel(null);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, []);

  async function performPrimaryAction() {
    if (disabled || action.disabled) return;
    setSubmitError(null);
    if (action.kind === "stop") {
      setIsSending(true);
      try {
        await runtime.interruptSelectedTurn();
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : "停止任务失败");
      } finally {
        setIsSending(false);
      }
      return;
    }

    const submittedDraft = draft;
    const submittedAttachments = runtimeDraftAttachments(draft);
    const slashCommand = draft.attachments.length === 0 && draft.mentions.length === 0 ? draft.text.trim().split(/\s+/, 1)[0]?.toLowerCase() : null;
    if (slashCommand && slashCommands.includes(slashCommand as (typeof slashCommands)[number])) {
      setIsSending(true);
      try {
        if (slashCommand === "/analyze") await onRunLifecycle({ mode: "analyze" });
        else if (slashCommand === "/build") await onRunLifecycle({ mode: "build" });
        else if (slashCommand === "/diagnose") await onRunLifecycle({ mode: "diagnose" });
        else if (slashCommand === "/new") await runtime.startThread();
        else if (slashCommand === "/fork") await runtime.forkSelectedThread();
        else if (slashCommand === "/compact") await runtime.compactSelectedThread();
        else if (slashCommand === "/resume") await runtime.resumeSelectedThread();
        else if (slashCommand === "/stop") await runtime.interruptSelectedTurn();
        else if (slashCommand === "/review") await runtime.reviewCurrentThread({ delivery: "inline", target: { type: "uncommittedChanges" } });
        else window.dispatchEvent(new CustomEvent("hcode:navigate", { detail: slashCommand === "/migrate" ? "migration" : slashCommand === "/search" ? "search" : slashCommand === "/files" ? "files" : slashCommand === "/docs" ? "docs" : slashCommand === "/skills" || slashCommand === "/mcp" ? "extensions" : "projects" }));
        setDraft({ attachments: [], mentions: [], selectedSkillPaths: [], text: "" });
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : "快捷命令执行失败");
      } finally {
        setIsSending(false);
      }
      return;
    }
    const text = composeDraftText(draft);
    if (!text && submittedAttachments.length === 0) return;
    setIsSending(true);
    setDraft({ attachments: [], mentions: [], selectedSkillPaths: [], text: "" });
    if (draft.text.trim()) {
      try {
        localStorage.setItem("hcode:composer:history", JSON.stringify([draft.text.trim(), ...inputHistory.filter((entry) => entry !== draft.text.trim())].slice(0, 80)));
      } catch {
        // Sending must not fail only because optional input history cannot be persisted.
      }
    }
    try {
      if (action.kind === "steer") {
        await runtime.steerSelectedTurn(text, submittedAttachments);
      } else {
        await runtime.sendMessage(text, submittedAttachments);
      }
    } catch (error) {
      setDraft(submittedDraft);
      setSubmitError(error instanceof Error ? error.message : action.kind === "steer" ? "追加要求失败" : "发送失败");
    } finally {
      setIsSending(false);
    }
  }

  function enqueueCurrentDraft() {
    const text = composeDraftText(draft);
    const attachments = runtimeDraftAttachments(draft);
    if (!text && attachments.length === 0) return;
    setQueuedMessages((current) => [...current, { attachments, id: crypto.randomUUID(), text }]);
    setDraft({ attachments: [], mentions: [], selectedSkillPaths: [], text: "" });
  }

  async function dispatchQueuedMessage(id: string) {
    const message = queuedMessages.find((entry) => entry.id === id);
    if (!message) return;
    setIsSending(true);
    try {
      if (runtime.selectedThread?.activeTurnId) await runtime.steerSelectedTurn(message.text, message.attachments ?? []);
      else if (message.attachments?.length) await runtime.sendMessage(message.text, message.attachments);
      else await onSend(message.text);
      setQueuedMessages((current) => current.filter((entry) => entry.id !== id));
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "发送排队消息失败");
    } finally {
      setIsSending(false);
    }
  }

  function moveQueuedMessage(index: number, offset: number) {
    setQueuedMessages((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function addDroppedFiles(files: FileList) {
    const paths = Array.from(files)
      .map((file) => (file as File & { path?: string }).path)
      .filter((path): path is string => Boolean(path));
    if (paths.length === 0) return;
    setDraft((current) => {
      const knownPaths = new Set(current.attachments.map((attachment) => attachment.path));
      return {
        ...current,
        attachments: [
          ...current.attachments,
          ...paths.filter((path) => !knownPaths.has(path)).map(attachmentFromPath),
        ],
      };
    });
  }

  async function addPastedFiles(files: FileList) {
    const paths: string[] = [];
    for (const file of Array.from(files)) {
      const nativePath = (file as File & { path?: string }).path;
      if (nativePath) paths.push(nativePath);
      else if (window.hcodeDesktop?.saveClipboardFile) paths.push(await window.hcodeDesktop.saveClipboardFile(file.name || `clipboard.${file.type.split("/")[1] || "bin"}`, Array.from(new Uint8Array(await file.arrayBuffer()))));
    }
    if (!paths.length) return;
    setDraft((current) => ({ ...current, attachments: [...current.attachments, ...paths.filter((path) => !current.attachments.some((attachment) => attachment.path === path)).map(attachmentFromPath)] }));
  }

  function applySuggestion(item: string) {
    if (!trigger) return;
    if (trigger.trigger === "@" && item === "@file") {
      setDraft((current) => ({ ...current, text: replaceComposerTrigger(current.text, trigger, "") }));
      setPanel("add");
      return;
    }
    const nextValue = replaceComposerTrigger(draft.text, trigger, trigger.trigger === "/" ? item : "");
    const mentionKind: ComposerMention["kind"] = trigger.trigger === "/" ? "command" : trigger.trigger === "$" ? "skill" : item.startsWith("@mcp:") ? "mcp" : item === "@docs" ? "docs" : item === "@workspace" ? "workspace" : "file";
    const selectedSkill = mentionKind === "skill"
      ? (runtime.skills?.data ?? []).flatMap((entry) => entry.skills).find((skill) => `$${skill.name}` === item || `$${skill.interface?.displayName}` === item)
      : null;
    const mention: ComposerMention = { kind: mentionKind, label: item, path: selectedSkill?.path, range: { start: trigger.start, end: trigger.start }, value: item };
    setDraft((current) => ({
      ...current,
      mentions: mentionKind === "command" ? current.mentions : [...current.mentions.filter((entry) => entry.value !== item), mention],
      selectedSkillPaths: mentionKind === "skill" ? [...new Set([...current.selectedSkillPaths, item.slice(1)])] : current.selectedSkillPaths,
      text: nextValue,
    }));
    setHighlightedIndex(0);
    requestAnimationFrame(() => {
      const nextCursor = trigger.start + (trigger.trigger === "/" ? item.length : 0);
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextCursor, nextCursor);
    });
  }

  function appendMention(kind: ComposerMention["kind"], label: string, value = label, path?: string) {
    setDraft((current) => {
      return {
        ...current,
        mentions: [...current.mentions.filter((entry) => entry.value !== value), { kind, label, path, range: { start: current.text.length, end: current.text.length }, value }],
        selectedSkillPaths: kind === "skill" ? [...new Set([...current.selectedSkillPaths, value.replace(/^\$/, "")])] : current.selectedSkillPaths,
      };
    });
    setPanel(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function attachWorkspaceFile(path: string, label: string) {
    setDraft((current) => ({
      ...current,
      attachments: current.attachments.some((attachment) => attachment.path === path) ? current.attachments : [...current.attachments, attachmentFromPath(path)],
      mentions: [...current.mentions.filter((entry) => entry.value !== path), { kind: "file", label, range: { start: current.text.length, end: current.text.length }, value: path }],
    }));
    setPanel(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  async function selectFiles() {
    const selected = await window.hcodeDesktop?.selectComposerFiles?.() ?? [];
    setDraft((current) => {
      const paths = new Set(current.attachments.map((attachment) => attachment.path));
      return {
        ...current,
        attachments: [...current.attachments, ...selected.filter((path) => !paths.has(path)).map(attachmentFromPath)],
      };
    });
    setPanel(null);
  }

  async function writeSetting(keyPath: string, nextValue: string) {
    await runtime.writeConfigValue({ keyPath, value: nextValue, mergeStrategy: "replace" });
    setPanel(null);
    runtime.refresh();
  }

  return (
    <section
      className="composer"
      aria-label="HCode 输入区"
      data-dragging={isDragging || undefined}
      onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        addDroppedFiles(event.dataTransfer.files);
      }}
      ref={composerRef}
    >
      {queuedMessages.length ? <div className="composer-message-queue">
        <header><strong>排队消息</strong><span>{queuedMessages.length} 条</span></header>
        {queuedMessages.map((message, index) => <div className="composer-queue-row" key={message.id}>
          {editingQueueId === message.id ? <input autoFocus onChange={(event) => setQueuedMessages((current) => current.map((entry) => entry.id === message.id ? { ...entry, text: event.target.value } : entry))} onKeyDown={(event) => event.key === "Enter" && setEditingQueueId(null)} value={message.text} /> : <span>{message.text || "仅附件消息"}{message.attachments?.length ? <small> · {message.attachments.length} 个附件</small> : null}</span>}
          <button aria-label="编辑排队消息" onClick={() => setEditingQueueId(editingQueueId === message.id ? null : message.id)} type="button"><Pencil size={13} /></button>
          <button aria-label="上移排队消息" disabled={index === 0} onClick={() => moveQueuedMessage(index, -1)} type="button"><ArrowUp size={13} /></button>
          <button aria-label="下移排队消息" disabled={index === queuedMessages.length - 1} onClick={() => moveQueuedMessage(index, 1)} type="button"><ArrowDown size={13} /></button>
          <button aria-label="发送排队消息" disabled={isSending} onClick={() => void dispatchQueuedMessage(message.id)} type="button"><Send size={13} /></button>
          <button aria-label="删除排队消息" onClick={() => setQueuedMessages((current) => current.filter((entry) => entry.id !== message.id))} type="button"><Trash2 size={13} /></button>
        </div>)}
      </div> : null}
      {draft.attachments.length > 0 ? (
        <div className="composer-attachments">
          {draft.attachments.map((attachment) => <ComposerAttachment key={attachment.path} attachment={attachment} onRemove={() => setDraft((current) => ({ ...current, attachments: current.attachments.filter((item) => item.path !== attachment.path) }))} runtime={runtime} />)}
        </div>
      ) : null}
      <textarea
        ref={textareaRef}
        value={draft.text}
        onChange={(event) => setDraft((current) => ({ ...current, text: event.target.value }))}
        onKeyDown={(event) => {
          if (trigger && visibleSuggestions.length > 0 && event.key === "ArrowDown") { event.preventDefault(); setHighlightedIndex((index) => (index + 1) % visibleSuggestions.length); return; }
          if (trigger && visibleSuggestions.length > 0 && event.key === "ArrowUp") { event.preventDefault(); setHighlightedIndex((index) => (index - 1 + visibleSuggestions.length) % visibleSuggestions.length); return; }
          if (trigger && visibleSuggestions.length > 0 && (event.key === "Enter" || event.key === "Tab")) { event.preventDefault(); applySuggestion(visibleSuggestions[highlightedIndex] ?? visibleSuggestions[0]); return; }
          if (!draft.text && event.key === "ArrowUp" && inputHistory.length) { event.preventDefault(); const next = Math.min(historyIndex + 1, inputHistory.length - 1); setHistoryIndex(next); setDraft((current) => ({ ...current, text: inputHistory[next] ?? "" })); return; }
          if (historyIndex >= 0 && event.key === "ArrowDown") { event.preventDefault(); const next = historyIndex - 1; setHistoryIndex(next); setDraft((current) => ({ ...current, text: next >= 0 ? inputHistory[next] ?? "" : "" })); return; }
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && action.kind !== "stop") { event.preventDefault(); void performPrimaryAction(); }
        }}
        onPaste={(event) => {
          const files = event.clipboardData.files;
          if (files.length) { event.preventDefault(); void addPastedFiles(files); }
        }}
        disabled={disabled || isSending}
        placeholder="要求后续变更"
        rows={1}
      />
      {draft.mentions.length ? <div className="composer-mention-chips">{draft.mentions.map((mention, index) => <button key={`${mention.value}-${index}`} onClick={() => setDraft((current) => ({ ...current, mentions: current.mentions.filter((_, itemIndex) => itemIndex !== index), selectedSkillPaths: mention.kind === "skill" ? current.selectedSkillPaths.filter((path) => !mention.value.endsWith(path)) : current.selectedSkillPaths }))} title="移除引用" type="button"><span>{mention.label}</span><X size={12} /></button>)}</div> : null}
      {submitError ? (
        <div className="composer-submit-error" role="alert">
          <span>{submitError}</span>
          <button onClick={() => void performPrimaryAction()} type="button">重新发送</button>
          <button aria-label="关闭发送错误" onClick={() => setSubmitError(null)} type="button"><X size={13} /></button>
        </div>
      ) : null}
      {trigger ? (
        <div className="composer-trigger-popover">
          {visibleSuggestions.length > 0 ? visibleSuggestions.map((item, index) => (
            <button key={item} type="button" className={index === highlightedIndex ? "active" : undefined} onClick={() => applySuggestion(item)}>{item}</button>
          )) : <span>没有匹配项</span>}
        </div>
      ) : null}
      {panel ? (
        <div className={`composer-panel composer-panel-${panel}`}>
          {panel === "add" ? <ResourcePicker initialKind="file" onAttachFile={attachWorkspaceFile} onFiles={() => void selectFiles()} onMention={appendMention} runtime={runtime} /> : null}
          {panel === "skills" ? <ResourcePicker initialKind="skill" onAttachFile={attachWorkspaceFile} onFiles={() => void selectFiles()} onMention={appendMention} runtime={runtime} /> : null}
          {panel === "harmony" ? <HarmonyPanel onRun={async (request) => { await onRunLifecycle(request); setPanel(null); }} /> : null}
          {panel === "access" ? <AccessPanel current={approvalMode} onSelect={(mode) => void writeSetting("approval_policy", mode)} /> : null}
          {panel === "model" ? <ModelPanel effort={configuredEffort} modelLabel={modelLabel} models={models} onEffort={(effort) => void writeSetting("model_reasoning_effort", effort)} onModel={(model) => void writeSetting("model", model)} /> : null}
        </div>
      ) : null}
      <footer className="composer-actions">
        <div className="composer-action-group">
          <button className="composer-round-button" type="button" aria-label="添加文件或能力" aria-expanded={panel === "add"} onClick={() => setPanel(panel === "add" ? null : "add")}><Plus size={20} /></button>
          <button className="composer-access-button" type="button" aria-expanded={panel === "access"} onClick={() => setPanel(panel === "access" ? null : "access")}><ShieldCheck size={16} />{accessModes.find((item) => item.id === approvalMode)?.label ?? "请求批准"}</button>
          <button className="composer-skill-button" type="button" aria-expanded={panel === "skills"} onClick={() => setPanel(panel === "skills" ? null : "skills")}><Sparkles size={16} />Skills</button>
          <button className="composer-skill-button" type="button" aria-expanded={panel === "harmony"} onClick={() => setPanel(panel === "harmony" ? null : "harmony")}><Smartphone size={16} />Harmony</button>
        </div>
        <div className="composer-action-group composer-action-right">
          <span className="composer-token-estimate" title={`发送前粗略估算；当前 Runtime 上下文 ${contextTokens.toLocaleString()} / ${usage?.contextWindow?.toLocaleString() ?? "未知"} tokens`}>≈ {estimatedTokens} tokens{contextPercent !== null ? ` · 上下文 ${contextPercent}%` : ""}</span>
          <button className="composer-voice-button" type="button" aria-label={isListening ? "停止语音输入" : "开始语音输入"} onClick={() => {
            if (isListening) { recognitionRef.current?.stop(); setIsListening(false); return; }
            const Recognition = (window as unknown as { SpeechRecognition?: new () => { continuous: boolean; interimResults: boolean; lang: string; onresult: (event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void; onend: () => void; start(): void; stop(): void }; webkitSpeechRecognition?: new () => { continuous: boolean; interimResults: boolean; lang: string; onresult: (event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void; onend: () => void; start(): void; stop(): void } }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => { continuous: boolean; interimResults: boolean; lang: string; onresult: (event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void; onend: () => void; start(): void; stop(): void } }).webkitSpeechRecognition;
            if (!Recognition) { setSubmitError("当前系统不支持语音识别"); return; }
            const recognition = new Recognition(); recognition.continuous = true; recognition.interimResults = false; recognition.lang = "zh-CN"; recognition.onresult = (event) => { const transcript = Array.from(event.results).filter((result) => result.isFinal).map((result) => result[0].transcript).join(""); if (transcript) setDraft((current) => ({ ...current, text: `${current.text}${current.text ? " " : ""}${transcript}` })); }; recognition.onend = () => setIsListening(false); recognitionRef.current = recognition; recognition.start(); setIsListening(true);
          }}>{isListening ? <MicOff size={16} /> : <Mic size={16} />}</button>
          <button className="composer-model-button" type="button" aria-expanded={panel === "model"} onClick={() => setPanel(panel === "model" ? null : "model")}><span>{modelLabel}</span><span className="composer-effort">{effortLabels[configuredEffort] ?? configuredEffort}</span><ChevronDown size={15} /></button>
          <span className="composer-action-state">{runtime.selectedThread?.activeTurnId ? "任务运行中" : "新任务"}</span>
          {runtime.selectedThread?.activeTurnId && hasContent ? <button className="composer-queue-button" onClick={enqueueCurrentDraft} title="保存到本地队列，稍后通过真实 turn/steer 发送" type="button"><ListPlus size={16} />排队</button> : null}
          <button className={`composer-send-button composer-primary-${action.kind}`} type="button" aria-label={action.label} title={action.label} disabled={disabled || action.disabled} onClick={() => void performPrimaryAction()}>{action.kind === "stop" ? <Square size={16} fill="currentColor" /> : <Send size={18} />}</button>
        </div>
      </footer>
    </section>
  );
}

type ResourceKind = "file" | "mcp" | "skill";

function ResourcePicker({ initialKind, onAttachFile, onFiles, onMention, runtime }: {
  initialKind: ResourceKind;
  onAttachFile: (path: string, label: string) => void;
  onFiles: () => void;
  onMention: (kind: ComposerMention["kind"], label: string, value?: string, path?: string) => void;
  runtime: AppServerRuntimeController;
}) {
  const [kind, setKind] = useState<ResourceKind>(initialKind);
  const [query, setQuery] = useState("");
  const [fileResults, setFileResults] = useState<Array<{ fileName: string; path: string; root: string }>>([]);
  const [searching, setSearching] = useState(false);
  const searchFiles = runtime.searchFiles;
  const workspace = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const skills = (runtime.skills?.data ?? []).flatMap((entry) => entry.skills).filter((skill) => `${skill.interface?.displayName ?? ""} ${skill.name} ${skill.description ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  const servers = (runtime.mcpServers?.data ?? []).filter((server) => server.name.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    if (kind !== "file" || !workspace) {
      setFileResults([]);
      return;
    }
    const cancellationToken = crypto.randomUUID();
    const timer = window.setTimeout(() => {
      setSearching(true);
      void searchFiles({ cancellationToken, query, roots: [workspace] })
        .then((response) => setFileResults(response.files.slice(0, 80).map((file) => ({ fileName: file.file_name, path: file.path, root: file.root }))))
        .catch(() => setFileResults([]))
        .finally(() => setSearching(false));
    }, 120);
    return () => window.clearTimeout(timer);
  }, [kind, query, searchFiles, workspace]);

  function absolutePath(root: string, path: string) {
    if (/^(?:[A-Za-z]:[\\/]|[/\\]{2}|\/)/.test(path)) return path;
    const separator = root.includes("\\") ? "\\" : "/";
    return `${root.replace(/[\\/]$/, "")}${separator}${path.replace(/^[\\/]/, "")}`;
  }

  return <div className="composer-resource-picker">
    <header>
      <div className="composer-resource-tabs" role="tablist">
        <button aria-selected={kind === "file"} onClick={() => setKind("file")} role="tab" type="button"><FileCode2 size={14} />Files</button>
        <button aria-selected={kind === "skill"} onClick={() => setKind("skill")} role="tab" type="button"><Sparkles size={14} />Skills</button>
        <button aria-selected={kind === "mcp"} onClick={() => setKind("mcp")} role="tab" type="button"><Server size={14} />MCP</button>
      </div>
      <label className="composer-resource-search"><Search size={14} /><input autoFocus onChange={(event) => setQuery(event.target.value)} placeholder={kind === "file" ? "搜索工作区文件" : kind === "skill" ? "搜索 Skills" : "搜索 MCP 服务器"} value={query} /></label>
    </header>
    <div className="composer-resource-results">
      {kind === "file" ? <>
        <button className="composer-resource-native" onClick={onFiles} type="button"><Paperclip size={16} /><span><strong>从电脑选择文件…</strong><small>可选择工作区外的图片或附件</small></span></button>
        {!workspace ? <p>请先打开项目以搜索工作区文件。</p> : searching ? <p>正在搜索…</p> : fileResults.length ? fileResults.map((file) => {
          const path = absolutePath(file.root, file.path);
          return <button key={`${file.root}:${file.path}`} onClick={() => onAttachFile(path, file.fileName)} type="button"><FolderSearch2 size={16} /><span><strong>{file.fileName}</strong><small>{file.path}</small></span></button>;
        }) : <p>{query ? "没有匹配文件" : "工作区没有可引用文件"}</p>}
      </> : null}
      {kind === "skill" ? skills.length ? skills.map((skill) => <button key={`${skill.path}-${skill.name}`} onClick={() => onMention("skill", skill.interface?.displayName ?? skill.name, `$${skill.name}`, skill.path)} type="button"><Sparkles size={16} /><span><strong>{skill.interface?.displayName ?? skill.name}</strong><small>{skill.description || skill.path}</small></span></button>) : <p>没有匹配的 Skill</p> : null}
      {kind === "mcp" ? servers.length ? servers.map((server) => <button key={server.name} onClick={() => onMention("mcp", server.name, `@mcp:${server.name}`)} type="button"><Bot size={16} /><span><strong>{server.name}</strong><small>引用此 MCP 服务器及其真实工具</small></span></button>) : <p>没有匹配或已连接的 MCP 服务器</p> : null}
    </div>
    <footer><button onClick={() => onMention("docs", "HCode Docs", "@docs")} type="button"><FileCode2 size={14} />引用 HCode Docs</button><span>{workspace || "未选择工作区"}</span></footer>
  </div>;
}

function HarmonyPanel({ onRun }: { onRun: (request: HcodeLifecycleRequest) => Promise<void> }) {
  const [abilityName, setAbilityName] = useState("EntryAbility");
  const [buildTask, setBuildTask] = useState("assembleHap");
  const [bundleName, setBundleName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [packagePath, setPackagePath] = useState("");
  const [running, setRunning] = useState(false);

  async function run(request: HcodeLifecycleRequest) {
    setError(null);
    setRunning(true);
    try {
      await onRun(request);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法启动 HarmonyOS 生命周期操作");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="composer-harmony-panel">
      <header><div><strong>HarmonyOS 生命周期</strong><small>所有命令通过 HCode argv builder 与 Codex command/exec 执行</small></div></header>
      <div className="harmony-quick-actions">
        <button disabled={running} type="button" onClick={() => void run({ mode: "analyze" })}><Sparkles size={17} /><span><strong>分析工程</strong><small>结构、模块、页面和风险</small></span></button>
        <button disabled={running} type="button" onClick={() => void run({ mode: "build" })}><Hammer size={17} /><span><strong>安装依赖并构建</strong><small>ohpm install → hvigor assembleHap</small></span></button>
        <button disabled={running} type="button" onClick={() => void run({ mode: "diagnose" })}><Bug size={17} /><span><strong>构建并诊断</strong><small>解析 ArkTS、ArkUI 与 Hvigor 错误</small></span></button>
        <button disabled={running} type="button" onClick={() => void run({ mode: "device" })}><Smartphone size={17} /><span><strong>设备与日志</strong><small>hdc targets → hilog</small></span></button>
      </div>
      <details className="harmony-deploy-form">
        <summary>运行自定义 Hvigor 任务</summary>
        <label>Hvigor task<input value={buildTask} onChange={(event) => setBuildTask(event.target.value)} placeholder="assembleHap / clean / test" /></label>
        <div className="harmony-quick-actions">
          <button disabled={running || !buildTask.trim()} type="button" onClick={() => void run({ buildTask: buildTask.trim(), mode: "build" })}>执行任务</button>
          <button disabled={running || !buildTask.trim()} type="button" onClick={() => void run({ buildTask: buildTask.trim(), mode: "diagnose" })}>执行并诊断</button>
        </div>
      </details>
      <details className="harmony-deploy-form">
        <summary>安装并启动真实设备应用</summary>
        <label>HAP 路径<input value={packagePath} onChange={(event) => setPackagePath(event.target.value)} placeholder="entry/build/default/outputs/default/entry-default-signed.hap" /></label>
        <label>Bundle name<input value={bundleName} onChange={(event) => setBundleName(event.target.value)} placeholder="com.example.myapplication" /></label>
        <label>Ability name<input value={abilityName} onChange={(event) => setAbilityName(event.target.value)} /></label>
        <button disabled={running || !packagePath.trim() || !bundleName.trim() || !abilityName.trim()} type="button" onClick={() => void run({ abilityName: abilityName.trim(), bundleName: bundleName.trim(), mode: "deploy", packagePath: packagePath.trim() })}>安装、启动并读取 hilog</button>
      </details>
      {error ? <p className="composer-panel-error">{error}</p> : null}
    </div>
  );
}

function AccessPanel({ current, onSelect }: { current: string; onSelect: (mode: string) => void }) {
  return <div className="composer-menu-list">{accessModes.map((mode) => <button key={mode.id} type="button" className={current === mode.id ? "selected" : undefined} onClick={() => onSelect(mode.id)}><ShieldCheck size={17} /><span><strong>{mode.label}</strong><small>{mode.detail}</small></span>{current === mode.id ? <span className="menu-check">✓</span> : null}</button>)}</div>;
}

function ModelPanel({ effort, modelLabel, models, onEffort, onModel }: { effort: string; modelLabel: string; models: NonNullable<AppServerRuntimeController["modelList"]>["data"]; onEffort: (value: string) => void; onModel: (value: string) => void }) {
  const selected = models.find((model) => model.model === modelLabel || model.id === modelLabel) ?? models[0];
  const efforts = selected?.supportedReasoningEfforts?.map((item) => item.reasoningEffort) ?? ["low", "medium", "high", "xhigh"];
  return <div className="model-panel-grid"><div><h4>模型</h4>{models.map((model) => <button key={model.id} type="button" className={model.model === modelLabel || model.id === modelLabel ? "selected" : undefined} onClick={() => onModel(model.model)}><span><strong>{model.displayName}</strong><small>{model.description}</small></span></button>)}</div><div><h4><Brain size={15} />推理强度</h4>{efforts.map((item) => <button key={item} type="button" className={effort === item ? "selected" : undefined} onClick={() => onEffort(item)}><span>{effortLabels[item] ?? item}</span>{effort === item ? <span>✓</span> : null}</button>)}</div></div>;
}
