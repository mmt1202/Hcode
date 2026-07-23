import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export type ExecutionModeId = "readOnly" | "ask" | "auto" | "full";
export type TaskModeId = "normal" | "plan" | "goal";

export type ExecutionModeDefinition = {
  approvalPolicy: "untrusted" | "on-request" | "never";
  description: string;
  id: ExecutionModeId;
  label: string;
  risk: "safe" | "balanced" | "elevated" | "danger";
  sandboxMode: "read-only" | "workspace-write" | "danger-full-access";
};

export type ExecutionModeAuditEntry = {
  changedAt: number;
  from: ExecutionModeId;
  source: "composer" | "settings" | "restore";
  threadId: string | null;
  to: ExecutionModeId;
};

export const EXECUTION_MODES: readonly ExecutionModeDefinition[] = [
  {
    approvalPolicy: "untrusted",
    description: "仅分析和读取；写入、命令与网络操作都需要明确授权。",
    id: "readOnly",
    label: "只读",
    risk: "safe",
    sandboxMode: "read-only",
  },
  {
    approvalPolicy: "on-request",
    description: "工作区内可编辑；检测到风险、越界或敏感操作时询问。",
    id: "ask",
    label: "询问模式",
    risk: "balanced",
    sandboxMode: "workspace-write",
  },
  {
    approvalPolicy: "never",
    description: "工作区内自动审批并连续执行，仍受工作区沙箱边界保护。",
    id: "auto",
    label: "自动执行",
    risk: "elevated",
    sandboxMode: "workspace-write",
  },
  {
    approvalPolicy: "never",
    description: "自动审批并允许访问工作区之外的文件与系统能力。",
    id: "full",
    label: "完全访问",
    risk: "danger",
    sandboxMode: "danger-full-access",
  },
] as const;

export const TASK_MODES: readonly Array<{ description: string; id: TaskModeId; label: string }> = [
  { id: "normal", label: "普通模式", description: "直接对话和执行，不强制创建计划或持续目标。" },
  { id: "plan", label: "计划模式", description: "先形成可执行计划，再按步骤推进并持续更新状态。" },
  { id: "goal", label: "目标模式", description: "围绕可编辑目标持续推进，可暂停、继续和长期运行。" },
] as const;

const TASK_MODE_PREFIX = "hcode:composer:task-mode:";
const TASK_MODE_EVENT = "hcode:composer-task-mode-changed";
const EXECUTION_MODE_PREFIX = "hcode:composer:execution-mode:";
const EXECUTION_MODE_EVENT = "hcode:composer-execution-mode-changed";
const EXECUTION_AUDIT_KEY = "hcode:composer:execution-mode-audit";

function isExecutionModeId(value: unknown): value is ExecutionModeId {
  return value === "readOnly" || value === "ask" || value === "auto" || value === "full";
}

export function executionModeDefinition(id: ExecutionModeId): ExecutionModeDefinition {
  return EXECUTION_MODES.find((mode) => mode.id === id) ?? EXECUTION_MODES[1];
}

export function resolveExecutionMode(approvalPolicy: unknown, sandboxMode: unknown): ExecutionModeId {
  const approval = String(approvalPolicy ?? "on-request");
  const sandbox = String(sandboxMode ?? "workspace-write");
  if (sandbox === "read-only") return "readOnly";
  if (sandbox === "danger-full-access" && approval === "never") return "full";
  if (sandbox === "workspace-write" && approval === "never") return "auto";
  return "ask";
}

export async function applyExecutionMode(runtime: AppServerRuntimeController, id: ExecutionModeId): Promise<void> {
  const definition = executionModeDefinition(id);
  await runtime.writeConfigValue({ keyPath: "approval_policy", value: definition.approvalPolicy, mergeStrategy: "replace" });
  await runtime.writeConfigValue({ keyPath: "sandbox_mode", value: definition.sandboxMode, mergeStrategy: "replace" });
  runtime.refresh();
}

export function executionModeStorageKey(threadId: string | null | undefined): string {
  return `${EXECUTION_MODE_PREFIX}${threadId || "new"}`;
}

export function readExecutionMode(
  threadId: string | null | undefined,
  fallback: ExecutionModeId = "ask",
): ExecutionModeId {
  if (typeof window === "undefined") return fallback;
  const value = window.localStorage.getItem(executionModeStorageKey(threadId));
  return isExecutionModeId(value) ? value : fallback;
}

export function readExecutionModeAudit(): ExecutionModeAuditEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(EXECUTION_AUDIT_KEY) ?? "[]") as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((entry): entry is ExecutionModeAuditEntry => Boolean(
      entry
      && typeof entry === "object"
      && "changedAt" in entry
      && typeof entry.changedAt === "number"
      && "from" in entry
      && isExecutionModeId(entry.from)
      && "to" in entry
      && isExecutionModeId(entry.to),
    )).slice(-100);
  } catch {
    return [];
  }
}

