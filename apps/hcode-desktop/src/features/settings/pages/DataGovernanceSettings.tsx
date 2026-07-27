import { useMemo } from "react";
import { AlertTriangle, Archive, Database, Download, Eraser, FileJson, HardDrive, MessageSquare, Settings2, ShieldCheck, Stethoscope } from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { MemoryRuntime } from "../../memory/memoryRuntime";
import { InlineConfirmButton } from "../components/InlineConfirmButton";
import { readDesktopSettings } from "../desktopSettings";
import { useSettingsMutation } from "../useSettingsMutation";
import { redactExportPayload } from "./dataExportRedaction";
import { availableExportDefinitions, type DataExportScope } from "./dataGovernanceModel";
import "../settingsDataGovernance.css";

function exportIcon(scope: DataExportScope) {
  if (scope === "conversation") return <MessageSquare size={18} />;
  if (scope === "configuration") return <Settings2 size={18} />;
  if (scope === "memory") return <Database size={18} />;
  if (scope === "diagnostics") return <Stethoscope size={18} />;
  return <Archive size={18} />;
}

export function DataGovernanceSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const mutation = useSettingsMutation();
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const threads = runtime.threadList?.data ?? [];
  const secretReferenceCount = runtime.secrets?.secrets.length ?? 0;
  const definitions = useMemo(
    () => availableExportDefinitions(Boolean(runtime.selectedThread), Boolean(workspaceRoot)),
    [runtime.selectedThread, workspaceRoot],
  );

  async function exportBundle(mode: DataExportScope) {
    await mutation.mutate(async () => {
      if (mode === "diagnostics") {
        const result = await window.hcodeDesktop?.exportDiagnostics?.();
        if (!result) throw new Error("桌面壳未提供诊断导出能力");
        return result;
      }

      const desktopSettings = await readDesktopSettings();
      let payload: unknown;
      let filename = `hcode-${mode}-${new Date().toISOString().slice(0, 10)}.json`;
      if (mode === "conversation") {
        if (!runtime.selectedThread) throw new Error("请先选择一个任务");
        payload = { thread: runtime.selectedThread, threadRead: runtime.threadRead };
      } else if (mode === "configuration") {
        payload = {
          desktopSettings,
          runtimeConfig: runtime.config,
          providerConfigToml: runtime.providerConfig?.configToml ?? null,
          botConfigToml: runtime.botConfig?.configToml ?? null,
          secretReferences: runtime.secrets?.secrets ?? [],
        };
      } else if (mode === "memory") {
        if (!workspaceRoot) throw new Error("请先选择工作区");
        const prepared = await new MemoryRuntime(runtime.connection.url).prepareExport({ kind: "workspace", workspaceRoot }, true);
        payload = JSON.parse(prepared.json) as unknown;
        filename = prepared.filename;
      } else {
        let memory: unknown = null;
        let memoryError: string | null = null;
        if (workspaceRoot) {
          try {
            const prepared = await new MemoryRuntime(runtime.connection.url).prepareExport({ kind: "workspace", workspaceRoot }, true);
            memory = JSON.parse(prepared.json) as unknown;
          } catch (error) {
            memoryError = error instanceof Error ? error.message : "Memory 导出失败";
          }
        }
        payload = {
          desktopSettings,
          runtimeConfig: runtime.config,
          providerConfigToml: runtime.providerConfig?.configToml ?? null,
          botConfigToml: runtime.botConfig?.configToml ?? null,
          secretReferences: runtime.secrets?.secrets ?? [],
          threads,
          selectedThread: runtime.selectedThread,
          selectedThreadRead: runtime.threadRead,
          memory,
          memoryError,
        };
      }
      const result = await window.hcodeDesktop?.exportDataBundle?.({ filename, payload: redactExportPayload(payload) });
      if (!result) throw new Error("桌面壳未提供数据导出能力");
      return result;
    }, {
      success: (result) => result.exported ? `已导出到 ${result.path}` : (result.reason ?? "已取消导出"),
      reload: false,
    });
  }

  async function clearCache(storage: boolean) {
    await mutation.mutate(async () => {
      const result = await window.hcodeDesktop?.clearDesktopCache?.({ cache: true, serviceWorkers: true, storage });
      if (!result) throw new Error("桌面壳未提供缓存清理能力");
      return result;
    }, {
      success: (result) => result.cleared
        ? `已清理缓存${storage ? "、Service Worker 和 Renderer 本地存储" : "与 Service Worker"}`
        : "缓存清理失败",
      reload: false,
    });
  }

  return <div className="settings-form-surface settings-data-governance">
    <section className="settings-data-overview">
      <div><span className="settings-data-overview-icon"><HardDrive size={22} /></span><div><h2>数据治理</h2><p>查看 HCode 当前持有的数据范围，并执行脱敏导出、诊断打包和本地缓存清理。</p></div></div>
      <span className="settings-data-privacy-pill"><ShieldCheck size={14} />JSON 数据包写盘前强制脱敏</span>
    </section>

    <section className="settings-data-metrics">
      <div><span>已加载任务</span><strong>{threads.length}</strong></div>
      <div><span>配置层</span><strong>{runtime.config?.layers?.length ?? 0}</strong></div>
      <div><span>Secret 引用</span><strong>{secretReferenceCount}</strong></div>
      <div><span>工作区</span><strong>{workspaceRoot ? "已选择" : "未选择"}</strong></div>
    </section>

    {mutation.error ? <p className="settings-data-feedback is-error"><AlertTriangle size={15} />{mutation.error}</p> : null}
    {mutation.success ? <p className="settings-data-feedback"><ShieldCheck size={15} />{mutation.success}</p> : null}

    <section className="settings-data-inventory">
      <header><div><h2>数据清单</h2><p>仅展示 Runtime 已返回的类别和数量；没有存储统计 API 时不估算磁盘占用。</p></div><Database size={18} /></header>
      <div>
        <article><span><MessageSquare size={17} /></span><div><strong>任务与对话</strong><p>{threads.length} 个已加载任务；当前任务{runtime.selectedThread ? "已加载" : "未选择"}。</p></div><em>Runtime</em></article>
        <article><span><Settings2 size={17} /></span><div><strong>设置与配置</strong><p>{runtime.config?.layers?.length ?? 0} 个配置层，Provider 与 Bot 配置仅在导出时显式包含。</p></div><em>配置</em></article>
        <article><span><Database size={17} /></span><div><strong>工作区 Memory</strong><p>{workspaceRoot ? "可通过 Memory Runtime 查询和导出当前工作区。" : "选择工作区后才能读取或导出。"}</p></div><em>工作区</em></article>
        <article><span><ShieldCheck size={17} /></span><div><strong>Secret</strong><p>只展示 {secretReferenceCount} 个引用及状态，不读取 Secret Store 中的凭据真实值。</p></div><em>受保护</em></article>
      </div>
    </section>

    <section className="settings-data-exports">
      <header><div><h2>导出数据包</h2><p>所有 JSON 导出都通过系统保存对话框写入，并在写盘前递归清除敏感键、Bearer Token、密钥格式和配置文本中的敏感赋值。</p></div><Download size={18} /></header>
      <div>{definitions.map((definition) => <article key={definition.id} className={definition.available ? "" : "is-disabled"}>
        <span className="settings-data-export-icon">{exportIcon(definition.id)}</span>
        <div><strong>{definition.label}</strong><p>{definition.description}</p><div className="settings-data-export-boundary"><span>包含：{definition.includes.join("、")}</span><span>排除：{definition.excludes.join("、")}</span></div></div>
        <button type="button" disabled={!definition.available || mutation.busy} onClick={() => void exportBundle(definition.id)}><FileJson size={14} />导出</button>
      </article>)}</div>
    </section>

    <section className="settings-data-retention" data-setting-id="data.cache" tabIndex={-1}>
      <header><div><h2>本地缓存与保留</h2><p>清理动作只作用于桌面 Renderer 缓存；任务、Memory 和配置不会被静默删除。</p></div><Eraser size={18} /></header>
      <div>
        <article><div><strong>网络缓存</strong><p>清理 HTTP 缓存和 Service Worker，不删除桌面设置与最近工作区。</p></div><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void clearCache(false)}>清理缓存</button></article>
        <article className="is-danger"><div><strong>深度清理 Renderer</strong><p>同时删除 Renderer 本地存储，可能重置最近工作区、本地通知和界面偏好。</p></div><InlineConfirmButton className="settings-danger-button" disabled={mutation.busy} confirmLabel="再次确认深度清理" onConfirm={() => clearCache(true)}>深度清理</InlineConfirmButton></article>
      </div>
      <p className="settings-data-boundary-note"><AlertTriangle size={14} />当前 Runtime 未提供统一的数据保留期限、全局删除或磁盘占用 RPC，因此本页不会显示估算值或提供伪删除按钮。</p>
    </section>
  </div>;
}
