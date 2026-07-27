import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, BarChart3, Bug, CheckCircle2, EyeOff, Gauge, LockKeyhole, Save, ShieldCheck, type LucideIcon } from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import {
  cloneDesktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import { useSettingsMutation } from "../useSettingsMutation";
import { TELEMETRY_CATEGORIES, telemetryEnabledCount, type TelemetryCategoryId } from "./dataGovernanceModel";
import "../settingsTelemetryWorkbench.css";

const categoryIcons: Record<TelemetryCategoryId, LucideIcon> = {
  errors: Bug,
  performance: Gauge,
  usage: BarChart3,
};

export function TelemetryWorkbenchSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDesktopSettingsDefaults);
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  useEffect(() => { void readDesktopSettings().then(setSettings); }, []);
  const telemetry = settings.telemetry;
  const enabledCount = useMemo(() => telemetryEnabledCount(telemetry), [telemetry]);
  const runtimeAnalytics = runtime.config?.config.analytics;
  const taskTokenTotal = runtime.selectedThread
    ? runtime.selectedThread.usage.promptTokens
      + runtime.selectedThread.usage.completionTokens
      + runtime.selectedThread.usage.reasoningTokens
      + runtime.selectedThread.usage.cacheWriteTokens
    : null;

  function categoryChecked(id: TelemetryCategoryId) {
    if (id === "errors") return telemetry.errorReports;
    if (id === "performance") return telemetry.performance;
    return telemetry.usage;
  }

  function setCategory(id: TelemetryCategoryId, checked: boolean) {
    setSettings((current) => ({
      ...current,
      telemetry: {
        ...current.telemetry,
        ...(id === "errors" ? { errorReports: checked } : id === "performance" ? { performance: checked } : { usage: checked }),
      },
    }));
  }

  async function save() {
    await mutation.mutate(async () => {
      const saved = await writeDesktopSettings(settings);
      await runtime.writeConfigValue({
        expectedVersion: null,
        filePath: null,
        keyPath: "analytics",
        mergeStrategy: "replace",
        value: { enabled: saved.telemetry.enabled },
      });
      setSettings(saved);
    }, { success: "遥测总开关已写入 Runtime，分类策略已保存到桌面设置" });
  }

  return <div className="settings-form-surface settings-telemetry-workbench" data-setting-id="telemetry.enabled" tabIndex={-1}>
    <section className="settings-telemetry-overview">
      <div><span className="settings-telemetry-overview-icon"><Activity size={22} /></span><div><h2>遥测与质量数据</h2><p>默认关闭。你可以分别控制错误、性能和功能用量信号，且所有分类都遵守不可采集边界。</p></div></div>
      <div><span className={telemetry.enabled ? "is-enabled" : ""}>{telemetry.enabled ? `已启用 ${enabledCount} 类` : "全部关闭"}</span><button type="button" disabled={mutation.busy} onClick={() => void save()}><Save size={14} />保存隐私设置</button></div>
    </section>

    <section className="settings-telemetry-master">
      <label><span className={telemetry.enabled ? "is-enabled" : ""}><ShieldCheck size={18} /></span><div><strong>启用聚合遥测</strong><p>控制 Runtime 的正式 <code>analytics.enabled</code> 总开关。关闭后，所有桌面分类开关均不产生采集。</p></div><input type="checkbox" checked={telemetry.enabled} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, enabled: event.target.checked } }))} /></label>
    </section>

    <section className="settings-telemetry-metrics">
      <div><span>总开关</span><strong>{telemetry.enabled ? "开启" : "关闭"}</strong></div>
      <div><span>启用分类</span><strong>{enabledCount}/3</strong></div>
      <div><span>Runtime 错误</span><strong>{Object.keys(runtime.errors).length}</strong></div>
      <div><span>Runtime 配置</span><strong>{runtimeAnalytics ? "已返回" : "未返回"}</strong></div>
    </section>

    {mutation.error ? <p className="settings-telemetry-feedback is-error"><AlertTriangle size={15} />{mutation.error}</p> : null}
    {mutation.success ? <p className="settings-telemetry-feedback"><CheckCircle2 size={15} />{mutation.success}</p> : null}

    <section className="settings-telemetry-categories">
      <header><div><h2>采集分类</h2><p>分类开关只决定允许进入聚合管道的信号，不改变 HCode 本地功能。</p></div><LockKeyhole size={18} /></header>
      <div>{(Object.keys(TELEMETRY_CATEGORIES) as TelemetryCategoryId[]).map((id) => {
        const definition = TELEMETRY_CATEGORIES[id];
        const Icon = categoryIcons[id];
        const checked = categoryChecked(id);
        return <article key={id} className={telemetry.enabled && checked ? "is-enabled" : ""}>
          <header><span><Icon size={18} /></span><div><strong>{definition.label}</strong><p>{definition.description}</p></div><input type="checkbox" disabled={!telemetry.enabled} checked={checked} onChange={(event) => setCategory(id, event.target.checked)} /></header>
          <div className="settings-telemetry-boundaries"><div><span>允许</span>{definition.collected.map((item) => <em key={item}>{item}</em>)}</div><div><span>禁止</span>{definition.excluded.map((item) => <em key={item}>{item}</em>)}</div></div>
        </article>;
      })}</div>
    </section>

    <section className="settings-telemetry-never">
      <header><div><h2>永不采集</h2><p>这些边界不受任何遥测开关影响。</p></div><EyeOff size={18} /></header>
      <div><span>Prompt 与模型响应正文</span><span>文件内容与完整工作区路径</span><span>API Key、Token 与 Secret</span><span>命令文本、参数和完整输出</span><span>用户输入的表单答案</span><span>未脱敏错误正文</span></div>
    </section>

    <section className="settings-telemetry-runtime">
      <header><div><h2>当前运行信号</h2><p>下面仅用于本地说明当前状态，不代表这些数据已经上传。</p></div></header>
      <dl><div><dt>Runtime analytics</dt><dd><code>{runtimeAnalytics ? JSON.stringify(runtimeAnalytics).slice(0, 360) : "未返回"}</code></dd></div><div><dt>当前任务 Token</dt><dd>{taskTokenTotal === null ? "未选择任务" : taskTokenTotal.toLocaleString("zh-CN")}</dd></div><div><dt>缓存命中率</dt><dd>{runtime.selectedThread ? `${Math.round((runtime.selectedThread.usage.cacheReadTokens / Math.max(1, runtime.selectedThread.usage.promptTokens)) * 100)}%` : "--"}</dd></div><div><dt>当前 Provider 成本</dt><dd>{runtime.selectedThread?.usage.totalCostUsd ? `$${runtime.selectedThread.usage.totalCostUsd.toFixed(4)}` : "--"}</dd></div></dl>
      <p className="settings-telemetry-runtime-note"><AlertTriangle size={14} />当前 Runtime 没有提供遥测事件明细或上传历史 RPC，因此本页不会伪造“最近上传”列表。</p>
    </section>
  </div>;
}
