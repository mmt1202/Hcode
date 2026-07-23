import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  CirclePause,
  CirclePlay,
  FileCode2,
  Hash,
  ListPlus,
  Mic,
  MicOff,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { AppServerRuntimeController, RuntimeMessageAttachment } from "../../app-server/runtimeTypes";
import type { Thread } from "../../generated/app-server/v2/Thread";
import { ComposerAttachment } from "./ComposerAttachment";
import { deriveComposerAction } from "./composerAction";
import {
  BUILT_IN_COMMANDS,
  EXECUTION_MODES,
  executionModeDefinition,
  goalContinuationPrompt,
  onExecutionModeChanged,
  onTaskModeChanged,
  readExecutionMode,
  readTaskMode,
  resolveExecutionMode,
  TASK_MODES,
  taskModeLabel,
  type ComposerCommandId,
  type ExecutionModeId,
  type TaskModeId,
  wrapGoalModePrompt,
  wrapPlanModePrompt,
  writeExecutionMode,
  writeTaskMode,
} from "./composerOrchestration";
import { isExecutionModeDowngrade } from "./executionModeRuntime";
import {
  ComposerResourceHub,
  type MentionInput,
  type ResourceHubView,
} from "./ComposerResourceHub";
import { attachmentFromPath, type ComposerDraft, type ComposerMention } from "./composerTypes";
import { findComposerTrigger, replaceComposerTrigger } from "./triggers";
import type { HcodeLifecycleRequest } from "../hcode/lifecycleTypes";

type ComposerPanel = "execution" | "hub" | "taskMode" | null;
type QueuedComposerMessage = { attachments?: RuntimeMessageAttachment[]; id: string; text: string };
type InlineSuggestion =
  | { id: string; kind: "command"; label: string; description: string; commandId: ComposerCommandId }
  | { id: string; kind: "skill"; label: string; description: string; path: string; value: string }
  | { id: string; kind: "file"; label: string; description: string; path: string }
  | { id: string; kind: "thread"; label: string; description: string; thread: Thread };

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void;
  onend: () => void;
  start(): void;
  stop(): void;
};

function emptyDraft(): ComposerDraft {
  return { attachments: [], mentions: [], selectedSkillPaths: [], text: "" };
}

