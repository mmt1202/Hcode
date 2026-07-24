import { AlertTriangle, CheckCircle2, Copy, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { ConfigLayerSource } from "../../generated/app-server/v2/ConfigLayerSource";
import type { SettingsFieldDefinition } from "./settingsSchema";
import { SETTINGS_SCOPE_LABELS } from "./settingsSchema";
import { useSettingsWorkbench } from "./SettingsWorkbench";

function configLayerKey(source: ConfigLayerSource): string {
  switch (source.type) {
    case "mdm":
      return `mdm:${source.domain}:${source.key}`;
    case "system":
      return `system:${source.file}`;
    case "enterpriseManaged":
      return `enterprise:${source.id}`;
    case "user":
      return `user:${source.file}:${source.profile ?? ""}`;
    case "project":
      return `project:${source.dotCodexFolder}`;
    case "sessionFlags":
      return "sessionFlags";
    case "legacyManagedConfigTomlFromFile":
      return `legacy-file:${source.file}`;
    case "legacyManagedConfigTomlFromMdm":
      return "legacy-mdm";
  }
}

function configLayerLabel(source: ConfigLayerSource): string {
  switch (source.type) {
    case "mdm":
      return `MDM · ${source.domain}/${source.key}`;
    case "system":
      return `系统配置 · ${source.file}`;
    case "enterpriseManaged":
      return `企业托管 · ${source.name}`;
    case "user":
      return source.profile ? `用户配置 · ${source.profile}` : "用户配置";
    case "project":
      return `项目配置 · ${source.dotCodexFolder}`;
    case "sessionFlags":
      return "当前会话参数";
    case "legacyManagedConfigTomlFromFile":
      return `旧版托管配置 · ${source.file}`;
    case "legacyManagedConfigTomlFromMdm":
      return "旧版 MDM 托管配置";
  }
}

export function SettingsDiagnosticsDrawer({
  field,
  open,
  onClose,
  runtime,
}: {
  field?: SettingsFieldDefinition | null;
  open: boolean;
  onClose: () => void;
  runtime: AppServerRuntimeController;
}) {
  const { activePage, activeScope } = useSettingsWorkbench();
  const [copied, setCopied] = useState(false);
  const configKeys = field?.configKeys ?? [];
  const origins = runtime.config?.origins ?? {};
  const layers = runtime.config?.layers ?? [];
  const errorEntries = Object.entries(runtime.errors ?? {});
  const keyOrigins = configKeys.map((key) => ({ key, origin: origins[key] ?? null }));
  const relevantLayerKeys = new Set(keyOrigins.flatMap(({ origin }) => origin ? [configLayerKey(origin.name)] : []));
  const relevantLayers = layers.filter((layer) => !relevantLayerKeys.size || relevantLayerKeys.has(configLayerKey(layer.name)));

  const diagnosticPayload = {
    page: activePage,
    field: field?.id ?? null,
    scope: activeScope,
    connection: {
      status: runtime.connection.status,
      url: runtime.connection.url,
      workspaceRoot: runtime.connection.workspaceRoot,
      userAgent: runtime.connection.userAgent,
      errorMessage: runtime.connection.errorMessage,
    },
    configKeys,
    origins: keyOrigins.map(({ key, origin }) => ({
      key,
      origin: origin ? {
        source: origin.name,
        label: configLayerLabel(origin.name),
        version: origin.version,
      } : null,
    })),
    layers: relevantLayers.map((layer) => ({
      source: layer.name,
      label: configLayerLabel(layer.name),
      version: layer.version,
      disabledReason: layer.disabledReason,
    })),
    runtimeErrors: errorEntries,
    managedRequirementsLoaded: Boolean(runtime.configRequirements),
  };

  if (!open) return null;

  async function copyDiagnostics() {
    await navigator.clipboard.writeText(JSON.stringify(diagnosticPayload, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <div className="settings-diagnostics-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside className="settings-diagnostics-drawer" aria-label="设置诊断" role="dialog" aria-modal="true">
        <header>
          <div>
            <span>高级诊断</span>
            <h2>{field?.label ?? "当前设置页面"}</h2>
            <p>仅展示 Runtime 已返回的配置层、来源和错误，不修改任何配置。</p>
          </div>
          <button aria-label="关闭诊断" type="button" onClick={onClose}><X size={16} /></button>
        </header>

        <section className="settings-diagnostics-summary">
          <div>
            <span>作用域</span>
            <strong>{SETTINGS_SCOPE_LABELS[activeScope]}</strong>
          </div>
          <div>
            <span>Runtime</span>
            <strong>{runtime.connection.status === "connected" ? "已连接" : runtime.connection.status === "connecting" ? "连接中" : "异常"}</strong>
          </div>
          <div>
            <span>配置层</span>
            <strong>{layers.length}</strong>
          </div>
          <div>
            <span>错误</span>
            <strong>{errorEntries.length}</strong>
          </div>
        </section>

        <section>
          <header className="settings-diagnostics-section-header">
            <div><h3>配置键与值来源</h3><p>来源由 app-server 的 `config/read` 返回。</p></div>
          </header>
          {configKeys.length ? (
            <div className="settings-diagnostics-list">
              {keyOrigins.map(({ key, origin }) => (
                <article key={key}>
                  <code>{key}</code>
                  {origin ? <span>{configLayerLabel(origin.name)} · {origin.version}</span> : <span>Runtime 未返回来源</span>}
                </article>
              ))}
            </div>
          ) : <p className="settings-diagnostics-empty">当前字段没有注册 Runtime 配置键。</p>}
        </section>

        <section>
          <header className="settings-diagnostics-section-header">
            <div><h3>配置层</h3><p>禁用原因和版本保持 Runtime 原始含义。</p></div>
          </header>
          {relevantLayers.length ? (
            <div className="settings-diagnostics-list">
              {relevantLayers.map((layer, index) => (
                <article key={`${configLayerKey(layer.name)}-${layer.version}-${index}`}>
                  <div>
                    {layer.disabledReason ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                    <strong>{configLayerLabel(layer.name)}</strong>
                  </div>
                  <span>{layer.disabledReason || `version ${layer.version}`}</span>
                </article>
              ))}
            </div>
          ) : <p className="settings-diagnostics-empty">Runtime 尚未返回配置层。</p>}
        </section>

        <section>
          <header className="settings-diagnostics-section-header">
            <div><h3>连接与错误</h3><p>{runtime.connection.workspaceRoot || "当前未选择工作区"}</p></div>
            <button type="button" onClick={() => void runtime.refreshCapabilityState()}><RefreshCw size={13} />刷新</button>
          </header>
          <div className="settings-diagnostics-list">
            <article><strong>App-server</strong><span>{runtime.connection.url}</span></article>
            <article><strong>User Agent</strong><span>{runtime.connection.userAgent || "未返回"}</span></article>
            {runtime.connection.errorMessage ? <article className="is-error"><strong>连接错误</strong><span>{runtime.connection.errorMessage}</span></article> : null}
            {errorEntries.map(([scope, message]) => <article className="is-error" key={scope}><strong>{scope}</strong><span>{message}</span></article>)}
          </div>
        </section>

        <footer>
          <button type="button" onClick={() => void copyDiagnostics()}><Copy size={13} />{copied ? "已复制" : "复制诊断信息"}</button>
          <button type="button" onClick={onClose}>关闭</button>
        </footer>
      </aside>
    </div>
  );
}
