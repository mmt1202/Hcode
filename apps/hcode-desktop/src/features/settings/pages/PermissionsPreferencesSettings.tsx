import { Clock3, FolderLock, Network, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import {
  executionModeDefinition,
  readExecutionModeAudit,
  resolveExecutionMode,
  type ExecutionModeId,
} from "../../composer/composerOrchestration";
import {
  readDesktopSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import { ExecutionModePicker } from "../ExecutionModeSettings";
import {
  areAnyConfigKeysManaged,
  isConfigKeyManaged,
} from "../settingsOrigin";
import { useRegisterSettingsPageState, useSettingsWorkbench } from "../SettingsWorkbench";
import { useSettingsMutation } from "../useSettingsMutation";

function joinPath(root: string, ...parts: string[]) {
  const separator = root.includes("\\") ? "\\" : "/";
  return [root.replace(/[\\/]$/, ""), ...parts].join(separator);
}

function normalizeRoots(value: string): string[] {
  return [...new Set(value.split(/\r?\n/).map((root) => root.trim()).filter(Boolean))];
}

type PermissionDraft = {
  mode: ExecutionModeId;
  networkAccess: boolean;
  writableRoots: string;
};

function draftFromRuntime(runtime: AppServerRuntimeController): PermissionDraft {
  const config = runtime.config?.config;
  return {
    mode: resolveExecutionMode(config?.approval_policy, config?.sandbox_mode),
    networkAccess: Boolean(config?.sandbox_workspace_write?.network_access),
    writableRoots: (config?.sandbox_workspace_write?.writable_roots ?? []).join("\n"),
  };
}

export function PermissionsPreferencesSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const { activeScope } = useSettingsWorkbench();
  const initial = draftFromRuntime(runtime);
  const [draft, setDraft] = useState<PermissionDraft>(initial);
  const [savedDraft, setSavedDraft] = useState<PermissionDraft>(initial);
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const workspaceConfigPath = workspaceRoot ? joinPath(workspaceRoot, ".hcode", "config.toml") : "";
  const origins = runtime.config?.origins;
  const modeLocked = areAnyConfigKeysManaged(["approval_policy", "sandbox_mode"], origins);
  const networkLocked = isConfigKeyManaged("sandbox_workspace_write.network_access", origins);
  const rootsLocked = isConfigKeyManaged("sandbox_workspace_write.writable_roots", origins);
  const configSignature = JSON.stringify({
    approval: runtime.config?.config.approval_policy,
    sandbox: runtime.config?.config.sandbox_mode,
    workspaceWrite: runtime.config?.config.sandbox_workspace_write,
    origins,
  });
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedDraft);
  const managedEditErrors = [
    ...(modeLocked && draft.mode !== savedDraft.mode ? ["执行模式由企业策略锁定"] : []),
    ...(networkLocked && draft.networkAccess !== savedDraft.networkAccess ? ["网络访问由企业策略锁定"] : []),
    ...(rootsLocked && draft.writableRoots !== savedDraft.writableRoots ? ["额外可写目录由企业策略锁定"] : []),
  ];
  const validationErrors = [
    ...(activeScope === "workspace" && !workspaceRoot ? ["当前没有可写入项目设置的工作区"] : []),
    ...managedEditErrors,
  ];
  const auditEntries = useMemo(() => readExecutionModeAudit().slice(-8).reverse(), [configSignature]);

  useEffect(() => {
    const next = draftFromRuntime(runtime);
    setDraft(next);
    setSavedDraft(next);
  }, [configSignature]);

  async function save(): Promise<boolean> {
    if (validationErrors.length) return false;
    const definition = executionModeDefinition(draft.mode);
    const filePath = activeScope === "workspace" ? workspaceConfigPath : null;
    const roots = normalizeRoots(draft.writableRoots);
    const result = await mutation.mutate(async () => {
      const writes: Array<Promise<unknown>> = [];
      if (!modeLocked) {
        writes.push(
          runtime.writeConfigValue({ expectedVersion: null, filePath, keyPath: "approval_policy", mergeStrategy: "replace", value: definition.approvalPolicy }),
          runtime.writeConfigValue({ expectedVersion: null, filePath, keyPath: "sandbox_mode", mergeStrategy: "replace", value: definition.sandboxMode }),
        );
      }
      if (!networkLocked) {
        writes.push(runtime.writeConfigValue({
          expectedVersion: null,
          filePath,
          keyPath: "sandbox_workspace_write.network_access",
          mergeStrategy: "replace",
          value: draft.networkAccess,
        }));
      }
      if (!rootsLocked) {
        writes.push(runtime.writeConfigValue({
          expectedVersion: null,
          filePath,
          keyPath: "sandbox_workspace_write.writable_roots",
          mergeStrategy: "replace",
          value: roots,
        }));
      }
      await Promise.all(writes);
      if (activeScope === "user" && !modeLocked) {
        const desktopSettings = await readDesktopSettings();
        await writeDesktopSettings({
          ...desktopSettings,
          general: {
            ...desktopSettings.general,
            approvalPolicy: definition.approvalPolicy,
            sandboxMode: definition.sandboxMode,
          },
        });
      }
      return { roots };
    }, {
      success: activeScope === "workspace" ? "当前项目权限已保存" : "默认权限已保存",
    });
    if (!result) return false;
    const next = { ...draft, writableRoots: result.roots.join("\n") };
    setDraft(next);
    setSavedDraft(next);
    return true;
  }

  function reset() {
    setDraft(savedDraft);
    mutation.clearFeedback();
  }

  useRegisterSettingsPageState({
    pageId: "permissions",
    dirty,
    saving: mutation.busy,
    validationErrors,
    restart: "runtime",
    save,
    reset,
  });

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div><h2>执行模式</h2><p>一个模式同时控制审批行为和文件访问边界。输入框可以为单个任务临时覆盖这里的默认值。</p></div>
        <span className="settings-state-pill">{modeLocked ? "企业策略" : dirty ? "未保存" : activeScope === "workspace" ? "项目设置" : "用户默认"}</span>
      </header>
      <ExecutionModePicker disabled={modeLocked} value={draft.mode} onChange={(mode) => setDraft((current) => ({ ...current, mode }))} />
      {modeLocked ? <p className="settings-warning-note">审批与 Sandbox 由企业托管配置决定，当前页面只能查看。</p> : null}
      <p className="integration-note">{activeScope === "workspace" ? `写入：${workspaceConfigPath || "未选择工作区"}` : "写入用户 Runtime 配置，并同步桌面端新任务默认值。"}</p>
    </section>

    <section className="settings-field-group settings-advanced-only" data-setting-id="permissions.writableRoots" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>文件与目录边界</h2><p>仅对工作区写入模式生效。完全访问不会受这些额外目录限制。</p></div><span className="settings-card-symbol"><FolderLock size={18} /></span></header>
      <label className="settings-wide-control"><span>额外可写目录，每行一个</span><textarea disabled={rootsLocked} value={draft.writableRoots} onChange={(event) => setDraft((current) => ({ ...current, writableRoots: event.target.value }))} placeholder="D:\\Projects\\shared\n/home/user/shared" /></label>
      {rootsLocked ? <p className="settings-warning-note">额外可写目录由企业策略锁定。</p> : null}
      <div className="settings-permission-preview">
        <ShieldCheck size={15} />
        <span>当前模式</span>
        <strong>{executionModeDefinition(draft.mode).label}</strong>
        <span>额外目录</span>
        <strong>{normalizeRoots(draft.writableRoots).length}</strong>
      </div>
    </section>

    <section className="settings-field-group settings-advanced-only" data-setting-id="permissions.network" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>网络访问</h2><p>控制 workspace-write Sandbox 中的工具是否可以直接访问网络；Web Search 仍有自己的独立策略。</p></div><span className="settings-card-symbol"><Network size={18} /></span></header>
      <div className="settings-toggle-list"><label><input disabled={networkLocked} type="checkbox" checked={draft.networkAccess} onChange={(event) => setDraft((current) => ({ ...current, networkAccess: event.target.checked }))} /><span>允许工作区写入任务访问网络</span></label></div>
      {networkLocked ? <p className="settings-warning-note">网络访问由企业策略锁定。</p> : null}
      {draft.mode === "readOnly" ? <p className="settings-warning-note">只读模式会限制写入；网络能力仍需具体工具和任务策略允许。</p> : null}
      {draft.mode === "full" ? <p className="settings-warning-note">完全访问模式不依赖 workspace-write 网络开关，请谨慎使用。</p> : null}
    </section>

    <section className="settings-field-group" data-setting-id="permissions.approvalHistory" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>执行模式记录</h2><p>显示最近从输入框或设置中心切换执行模式的本地审计记录。</p></div><span className="settings-card-symbol"><Clock3 size={18} /></span></header>
      {auditEntries.length ? <div className="settings-data-list">{auditEntries.map((entry, index) => <article className="settings-data-row" key={`${entry.changedAt}-${index}`}><div><strong>{executionModeDefinition(entry.from).label} → {executionModeDefinition(entry.to).label}</strong><p>{new Date(entry.changedAt).toLocaleString()} · {entry.source} · {entry.threadId || "新任务"}</p></div></article>)}</div> : <p className="integration-note">还没有执行模式切换记录。</p>}
      {validationErrors.map((error) => <p className="settings-error-note" key={error}>{error}</p>)}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
  </div>;
}