function restoreDraft(value: string | null): ComposerDraft {
  if (!value) return emptyDraft();
  const parsed = JSON.parse(value) as Partial<ComposerDraft> | null;
  if (!parsed || typeof parsed !== "object") return emptyDraft();
  return {
    attachments: Array.isArray(parsed.attachments)
      ? parsed.attachments.filter((attachment) => attachment && typeof attachment.path === "string" && typeof attachment.name === "string")
      : [],
    mentions: Array.isArray(parsed.mentions)
      ? parsed.mentions.filter((mention) => mention && typeof mention.value === "string" && typeof mention.label === "string")
      : [],
    selectedSkillPaths: Array.isArray(parsed.selectedSkillPaths)
      ? parsed.selectedSkillPaths.filter((path): path is string => typeof path === "string")
      : [],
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

function composeDraftText(draft: ComposerDraft) {
  const attachmentPaths = new Set(draft.attachments.map((attachment) => attachment.path));
  const references = draft.mentions.flatMap((mention) => {
    if (mention.kind === "command" || mention.kind === "skill") return [];
    if (mention.kind === "file" && attachmentPaths.has(mention.value)) return [];
    if (mention.kind === "thread") {
      return [[
        `引用对话：${mention.label}${mention.sourceId ? ` (${mention.sourceId})` : ""}`,
        mention.summary ? `对话摘要：${mention.summary}` : null,
      ].filter(Boolean).join("\n")];
    }
    if (mention.kind === "mcp" && mention.summary) return [`${mention.value}\n能力说明：${mention.summary}`];
    return [mention.kind === "file" ? `@${mention.value.includes(" ") ? `"${mention.value}"` : mention.value}` : mention.value];
  });
  return [[...new Set(references)].join("\n"), draft.text.trim()].filter(Boolean).join("\n\n");
}

function runtimeDraftAttachments(draft: ComposerDraft): RuntimeMessageAttachment[] {
  return [
    ...draft.attachments.map((attachment) => ({ kind: attachment.kind, name: attachment.name, path: attachment.path })),
    ...draft.mentions
      .filter((mention) => mention.kind === "skill" && mention.path)
      .map((mention) => ({ kind: "skill" as const, name: mention.label, path: mention.path! })),
  ];
}

function absolutePath(root: string, path: string) {
  if (/^(?:[A-Za-z]:[\\/]|[/\\]{2}|\/)/.test(path)) return path;
  const separator = root.includes("\\") ? "\\" : "/";
  return `${root.replace(/[\\/]$/, "")}${separator}${path.replace(/^[\\/]/, "")}`;
}

export function ComposerOrchestrator({ disabled, modelLabel, onRunLifecycle, onSend, runtime }: {
  disabled?: boolean;
  modelLabel: string;
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<string>;
  onSend: (text: string) => Promise<void>;
  runtime: AppServerRuntimeController;
}) {
  const threadId = runtime.selectedThreadId;
  const configuredExecutionMode = resolveExecutionMode(
    runtime.config?.config.approval_policy,
    runtime.config?.config.sandbox_mode,
  );
  const [draft, setDraft] = useState<ComposerDraft>(emptyDraft);
  const [taskMode, setTaskMode] = useState<TaskModeId>(() => readTaskMode(threadId));
  const [executionMode, setExecutionModeState] = useState<ExecutionModeId>(() => readExecutionMode(threadId, configuredExecutionMode));
  const [panel, setPanel] = useState<ComposerPanel>(null);
  const [hubView, setHubView] = useState<ResourceHubView>("home");
  const [isSending, setIsSending] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [queuedMessages, setQueuedMessages] = useState<QueuedComposerMessage[]>([]);
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);
  const [fileSuggestions, setFileSuggestions] = useState<InlineSuggestion[]>([]);
  const [threadSuggestions, setThreadSuggestions] = useState<InlineSuggestion[]>([]);
  const [savingMode, setSavingMode] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const composerRef = useRef<HTMLElement>(null);
  const modelButtonRef = useRef<HTMLButtonElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const skipNextDraftSaveRef = useRef(true);
  const skipNextQueueSaveRef = useRef(true);
  const cursor = textareaRef.current?.selectionStart ?? draft.text.length;
  const trigger = useMemo(() => findComposerTrigger(draft.text, cursor), [cursor, draft.text]);
  const executionDefinition = executionModeDefinition(executionMode);
  const hasContent = Boolean(draft.text.trim() || draft.attachments.length || draft.mentions.length);
  const basicAction = deriveComposerAction({ activeTurnId: runtime.selectedThread?.activeTurnId ?? null, hasContent, sending: isSending });
  const goal = runtime.selectedThreadGoal;
  const draftKey = `hcode:composer:draft:${threadId ?? "new"}`;
  const queueKey = `hcode:composer:queue:${threadId ?? "new"}`;
  const inputHistory = useMemo<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("hcode:composer:history") ?? "[]") as string[]; } catch { return []; }
  }, [isSending, threadId]);
  const composedText = composeDraftText(draft);
  const estimatedTokens = Math.ceil((composedText.length + draft.attachments.length * 120 + draft.mentions.length * 70) / 3.4);
  const usage = runtime.selectedThread?.usage;
  const contextTokens = usage ? usage.promptTokens + usage.completionTokens + usage.reasoningTokens : 0;
  const contextPercent = usage?.contextWindow
    ? Math.min(100, Math.round((contextTokens / usage.contextWindow) * 100))
    : null;

  const commandSuggestions = useMemo<InlineSuggestion[]>(() => {
    if (!trigger || (trigger.trigger !== "/" && trigger.trigger !== "$")) return [];
    const query = trigger.query.toLocaleLowerCase();
    const commands = BUILT_IN_COMMANDS
      .filter((command) => `${command.slash} ${command.label} ${command.description}`.toLocaleLowerCase().includes(query))
      .map((command) => ({
        commandId: command.id,
        description: command.description,
        id: `command:${command.id}`,
        kind: "command" as const,
        label: `${command.slash}  ${command.label}`,
      }));
    const skills = (runtime.skills?.data ?? [])
      .flatMap((entry) => entry.skills)
      .filter((skill) => `${skill.name} ${skill.interface?.displayName ?? ""} ${skill.description ?? ""}`.toLocaleLowerCase().includes(query))
      .map((skill) => ({
        description: skill.description || skill.path,
        id: `skill:${skill.path}:${skill.name}`,
        kind: "skill" as const,
        label: skill.interface?.displayName ?? skill.name,
        path: skill.path,
        value: `$${skill.name}`,
      }));
    return [...commands, ...skills].slice(0, 18);
  }, [runtime.skills?.data, trigger]);

  const inlineSuggestions = trigger?.trigger === "@"
    ? fileSuggestions
    : trigger?.trigger === "#"
      ? threadSuggestions
      : commandSuggestions;

  useEffect(() => onTaskModeChanged(threadId, setTaskMode), [threadId]);
  useEffect(() => onExecutionModeChanged(threadId, setExecutionModeState), [threadId]);
  useEffect(() => {
    setTaskMode(readTaskMode(threadId));
    const inheritedMode = readExecutionMode(threadId, readExecutionMode(null, configuredExecutionMode));
    setExecutionModeState(inheritedMode);
    if (threadId) writeExecutionMode(threadId, inheritedMode, { current: inheritedMode, source: "restore" });
  }, [threadId]);
  useEffect(() => {
    const focusComposer = () => textareaRef.current?.focus();
    window.addEventListener("hcode:focus-composer", focusComposer);
    return () => window.removeEventListener("hcode:focus-composer", focusComposer);
  }, []);
  useEffect(() => {
    skipNextDraftSaveRef.current = true;
    try { setDraft(restoreDraft(localStorage.getItem(draftKey))); } catch { setDraft(emptyDraft()); }
    setHistoryIndex(-1);
  }, [draftKey]);
  useEffect(() => {
    if (skipNextDraftSaveRef.current) { skipNextDraftSaveRef.current = false; return; }
    try { localStorage.setItem(draftKey, JSON.stringify(draft)); }
    catch (error) { setSubmitError(error instanceof Error ? `草稿暂存失败：${error.message}` : "草稿暂存失败"); }
  }, [draft, draftKey]);
  useEffect(() => {
    skipNextQueueSaveRef.current = true;
    try { setQueuedMessages(restoreQueue(localStorage.getItem(queueKey))); } catch { setQueuedMessages([]); }
  }, [queueKey]);
  useEffect(() => {
    if (skipNextQueueSaveRef.current) { skipNextQueueSaveRef.current = false; return; }
    try { localStorage.setItem(queueKey, JSON.stringify(queuedMessages)); }
    catch (error) { setSubmitError(error instanceof Error ? `排队消息暂存失败：${error.message}` : "排队消息暂存失败"); }
  }, [queueKey, queuedMessages]);
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    textarea.style.height = `${Math.min(Math.max(textarea.scrollHeight, 46), 240)}px`;
  }, [draft.text]);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!composerRef.current?.contains(event.target as Node)) setPanel(null);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, []);

  useEffect(() => {
    if (trigger?.trigger !== "@") { setFileSuggestions([]); return; }
    const workspace = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot;
    if (!workspace) return;
    const cancellationToken = crypto.randomUUID();
    const timer = window.setTimeout(() => {
      void runtime.searchFiles({ cancellationToken, query: trigger.query, roots: [workspace] })
        .then((response) => setFileSuggestions(response.files.slice(0, 16).map((file) => ({
          description: file.path,
          id: `file:${file.root}:${file.path}`,
          kind: "file" as const,
          label: file.file_name,
          path: absolutePath(file.root, file.path),
        }))))
        .catch(() => setFileSuggestions([]));
    }, 80);
    return () => window.clearTimeout(timer);
  }, [runtime.connection.workspaceRoot, runtime.searchFiles, runtime.selectedThread?.cwd, trigger?.query, trigger?.trigger]);

  useEffect(() => {
    if (trigger?.trigger !== "#") { setThreadSuggestions([]); return; }
    const timer = window.setTimeout(() => {
      void runtime.listThreads({ limit: 30, searchTerm: trigger.query || null })
        .then((response) => setThreadSuggestions(response.data
          .filter((thread) => thread.id !== threadId)
          .slice(0, 16)
          .map((thread) => ({
            description: `${thread.cwd} · ${thread.preview}`,
            id: `thread:${thread.id}`,
            kind: "thread" as const,
            label: thread.name || thread.preview || "未命名对话",
            thread,
          }))))
        .catch(() => setThreadSuggestions([]));
    }, 80);
    return () => window.clearTimeout(timer);
  }, [runtime.listThreads, threadId, trigger?.query, trigger?.trigger]);

  useEffect(() => setHighlightedIndex(0), [trigger?.query, trigger?.trigger]);

  function replaceActiveTrigger(replacement = "") {
    if (!trigger) return;
    setDraft((current) => ({ ...current, text: replaceComposerTrigger(current.text, trigger, replacement) }));
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function addMention(mention: MentionInput, removeTrigger = false) {
    setDraft((current) => {
      const nextText = removeTrigger && trigger ? replaceComposerTrigger(current.text, trigger, "") : current.text;
      const complete: ComposerMention = {
        ...mention,
        range: {
          start: trigger?.start ?? current.text.length,
          end: trigger?.start ?? current.text.length,
        },
      };
      return {
        ...current,
        mentions: [...current.mentions.filter((entry) => entry.value !== mention.value), complete],
        selectedSkillPaths: mention.kind === "skill"
          ? [...new Set([...current.selectedSkillPaths, mention.sourceId ?? mention.value.replace(/^\$/, "")])]
          : current.selectedSkillPaths,
        text: nextText,
      };
    });
    setPanel(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function attachFiles(paths: string[], removeTrigger = false) {
    setDraft((current) => {
      const known = new Set(current.attachments.map((attachment) => attachment.path));
      const nextAttachments = [
        ...current.attachments,
        ...paths.filter((path) => !known.has(path)).map(attachmentFromPath),
      ];
      const nextMentions = [...current.mentions];
      for (const path of paths) {
        if (!nextMentions.some((mention) => mention.kind === "file" && mention.value === path)) {
          nextMentions.push({
            kind: "file",
            label: path.split(/[\\/]/).at(-1) ?? path,
            range: { start: 0, end: 0 },
            value: path,
          });
        }
      }
      return {
        ...current,
        attachments: nextAttachments,
        mentions: nextMentions,
        text: removeTrigger && trigger ? replaceComposerTrigger(current.text, trigger, "") : current.text,
      };
    });
    setPanel(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  async function addThreadMention(thread: Thread, removeTrigger = false) {
    let summary = thread.preview;
    try {
      summary = (await runtime.readConversationSummary({ conversationId: thread.id })).summary.preview || summary;
    } catch {
      // Thread preview remains usable when the summary endpoint is unavailable.
    }
    addMention({
      kind: "thread",
      label: thread.name || thread.preview || "未命名对话",
      sourceId: thread.id,
      summary,
      value: `#thread:${thread.id}`,
    }, removeTrigger);
  }

  async function selectNativeFiles() {
    const selected = await window.hcodeDesktop?.selectComposerFiles?.() ?? [];
    if (selected.length) attachFiles(selected);
  }

  function addDroppedFiles(files: FileList) {
    const paths = Array.from(files)
      .map((file) => (file as File & { path?: string }).path)
      .filter((path): path is string => Boolean(path));
    if (paths.length) attachFiles(paths);
  }

  async function addPastedFiles(files: FileList) {
    const paths: string[] = [];
    for (const file of Array.from(files)) {
      const nativePath = (file as File & { path?: string }).path;
      if (nativePath) paths.push(nativePath);
      else if (window.hcodeDesktop?.saveClipboardFile) {
        paths.push(await window.hcodeDesktop.saveClipboardFile(
          file.name || `clipboard.${file.type.split("/")[1] || "bin"}`,
          Array.from(new Uint8Array(await file.arrayBuffer())),
        ));
      }
    }
    if (paths.length) attachFiles(paths);
  }

  async function runWithExecutionMode<T>(action: () => Promise<T>): Promise<T> {
    const selected = executionModeDefinition(executionMode);
    const configuredApproval = String(runtime.config?.config.approval_policy ?? "on-request");
    const configuredSandbox = String(runtime.config?.config.sandbox_mode ?? "workspace-write");
    if (selected.approvalPolicy === configuredApproval && selected.sandboxMode === configuredSandbox) {
      return action();
    }

    await runtime.writeConfigValue({
      keyPath: "approval_policy",
      value: selected.approvalPolicy,
      mergeStrategy: "replace",
    });
    await runtime.writeConfigValue({
      keyPath: "sandbox_mode",
      value: selected.sandboxMode,
      mergeStrategy: "replace",
    });
    try {
      return await action();
    } finally {
      try {
        await runtime.writeConfigValue({
          keyPath: "approval_policy",
          value: configuredApproval,
          mergeStrategy: "replace",
        });
        await runtime.writeConfigValue({
          keyPath: "sandbox_mode",
          value: configuredSandbox,
          mergeStrategy: "replace",
        });
      } finally {
        runtime.refresh();
      }
    }
  }

  async function setExecutionMode(mode: ExecutionModeId) {
    if (mode === executionMode) { setPanel(null); return; }
    if (mode === "full" && !window.confirm(
      "完全访问会自动审批，并允许 Agent 修改工作区外文件和执行系统命令。仅为当前任务启用，是否继续？",
    )) return;

    const activeTurn = Boolean(runtime.selectedThread?.activeTurnId);
    if (activeTurn) {
      const direction = isExecutionModeDowngrade(executionMode, mode) ? "降低" : "提高";
      if (!window.confirm(`当前任务正在执行。${direction}执行权限需要先暂停当前 Turn，新模式会从下一轮继续生效。是否继续？`)) return;
    }

    setSavingMode(true);
    setSubmitError(null);
    try {
      if (activeTurn) await runtime.interruptSelectedTurn();
      setExecutionModeState(writeExecutionMode(threadId, mode, {
        current: executionMode,
        source: "composer",
      }));
      setPanel(null);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "执行模式切换失败");
    } finally {
      setSavingMode(false);
    }
  }

  async function setCurrentTaskMode(mode: TaskModeId) {
    if (taskMode === "goal" && mode !== "goal" && goal?.status === "active") {
      if (!window.confirm("当前目标正在执行。切换模式会先暂停目标，是否继续？")) return;
      if (runtime.selectedThread?.activeTurnId) await runtime.interruptSelectedTurn();
      await runtime.setSelectedThreadGoal({ status: "paused" });
    }
    setTaskMode(writeTaskMode(threadId, mode));
    setPanel(null);
  }

  async function executeCommand(id: ComposerCommandId, fromTrigger = false) {
    if (fromTrigger) replaceActiveTrigger("");
    setPanel(null);
    try {
      if (id === "new") await runtime.startThread();
      else if (id === "compact") await runtime.compactSelectedThread();
      else if (id === "resume") await runtime.resumeSelectedThread();
      else if (id === "stop") await runtime.interruptSelectedTurn();
      else if (id === "fork") await runtime.forkSelectedThread();
      else if (id === "retry") {
        const last = [...(runtime.selectedThread?.items ?? [])]
          .reverse()
          .find((item) => item.type === "userMessage");
        if (last?.type === "userMessage") {
          const retryAttachments = (last.attachments ?? []).map((attachment) => ({
            kind: attachment.kind === "image" || attachment.kind === "localImage"
              ? "image" as const
              : attachment.kind === "skill"
                ? "skill" as const
                : "file" as const,
            name: attachment.label,
            path: attachment.source,
          }));
          await runWithExecutionMode(() => runtime.sendMessage(last.text, retryAttachments));
        }
      }
      else if (id === "plan" || id === "goal" || id === "normal") await setCurrentTaskMode(id);
      else if (id === "long") { setHubView("longTask"); setPanel("hub"); }
      else if (id === "access") setPanel("execution");
      else if (id === "model") modelButtonRef.current?.click();
      else if (id === "reasoning") document.querySelector<HTMLButtonElement>(".composer-reasoning-trigger")?.click();
      else if (id === "provider") window.dispatchEvent(new Event("hcode:openSettings"));
      else if (id === "files") { setHubView("files"); setPanel("hub"); }
      else if (id === "threads") { setHubView("threads"); setPanel("hub"); }
      else if (id === "mcp") { setHubView("mcp"); setPanel("hub"); }
      else if (id === "harmony") { setHubView("harmony"); setPanel("hub"); }
      else if (id === "skills") { setHubView("commands"); setPanel("hub"); }
      else if (id === "memory" || id === "plugins" || id === "search" || id === "docs") {
        window.dispatchEvent(new CustomEvent("hcode:navigate", {
          detail: id === "plugins" ? "extensions" : id,
        }));
      }
      else if (id === "analyze") await onRunLifecycle({ mode: "analyze" });
      else if (id === "build") await onRunLifecycle({ mode: "build" });
      else if (id === "diagnose") await onRunLifecycle({ mode: "diagnose" });
      else if (id === "review") await runtime.reviewCurrentThread({
        delivery: "inline",
        target: { type: "uncommittedChanges" },
      });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "命令执行失败");
    }
  }

  async function applyInlineSuggestion(suggestion: InlineSuggestion) {
    if (suggestion.kind === "command") await executeCommand(suggestion.commandId, true);
    else if (suggestion.kind === "skill") addMention({
      kind: "skill",
      label: suggestion.label,
      path: suggestion.path,
      sourceId: suggestion.value.replace(/^\$/, ""),
      value: suggestion.value,
    }, true);
    else if (suggestion.kind === "file") attachFiles([suggestion.path], true);
    else await addThreadMention(suggestion.thread, true);
  }

  async function performPrimaryAction() {
    if (disabled || isSending) return;
    setSubmitError(null);
    const activeTurn = Boolean(runtime.selectedThread?.activeTurnId);

    if (taskMode === "goal" && !hasContent) {
      if (!goal) return;
      setIsSending(true);
      try {
        if (activeTurn) {
          await runtime.interruptSelectedTurn();
          await runtime.setSelectedThreadGoal({ status: "paused" });
        } else {
          await runtime.setSelectedThreadGoal({ status: "active" });
          await runWithExecutionMode(() => runtime.sendMessage(goalContinuationPrompt(goal.objective)));
        }
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : "目标控制失败");
      } finally {
        setIsSending(false);
      }
      return;
    }

    if (basicAction.kind === "stop") {
      setIsSending(true);
      try { await runtime.interruptSelectedTurn(); }
      catch (error) { setSubmitError(error instanceof Error ? error.message : "停止任务失败"); }
      finally { setIsSending(false); }
      return;
    }

    const exactSlash = draft.attachments.length === 0 && draft.mentions.length === 0
      ? draft.text.trim().split(/\s+/, 1)[0]?.toLowerCase()
      : null;
    const command = BUILT_IN_COMMANDS.find((entry) => entry.slash === exactSlash);
    if (command && draft.text.trim() === command.slash) {
      await executeCommand(command.id);
      setDraft(emptyDraft());
      return;
    }

    const submittedDraft = draft;
    const attachments = runtimeDraftAttachments(draft);
    const rawText = composeDraftText(draft);
    if (!rawText && !attachments.length) return;
    let text = rawText;
    setIsSending(true);
    setDraft(emptyDraft());
    if (draft.text.trim()) {
      try {
        localStorage.setItem(
          "hcode:composer:history",
          JSON.stringify([
            draft.text.trim(),
            ...inputHistory.filter((entry) => entry !== draft.text.trim()),
          ].slice(0, 80)),
        );
      } catch {
        // Input history is an optional local enhancement.
      }
    }
    try {
      if (taskMode === "plan") text = wrapPlanModePrompt(rawText);
      if (taskMode === "goal") {
        const objective = goal?.objective || draft.text.trim();
        if (!goal || goal.status === "complete") {
          await runtime.setSelectedThreadGoal({ objective, status: "active", tokenBudget: null });
        } else if (goal.status !== "active") {
          await runtime.setSelectedThreadGoal({ status: "active" });
        }
        text = wrapGoalModePrompt(objective, goal ? rawText : undefined);
      }
      if (activeTurn) await runtime.steerSelectedTurn(text, attachments);
      else await runWithExecutionMode(() => runtime.sendMessage(text, attachments));
    } catch (error) {
      setDraft(submittedDraft);
      setSubmitError(error instanceof Error ? error.message : activeTurn ? "追加要求失败" : "发送失败");
    } finally {
      setIsSending(false);
    }
  }

  function enqueueCurrentDraft() {
    const text = composeDraftText(draft);
    const attachments = runtimeDraftAttachments(draft);
    if (!text && !attachments.length) return;
    setQueuedMessages((current) => [
      ...current,
      { attachments, id: crypto.randomUUID(), text },
    ]);
    setDraft(emptyDraft());
  }

  async function dispatchQueuedMessage(id: string) {
    const message = queuedMessages.find((entry) => entry.id === id);
    if (!message) return;
    setIsSending(true);
    try {
      if (runtime.selectedThread?.activeTurnId) {
        await runtime.steerSelectedTurn(message.text, message.attachments ?? []);
      } else if (message.attachments?.length) {
        await runWithExecutionMode(() => runtime.sendMessage(message.text, message.attachments));
      } else {
        await runWithExecutionMode(() => onSend(message.text));
      }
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

  const goalPrimary = taskMode === "goal" && !hasContent ? {
    disabled: isSending || !goal,
    kind: runtime.selectedThread?.activeTurnId ? "pause" as const : "resume" as const,
    label: runtime.selectedThread?.activeTurnId ? "暂停目标" : goal ? "继续目标" : "请先输入目标",
  } : null;
  const primaryDisabled = disabled || goalPrimary?.disabled || (!goalPrimary && basicAction.disabled);
  const primaryLabel = goalPrimary?.label ?? (taskMode === "goal" && !goal ? "开始目标" : basicAction.label);
  const visibleMentions = draft.mentions.slice(0, 5);
  const hiddenMentionCount = Math.max(0, draft.mentions.length - visibleMentions.length);

  return <section
    aria-label="HCode 输入区"
    className="composer composer-orchestrator"
    data-dragging={isDragging || undefined}
    data-task-mode={taskMode}
    onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }}
    onDragLeave={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
    }}
    onDragOver={(event) => event.preventDefault()}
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
        {editingQueueId === message.id
          ? <input
              autoFocus
              onChange={(event) => setQueuedMessages((current) => current.map((entry) => entry.id === message.id ? { ...entry, text: event.target.value } : entry))}
              onKeyDown={(event) => event.key === "Enter" && setEditingQueueId(null)}
              value={message.text}
            />
          : <span>{message.text || "仅附件消息"}{message.attachments?.length ? <small> · {message.attachments.length} 个附件</small> : null}</span>}
        <button aria-label="编辑排队消息" onClick={() => setEditingQueueId(editingQueueId === message.id ? null : message.id)} type="button"><Pencil size={13} /></button>
        <button aria-label="上移排队消息" disabled={index === 0} onClick={() => moveQueuedMessage(index, -1)} type="button"><ArrowUp size={13} /></button>
        <button aria-label="下移排队消息" disabled={index === queuedMessages.length - 1} onClick={() => moveQueuedMessage(index, 1)} type="button"><ArrowDown size={13} /></button>
        <button aria-label="发送排队消息" disabled={isSending} onClick={() => void dispatchQueuedMessage(message.id)} type="button"><Send size={13} /></button>
        <button aria-label="删除排队消息" onClick={() => setQueuedMessages((current) => current.filter((entry) => entry.id !== message.id))} type="button"><Trash2 size={13} /></button>
      </div>)}
    </div> : null}

    {draft.attachments.length ? <div className="composer-attachments">
      {draft.attachments.map((attachment) => <ComposerAttachment
        attachment={attachment}
        key={attachment.path}
        onRemove={() => setDraft((current) => ({
          ...current,
          attachments: current.attachments.filter((item) => item.path !== attachment.path),
          mentions: current.mentions.filter((mention) => mention.kind !== "file" || mention.value !== attachment.path),
        }))}
        runtime={runtime}
      />)}
    </div> : null}

    <textarea
      disabled={disabled || isSending}
      onChange={(event) => setDraft((current) => ({ ...current, text: event.target.value }))}
      onKeyDown={(event) => {
        if (trigger && inlineSuggestions.length && event.key === "ArrowDown") {
          event.preventDefault();
          setHighlightedIndex((index) => (index + 1) % inlineSuggestions.length);
          return;
        }
        if (trigger && inlineSuggestions.length && event.key === "ArrowUp") {
          event.preventDefault();
          setHighlightedIndex((index) => (index - 1 + inlineSuggestions.length) % inlineSuggestions.length);
          return;
        }
        if (trigger && inlineSuggestions.length && (event.key === "Enter" || event.key === "Tab")) {
          event.preventDefault();
          void applyInlineSuggestion(inlineSuggestions[highlightedIndex] ?? inlineSuggestions[0]);
          return;
        }
        if (trigger && event.key === "Escape") {
          event.preventDefault();
          replaceActiveTrigger("");
          return;
        }
        if (!draft.text && event.key === "ArrowUp" && inputHistory.length) {
          event.preventDefault();
          const next = Math.min(historyIndex + 1, inputHistory.length - 1);
          setHistoryIndex(next);
          setDraft((current) => ({ ...current, text: inputHistory[next] ?? "" }));
          return;
        }
        if (historyIndex >= 0 && event.key === "ArrowDown") {
          event.preventDefault();
          const next = historyIndex - 1;
          setHistoryIndex(next);
          setDraft((current) => ({ ...current, text: next >= 0 ? inputHistory[next] ?? "" : "" }));
          return;
        }
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && basicAction.kind !== "stop") {
          event.preventDefault();
          void performPrimaryAction();
        }
      }}
      onPaste={(event) => {
        if (event.clipboardData.files.length) {
          event.preventDefault();
          void addPastedFiles(event.clipboardData.files);
        }
      }}
      placeholder="输入消息，输入 / 使用命令与 Skills，输入 @ 引用文件，输入 # 引用对话…"
      ref={textareaRef}
      rows={1}
      value={draft.text}
    />

    {draft.mentions.length ? <div className="composer-mention-chips">
      {visibleMentions.map((mention, index) => <button
        key={`${mention.value}-${index}`}
        onClick={() => setDraft((current) => ({
          ...current,
          mentions: current.mentions.filter((entry) => entry.value !== mention.value),
          selectedSkillPaths: mention.kind === "skill"
            ? current.selectedSkillPaths.filter((path) => path !== mention.sourceId)
            : current.selectedSkillPaths,
        }))}
        title={mention.summary || mention.value}
        type="button"
      >
        <span className={`mention-kind is-${mention.kind}`}>
          {mention.kind === "thread" ? "#" : mention.kind === "file" ? "@" : mention.kind === "skill" ? "/" : "•"}
        </span>
        <span>{mention.label}</span>
        <X size={11} />
      </button>)}
      {hiddenMentionCount ? <span className="composer-mention-overflow">+{hiddenMentionCount}</span> : null}
    </div> : null}

    {submitError ? <div className="composer-submit-error" role="alert">
      <span>{submitError}</span>
      <button onClick={() => void performPrimaryAction()} type="button">重试</button>
      <button aria-label="关闭错误" onClick={() => setSubmitError(null)} type="button"><X size={13} /></button>
    </div> : null}

    {trigger ? <div className={`composer-trigger-popover is-${trigger.trigger === "/" || trigger.trigger === "$" ? "commands" : trigger.trigger === "@" ? "files" : "threads"}`}>
      <header>
        <span>{trigger.trigger === "/" || trigger.trigger === "$" ? "命令与 Skills" : trigger.trigger === "@" ? "项目文件" : "其他对话"}</span>
        <small>↑↓ 选择 · Enter 添加 · Esc 关闭</small>
      </header>
      <div>
        {inlineSuggestions.map((suggestion, index) => <button
          className={index === highlightedIndex ? "active" : undefined}
          key={suggestion.id}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => void applyInlineSuggestion(suggestion)}
          type="button"
        >
          {suggestion.kind === "file" ? <FileCode2 size={13} /> : suggestion.kind === "thread" ? <Hash size={13} /> : <Sparkles size={13} />}
          <span><strong>{suggestion.label}</strong><small>{suggestion.description}</small></span>
        </button>)}
        {!inlineSuggestions.length ? <p>没有匹配项</p> : null}
      </div>
      <footer>
        <button
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setHubView(trigger.trigger === "@" ? "files" : trigger.trigger === "#" ? "threads" : "commands");
            setPanel("hub");
          }}
          type="button"
        >打开完整列表</button>
      </footer>
    </div> : null}

    {panel ? <div className={`composer-panel composer-panel-${panel}`}>
      {panel === "execution" ? <div className="composer-execution-menu">
        <header><strong>执行模式</strong><small>仅影响当前任务；设置中心仍保存以后任务的默认值</small></header>
        {EXECUTION_MODES.map((mode) => <button
          aria-pressed={executionMode === mode.id}
          className={`is-${mode.risk}`}
          disabled={savingMode}
          key={mode.id}
          onClick={() => void setExecutionMode(mode.id)}
          type="button"
        >
          <span className="execution-mode-icon"><ShieldCheck size={15} /></span>
          <span><strong>{mode.label}</strong><small>{mode.description}</small></span>
          {executionMode === mode.id ? <Check size={14} /> : null}
        </button>)}
        <footer><button onClick={() => window.dispatchEvent(new Event("hcode:openSettings"))} type="button">高级自定义设置</button></footer>
      </div> : null}
      {panel === "taskMode" ? <div className="composer-task-mode-menu">
        <header><strong>任务模式</strong><small>模式与执行权限相互独立</small></header>
        {TASK_MODES.map((mode) => <button
          aria-pressed={taskMode === mode.id}
          key={mode.id}
          onClick={() => void setCurrentTaskMode(mode.id)}
          type="button"
        >
          <span className="task-mode-icon">
            {mode.id === "goal" ? <Target size={15} /> : mode.id === "plan" ? <ListPlus size={15} /> : <Send size={14} />}
          </span>
          <span><strong>{mode.label}</strong><small>{mode.description}</small></span>
          {taskMode === mode.id ? <Check size={14} /> : null}
        </button>)}
      </div> : null}
      {panel === "hub" ? <ComposerResourceHub
        initialView={hubView}
        onAttachFiles={attachFiles}
        onClose={() => setPanel(null)}
        onCommand={(id) => void executeCommand(id)}
        onMention={addMention}
        onPickNativeFiles={() => void selectNativeFiles()}
        onRunLifecycle={async (request) => {
          await onRunLifecycle(request);
          setPanel(null);
        }}
        onStartedLongTask={() => {
          setDraft(emptyDraft());
          setPanel(null);
          window.dispatchEvent(new CustomEvent("hcode:navigate", { detail: "scheduled" }));
        }}
        runtime={runtime}
      /> : null}
    </div> : null}

    <footer className="composer-actions">
      <div className="composer-action-group composer-orchestrator-primary-controls">
        <button
          aria-expanded={panel === "hub"}
          aria-label="添加文件、上下文或能力"
          className="composer-round-button"
          onClick={() => {
            setHubView("home");
            setPanel(panel === "hub" ? null : "hub");
          }}
          type="button"
        ><Plus size={17} /></button>
        <button
          aria-expanded={panel === "execution"}
          className={`composer-execution-button is-${executionDefinition.risk}`}
          onClick={() => setPanel(panel === "execution" ? null : "execution")}
          type="button"
        ><ShieldCheck size={13} /><span>{executionDefinition.label}</span><ChevronDown size={11} /></button>
        <button
          aria-expanded={panel === "taskMode"}
          className={`composer-task-mode-button is-${taskMode}`}
          onClick={() => setPanel(panel === "taskMode" ? null : "taskMode")}
          type="button"
        >
          {taskMode === "goal" ? <Target size={13} /> : taskMode === "plan" ? <ListPlus size={13} /> : <Send size={12} />}
          <span>{taskModeLabel(taskMode)}</span>
          <ChevronDown size={11} />
        </button>
      </div>
      <div className="composer-action-group composer-action-right">
        <span
          className={`composer-token-estimate${contextPercent !== null && contextPercent >= 80 ? " is-warning" : ""}`}
          title={`发送前估算；当前 Runtime 上下文 ${contextTokens.toLocaleString()} / ${usage?.contextWindow?.toLocaleString() ?? "未知"} tokens`}
        >≈ {estimatedTokens} tokens{contextPercent !== null ? ` · 上下文 ${contextPercent}%` : ""}</span>
        <button
          aria-label={isListening ? "停止语音输入" : "开始语音输入"}
          className="composer-voice-button"
          onClick={() => {
            if (isListening) {
              recognitionRef.current?.stop();
              setIsListening(false);
              return;
            }
            const target = window as unknown as {
              SpeechRecognition?: new () => SpeechRecognitionLike;
              webkitSpeechRecognition?: new () => SpeechRecognitionLike;
            };
            const Recognition = target.SpeechRecognition ?? target.webkitSpeechRecognition;
            if (!Recognition) {
              setSubmitError("当前系统不支持语音识别");
              return;
            }
            const recognition = new Recognition();
            recognition.continuous = true;
            recognition.interimResults = false;
            recognition.lang = "zh-CN";
            recognition.onresult = (event) => {
              const transcript = Array.from(event.results)
                .filter((result) => result.isFinal)
                .map((result) => result[0].transcript)
                .join("");
              if (transcript) {
                setDraft((current) => ({
                  ...current,
                  text: `${current.text}${current.text ? " " : ""}${transcript}`,
                }));
              }
            };
            recognition.onend = () => setIsListening(false);
            recognitionRef.current = recognition;
            recognition.start();
            setIsListening(true);
          }}
          type="button"
        >{isListening ? <MicOff size={14} /> : <Mic size={14} />}</button>
        <button aria-expanded="false" className="composer-model-button" ref={modelButtonRef} type="button">
          <span>{modelLabel}</span><ChevronDown size={13} />
        </button>
        <span className="composer-action-state">
          {taskMode === "goal"
            ? goal?.status === "active" ? "目标执行中" : goal?.status === "paused" ? "目标已暂停" : "目标模式"
            : taskMode === "plan"
              ? runtime.selectedThread?.activePlan ? "计划执行中" : "计划模式"
              : runtime.selectedThread?.activeTurnId ? "任务运行中" : "新任务"}
        </span>
        {runtime.selectedThread?.activeTurnId && hasContent ? <button
          className="composer-queue-button"
          onClick={enqueueCurrentDraft}
          title="保存到本地队列，稍后发送"
          type="button"
        ><ListPlus size={14} />排队</button> : null}
        <button
          aria-label={primaryLabel}
          className={`composer-send-button composer-primary-${goalPrimary?.kind ?? basicAction.kind}`}
          disabled={Boolean(primaryDisabled)}
          onClick={() => void performPrimaryAction()}
          title={primaryLabel}
          type="button"
        >
          {goalPrimary?.kind === "pause"
            ? <CirclePause size={16} />
            : goalPrimary?.kind === "resume"
              ? <CirclePlay size={16} />
              : basicAction.kind === "stop"
                ? <Square fill="currentColor" size={14} />
                : taskMode === "goal" ? <Target size={16} /> : <Send size={17} />}
        </button>
      </div>
    </footer>
  </section>;
}
