import { Brain, Check, ChevronDown, CircleGauge, Cpu, Info, Plus, Search, Settings2, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { onUserModelsChanged, readUserModels } from "../models/userModels";
import {
  onReasoningPreferencesChanged,
  readReasoningPreferences,
  reasoningEffortChoices,
  reasoningEffortLabel,
  writeReasoningPreferences,
  type ReasoningDisplayMode,
} from "../reasoning/reasoningPreferences";

type ActivePane = "model" | "reasoning";

type PanelPosition = {
  bottom: number;
  left: number;
  width: number;
};

type ComposerModelOption = {
  defaultReasoningEffort: string;
  description: string;
  displayName: string;
  id: string;
  isDefault: boolean;
  model: string;
  source: "runtime" | "user";
  supportedReasoningEfforts: string[];
};

export function ComposerModelExperience({
  onOpenModelSettings,
  runtime,
}: {
  onOpenModelSettings: () => void;
  runtime: AppServerRuntimeController;
}) {
  const [open, setOpen] = useState(false);
  const [activePane, setActivePane] = useState<ActivePane>("model");
  const [modelQuery, setModelQuery] = useState("");
  const [preferences, setPreferences] = useState(readReasoningPreferences);
  const [userModels, setUserModels] = useState(readUserModels);
  const [reasoningHost, setReasoningHost] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState<PanelPosition>({ bottom: 64, left: 24, width: 680 });
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const models = useMemo<ComposerModelOption[]>(() => {
    const runtimeModels: ComposerModelOption[] = (runtime.modelList?.data ?? [])
      .filter((model) => !model.hidden)
      .map((model) => ({
        id: model.id,
        model: model.model,
        displayName: model.displayName || model.model,
        description: model.description || model.model,
        isDefault: model.isDefault,
        defaultReasoningEffort: String(model.defaultReasoningEffort || "medium"),
        supportedReasoningEfforts: model.supportedReasoningEfforts.map((item) => item.reasoningEffort),
        source: "runtime",
      }));
    const runtimeModelIds = new Set(runtimeModels.map((model) => model.model));
    return [
      ...runtimeModels,
      ...userModels.filter((model) => !runtimeModelIds.has(model.model)).map((model) => ({
        ...model,
        isDefault: false,
        defaultReasoningEffort: model.reasoningEfforts.includes("medium") ? "medium" : model.reasoningEfforts[0] ?? "medium",
        supportedReasoningEfforts: model.reasoningEfforts,
        source: "user" as const,
      })),
    ];
  }, [runtime.modelList?.data, userModels]);

  const configuredModel = String(runtime.config?.config.model ?? "");
  const selectedModel = models.find((model) => model.model === configuredModel || model.id === configuredModel)
    ?? models.find((model) => model.isDefault)
    ?? models[0]
    ?? null;
  const supportedEfforts = selectedModel?.supportedReasoningEfforts.length
    ? selectedModel.supportedReasoningEfforts
    : ["low", "medium", "high"];
  const rawConfiguredEffort = String(runtime.config?.config.model_reasoning_effort ?? selectedModel?.defaultReasoningEffort ?? "medium");
  const configuredEffort = supportedEfforts.includes(rawConfiguredEffort)
    ? rawConfiguredEffort
    : selectedModel?.defaultReasoningEffort || supportedEfforts[0] || rawConfiguredEffort;
  const effortChoices = reasoningEffortChoices(supportedEfforts, preferences.mode, configuredEffort);
  const currentEffortLabel = effortChoices.find((choice) => choice.value === configuredEffort)?.label ?? reasoningEffortLabel(configuredEffort);
  const filteredModels = models.filter((model) => `${model.displayName} ${model.model} ${model.description}`.toLowerCase().includes(modelQuery.trim().toLowerCase()));

  useEffect(() => onReasoningPreferencesChanged(setPreferences), []);
  useEffect(() => onUserModelsChanged(setUserModels), []);

  useEffect(() => {
    let currentHost: HTMLElement | null = null;

    const ensureHost = () => {
      const modelButton = document.querySelector<HTMLElement>(".composer-model-button");
      if (!modelButton) {
        if (currentHost && !currentHost.isConnected) {
          currentHost = null;
          setReasoningHost(null);
        }
        return;
      }
      modelButton.dataset.hcodeEnhanced = "true";
      let host = modelButton.parentElement?.querySelector<HTMLElement>(":scope > .composer-reasoning-host") ?? null;
      if (!host) {
        host = document.createElement("span");
        host.className = "composer-reasoning-host";
        modelButton.insertAdjacentElement("afterend", host);
      }
      currentHost = host;
      setReasoningHost(host);
    };

    ensureHost();
    const observer = new MutationObserver(ensureHost);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      currentHost?.remove();
      setReasoningHost(null);
    };
  }, []);

  useEffect(() => {
    const interceptModelButton = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest<HTMLElement>(".composer-model-button");
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      anchorRef.current = button;
      setActivePane("model");
      setOpen((value) => activePane === "model" ? !value : true);
    };
    document.addEventListener("click", interceptModelButton, true);
    return () => document.removeEventListener("click", interceptModelButton, true);
  }, [activePane]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target instanceof Node ? event.target : null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      if (reasoningHost?.contains(target)) return;
      setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, reasoningHost]);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const anchor = anchorRef.current ?? document.querySelector<HTMLElement>(".composer-model-button");
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const width = Math.min(700, Math.max(300, window.innerWidth - 24));
      const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
      setPosition({
        bottom: Math.max(56, window.innerHeight - rect.top + 8),
        left,
        width,
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  async function writeRuntimeSetting(keyPath: "model" | "model_reasoning_effort", value: string) {
    setSaving(keyPath);
    setError(null);
    try {
      await runtime.writeConfigValue({ keyPath, value, mergeStrategy: "replace" });
      runtime.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "设置保存失败");
    } finally {
      setSaving(null);
    }
  }

  function changeMode(mode: ReasoningDisplayMode) {
    setPreferences(writeReasoningPreferences({ mode }));
  }

  function openFromReasoningButton(button: HTMLElement) {
    anchorRef.current = button;
    setActivePane("reasoning");
    setOpen((value) => activePane === "reasoning" ? !value : true);
  }

  const reasoningTrigger = reasoningHost ? createPortal(
    <button
      aria-expanded={open && activePane === "reasoning"}
      className="composer-reasoning-trigger"
      onClick={(event) => openFromReasoningButton(event.currentTarget)}
      title={`推理强度：${currentEffortLabel}`}
      type="button"
    >
      <CircleGauge size={13} />
      <span>{currentEffortLabel}</span>
      <ChevronDown size={12} />
    </button>,
    reasoningHost,
  ) : null;

  const panel = open ? createPortal(
    <div
      className="composer-model-experience"
      data-active-pane={activePane}
      ref={panelRef}
      style={{ bottom: position.bottom, left: position.left, width: position.width }}
    >
      <section className="composer-model-column">
        <header className="composer-experience-heading">
          <div><span>模型</span><small>{models.length} 个已配置模型</small></div>
          <button aria-label="管理模型" onClick={() => { setOpen(false); onOpenModelSettings(); }} title="在设置中管理模型" type="button"><Settings2 size={14} /></button>
        </header>
        <label className="composer-model-search"><Search size={13} /><input autoFocus={activePane === "model"} onChange={(event) => setModelQuery(event.target.value)} placeholder="搜索已配置模型" value={modelQuery} /></label>
        <div className="composer-model-list" role="listbox" aria-label="已配置模型">
          {filteredModels.map((model) => {
            const selected = model.id === selectedModel?.id || model.model === selectedModel?.model;
            return <button
              aria-selected={selected}
              className={selected ? "selected" : undefined}
              disabled={saving === "model"}
              key={`${model.source}:${model.id}`}
              onClick={() => void writeRuntimeSetting("model", model.model)}
              role="option"
              type="button"
            >
              <span className="composer-model-icon"><Cpu size={14} /></span>
              <span className="composer-model-copy"><strong>{model.displayName || model.model}</strong><small>{model.description || model.model}</small></span>
              <span className="composer-model-source">{model.source === "user" ? "用户" : "Runtime"}</span>
              {selected ? <Check className="composer-model-check" size={14} /> : null}
            </button>;
          })}
          {!filteredModels.length ? <div className="composer-model-empty"><Sparkles size={18} /><strong>{models.length ? "没有匹配模型" : "尚未配置模型"}</strong><span>模型列表来自 Runtime 和用户模型注册表，可在设置中添加或修改。</span></div> : null}
        </div>
        <footer className="composer-model-footer">
          <button onClick={() => { setOpen(false); onOpenModelSettings(); }} type="button"><Plus size={13} /><span><strong>添加或管理模型</strong><small>打开设置中的 Provider 与用户模型配置</small></span></button>
        </footer>
      </section>

      <section className="composer-reasoning-column">
        <header className="composer-experience-heading">
          <div><span>推理强度</span><small>{selectedModel?.displayName ?? "当前模型"}</small></div>
          <Info size={14} />
        </header>
        <div className="composer-reasoning-mode" role="group" aria-label="推理强度显示模式">
          <button aria-pressed={preferences.mode === "simple"} onClick={() => changeMode("simple")} type="button">简洁</button>
          <button aria-pressed={preferences.mode === "advanced"} onClick={() => changeMode("advanced")} type="button">高级</button>
        </div>
        <p className="composer-reasoning-intro">{preferences.mode === "simple" ? "仅显示低、中、高三个常用层级。" : "显示当前模型提供的全部推理层级。"}</p>
        <div className="composer-reasoning-list" role="radiogroup" aria-label="推理强度">
          {effortChoices.map((choice) => {
            const selected = choice.value === configuredEffort;
            return <button
              aria-checked={selected}
              className={selected ? "selected" : undefined}
              disabled={saving === "model_reasoning_effort"}
              key={choice.value}
              onClick={() => void writeRuntimeSetting("model_reasoning_effort", choice.value)}
              role="radio"
              type="button"
            >
              <span className="composer-reasoning-radio" />
              <span><strong>{choice.label}</strong><small>{choice.description}</small></span>
              {selected ? <Check size={14} /> : null}
            </button>;
          })}
        </div>
        <footer className="composer-reasoning-footer"><Brain size={13} /><span>显示模式可在 设置 → 模型与 Provider 中修改。</span></footer>
      </section>
      {error ? <div className="composer-experience-error" role="alert">{error}</div> : null}
    </div>,
    document.body,
  ) : null;

  return <>{reasoningTrigger}{panel}</>;
}