export function writeExecutionMode(
  threadId: string | null | undefined,
  mode: ExecutionModeId,
  options: { current?: ExecutionModeId; source?: ExecutionModeAuditEntry["source"] } = {},
): ExecutionModeId {
  if (typeof window !== "undefined") {
    const current = options.current ?? readExecutionMode(threadId, mode);
    window.localStorage.setItem(executionModeStorageKey(threadId), mode);
    if (current !== mode) {
      const audit = [
        ...readExecutionModeAudit(),
        {
          changedAt: Date.now(),
          from: current,
          source: options.source ?? "composer",
          threadId: threadId ?? null,
          to: mode,
        },
      ].slice(-100);
      window.localStorage.setItem(EXECUTION_AUDIT_KEY, JSON.stringify(audit));
    }
    window.dispatchEvent(new CustomEvent(EXECUTION_MODE_EVENT, { detail: { mode, threadId: threadId ?? null } }));
  }
  return mode;
}

export function onExecutionModeChanged(
  threadId: string | null | undefined,
  listener: (mode: ExecutionModeId) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;
  const currentId = threadId ?? null;
  const handleCustom = (event: Event) => {
    const detail = (event as CustomEvent<{ mode?: ExecutionModeId; threadId?: string | null }>).detail;
    if (detail?.threadId === currentId && detail.mode) listener(detail.mode);
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === executionModeStorageKey(threadId)) listener(readExecutionMode(threadId));
  };
  window.addEventListener(EXECUTION_MODE_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(EXECUTION_MODE_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

export function taskModeStorageKey(threadId: string | null | undefined): string {
  return `${TASK_MODE_PREFIX}${threadId || "new"}`;
}

export function readTaskMode(threadId: string | null | undefined): TaskModeId {
  if (typeof window === "undefined") return "normal";
  const value = window.localStorage.getItem(taskModeStorageKey(threadId));
  return value === "plan" || value === "goal" ? value : "normal";
}

export function writeTaskMode(threadId: string | null | undefined, mode: TaskModeId): TaskModeId {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(taskModeStorageKey(threadId), mode);
    window.dispatchEvent(new CustomEvent(TASK_MODE_EVENT, { detail: { mode, threadId: threadId ?? null } }));
  }
  return mode;
}

export function onTaskModeChanged(
  threadId: string | null | undefined,
  listener: (mode: TaskModeId) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;
  const currentId = threadId ?? null;
  const handleCustom = (event: Event) => {
    const detail = (event as CustomEvent<{ mode?: TaskModeId; threadId?: string | null }>).detail;
    if (detail?.threadId === currentId && detail.mode) listener(detail.mode);
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === taskModeStorageKey(threadId)) listener(readTaskMode(threadId));
  };
  window.addEventListener(TASK_MODE_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(TASK_MODE_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

export function taskModeLabel(mode: TaskModeId): string {
  return TASK_MODES.find((entry) => entry.id === mode)?.label ?? "普通模式";
}

export function wrapPlanModePrompt(text: string): string {
  const request = text.trim();
  return [
    "[HCode 计划模式]",
    "先检查当前线程中已有计划、已完成步骤、失败原因和现有文件变更。不要重复已经完成的工作。",
    "为本次需求创建或更新一个可执行计划；步骤必须清晰、可验证，并在执行过程中持续更新 pending / inProgress / completed 状态。",
    "计划确认后立即按顺序执行。遇到审批、缺失信息或失败时，标记阻塞原因并等待处理；恢复时从中断步骤继续。",
    "",
    request,
  ].join("\n");
}

export function wrapGoalModePrompt(objective: string, instruction?: string): string {
  const goal = objective.trim();
  const extra = instruction?.trim();
  return [
    "[HCode 目标模式]",
    `持续目标：${goal}`,
    "围绕目标持续规划、执行、验证和纠偏。优先检查既有进度、计划、失败步骤和文件变更，不要重复已完成工作。",
    "每轮结束前更新计划状态、当前进度、阻塞原因和下一步；达到完成标准后明确标记目标完成。",
    extra ? `本轮补充指令：${extra}` : "本轮指令：开始或继续推进该目标。",
  ].join("\n");
}

export function goalContinuationPrompt(objective: string): string {
  return wrapGoalModePrompt(objective, "从当前进度继续执行；先核对已经完成的步骤和上一次中断原因，不要重新开始。");
}

export function goalProgress(input: {
  goalStatus?: string | null;
  planSteps?: readonly { status: string }[] | null;
  tokenBudget?: number | null;
  tokensUsed?: number | null;
}): number {
  if (input.goalStatus === "complete") return 100;
  const steps = input.planSteps ?? [];
  if (steps.length) {
    const completed = steps.filter((step) => step.status === "completed").length;
    return Math.max(0, Math.min(99, Math.round((completed / steps.length) * 100)));
  }
  if (input.tokenBudget && input.tokenBudget > 0) {
    return Math.max(0, Math.min(99, Math.round(((input.tokensUsed ?? 0) / input.tokenBudget) * 100)));
  }
  if (input.goalStatus === "active") return 35;
  if (input.goalStatus === "paused" || input.goalStatus === "blocked") return 20;
  return 0;
}

export type ComposerCommandId =
  | "new" | "compact" | "resume" | "retry" | "stop" | "fork"
  | "plan" | "goal" | "normal" | "long"
  | "model" | "reasoning" | "access" | "provider"
  | "files" | "threads" | "mcp" | "harmony" | "memory"
  | "skills" | "plugins" | "search" | "docs"
  | "analyze" | "build" | "diagnose" | "review";

export type ComposerCommand = {
  aliases?: string[];
  category: "会话" | "任务" | "模型与执行" | "上下文" | "工程";
  description: string;
  id: ComposerCommandId;
  label: string;
  slash: string;
};

export const BUILT_IN_COMMANDS: readonly ComposerCommand[] = [
  { id: "new", slash: "/new", label: "新建对话", description: "创建新的工作线程", category: "会话" },
  { id: "compact", slash: "/compact", label: "压缩上下文", description: "压缩旧消息并释放上下文空间", category: "会话" },
  { id: "resume", slash: "/resume", label: "恢复任务", description: "从上次中断位置继续", category: "会话" },
  { id: "retry", slash: "/retry", label: "重试失败步骤", description: "重新执行最近失败的计划步骤", category: "会话" },
  { id: "stop", slash: "/stop", label: "停止当前任务", description: "中断正在运行的 Turn", category: "会话" },
  { id: "fork", slash: "/fork", label: "创建侧边任务", description: "从当前线程创建分支任务", category: "会话" },
  { id: "plan", slash: "/plan", label: "计划模式", description: "先规划，再逐步执行和更新状态", category: "任务" },
  { id: "goal", slash: "/goal", label: "目标模式", description: "围绕持续目标长期推进", category: "任务" },
  { id: "normal", slash: "/normal", label: "普通模式", description: "返回普通对话和执行", category: "任务" },
  { id: "long", slash: "/long", label: "创建长任务", description: "在后台启动可恢复的 Automation", category: "任务" },
  { id: "model", slash: "/model", label: "选择模型", description: "打开模型选择器", category: "模型与执行" },
  { id: "reasoning", slash: "/reasoning", label: "推理强度", description: "打开独立推理滑动条", category: "模型与执行" },
  { id: "access", slash: "/access", label: "执行模式", description: "选择只读、询问、自动或完全访问", category: "模型与执行" },
  { id: "provider", slash: "/provider", label: "Provider 设置", description: "管理 Provider、模型和密钥", category: "模型与执行" },
  { id: "files", slash: "/files", label: "引用文件", description: "搜索或浏览当前项目文件树", category: "上下文" },
  { id: "threads", slash: "/threads", label: "引用对话", description: "引用其他对话、计划或目标摘要", category: "上下文" },
  { id: "mcp", slash: "/mcp", label: "MCP", description: "选择 MCP Server、资源和工具", category: "上下文" },
  { id: "harmony", slash: "/harmony", label: "Harmony 工具", description: "打开 HarmonyOS 生命周期工具", category: "上下文" },
  { id: "memory", slash: "/memory", label: "Memory", description: "打开记忆管理中心", category: "上下文" },
  { id: "skills", slash: "/skills", label: "Skills 与命令", description: "浏览项目、全局和系统能力", category: "上下文" },
  { id: "plugins", slash: "/plugins", label: "插件", description: "打开插件、Skills 与 MCP 管理", category: "上下文" },
  { id: "search", slash: "/search", label: "全局搜索", description: "搜索任务、文件、文档和能力", category: "上下文" },
  { id: "docs", slash: "/docs", label: "HCode Docs", description: "搜索本地文档索引", category: "上下文" },
  { id: "analyze", slash: "/analyze", label: "分析工程", description: "执行 HarmonyOS 工程分析", category: "工程" },
  { id: "build", slash: "/build", label: "构建项目", description: "安装依赖并构建当前工程", category: "工程" },
  { id: "diagnose", slash: "/diagnose", label: "构建并诊断", description: "运行构建并解析错误", category: "工程" },
  { id: "review", slash: "/review", label: "代码审查", description: "审查当前未提交变更", category: "工程" },
] as const;
