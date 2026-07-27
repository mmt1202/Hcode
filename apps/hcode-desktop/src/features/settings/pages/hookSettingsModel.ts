export type HookDraftModel = {
  id: string;
  event: string;
  matcher: string;
  description: string;
  scriptPath: string;
  timeout: number;
  enabled: boolean;
};

export type HookTemplate = {
  id: string;
  label: string;
  description: string;
  event: string;
  matcher: string;
  timeout: number;
};

export const HOOK_TEMPLATES: HookTemplate[] = [
  { id: "audit-tools", label: "记录工具调用", description: "在工具调用完成后记录结果，用于审计与问题排查。", event: "postToolUse", matcher: "*", timeout: 30 },
  { id: "guard-commands", label: "检查危险命令", description: "在命令执行前检查高风险或不允许的命令模式。", event: "preToolUse", matcher: "Bash|Shell|Command", timeout: 15 },
  { id: "backup-context", label: "压缩前备份", description: "在上下文压缩前保存项目状态或任务摘要。", event: "preCompact", matcher: "*", timeout: 45 },
  { id: "notify-finish", label: "任务结束通知", description: "任务停止时执行通知、归档或后处理脚本。", event: "stop", matcher: "*", timeout: 30 },
];

export function applyHookTemplate(template: HookTemplate, current: HookDraftModel): HookDraftModel {
  return {
    ...current,
    event: template.event,
    matcher: template.matcher,
    description: template.label,
    timeout: template.timeout,
  };
}

export function filterHooks(hooks: HookDraftModel[], query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return hooks;
  return hooks.filter((hook) => [hook.description, hook.event, hook.matcher, hook.scriptPath]
    .join(" ")
    .toLocaleLowerCase()
    .includes(normalized));
}

export function hookStatusSummary(hooks: HookDraftModel[]) {
  return {
    total: hooks.length,
    enabled: hooks.filter((hook) => hook.enabled).length,
    disabled: hooks.filter((hook) => !hook.enabled).length,
    events: new Set(hooks.map((hook) => hook.event)).size,
  };
}
