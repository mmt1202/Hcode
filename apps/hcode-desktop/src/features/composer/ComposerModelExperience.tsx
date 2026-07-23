import { Brain, Check, ChevronDown, CircleGauge, Cpu, Plus, Search, Settings2, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { onUserModelsChanged, readUserModels } from "../models/userModels";
import {
  onReasoningPreferencesChanged,
  readReasoningPreferences,
  reasoningDisplayValue,
  reasoningEffortChoices,
  reasoningEffortDescription,
  reasoningEffortLabel,
  writeReasoningPreferences,
  type ReasoningDisplayMode,
} from "../reasoning/reasoningPreferences";
import { buildComposerModelCatalog, type ComposerCatalogModel } from "./composerModelCatalog";

type OpenPanel = "model" | "reasoning" | null;

type PanelPosition = {
  bottom: number;
  left: number;
  width: number;
};

const SOURCE_LABELS: Record<ComposerCatalogModel["source"], string> = {
  configured: "当前",
  provider: "Provider",
  runtime: "Runtime",
  user: "用户",
};

export function ComposerModelExperience({
  onOpenModelSettings,
  runtime,
}: {
  onOpenModelSettings: () => void;
  runtime: AppServerRuntimeController;
}) {
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [modelQuery, setModelQuery] = useState("");
  const [preferences, setPreferences] = useState(readReasoningPreferences);
  const [userModels, setUserModels] = useState(readUserModels);
  const [reasoningHost, setReasoningHost] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState<PanelPosition>({ bottom: 64, left: 24, width: 360 });
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draftEffort, setDraftEffort] = useState("medium");
  const modelAnchorRef = useRef<HTMLElement | null>(null);
  const reasoningAnchorRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const configuredModel = String(runtime.config?.config.model ?? "");
  const configuredProviderRoute = String(runtime.config?.config.model_provider ?? "");
  const activeProviderId = configuredProviderRoute.startsWith("hcode:")
    ? configuredProviderRoute.slice("hcode:".length)
    : configuredProviderRoute || null;
  const models = useMemo(() => buildComposerModelCatalog({
    activeProviderId,
    configuredModel,
    providers: runtime.providerDefaults?.data ?? [],
    runtimeModels: runtime.modelList?.data ?? [],
    userModels,
  }), [activeProviderId, configuredModel, runtime.modelList?.data, runtime.providerDefaults?.data, userModels]);

  const selectedModel = models.find((model) => model.model.toLocaleLowerCase() === configuredModel.toLocaleLowerCase())
    ?? models.find((model) => model.isDefault)
    ?? models[0]
    ?? null;
  const selectedModelLabel = selectedModel?.displayName || configuredModel || "当前模型";
  const supportedEfforts = selectedModel?.supportedReasoningEfforts.length
    ? selectedModel.supportedReasoningEfforts
    : ["low", "medium", "high"];
  const rawConfiguredEffort = String(runtime.config?.config.model_reasoning_effort ?? selectedModel?.defaultReasoningEffort ?? "medium");
  const configuredEffort = supportedEfforts.includes(rawConfiguredEffort)
    ? rawConfiguredEffort
    : selectedModel?.defaultReasoningEffort || supportedEfforts[0] || rawConfiguredEffort;
  const effortChoices = reasoningEffortChoices(supportedEfforts, preferences.mode);
  const displayedConfiguredEffort = reasoningDisplayValue(supportedEfforts, preferences.mode, configuredEffort);
  const currentEffortLabel = effortChoices.find((choice) => choice.value === displayedConfiguredEffort)?.label ?? reasoningEffortLabel(displayedConfiguredEffort);
  const filteredModels = models.filter((model) => `${model.displayName} ${model.model} ${model.description}`.toLocaleLowerCase().includes(modelQuery.trim().toLocaleLowerCase()));
  const draftIndex = Math.max(0, effortChoices.findIndex((choice) => choice.value === draftEffort));
  const sliderProgress = effortChoices.length <= 1 ? 0 : (draftIndex / (effortChoices.length - 1)) * 100;
  const draftChoice = effortChoices[draftIndex] ?? effortChoices[0] ?? null;

  useEffect(() => onReasoningPreferencesChanged(setPreferences), []);
  useEffect(() => onUserModelsChanged(setUserModels), []);
  useEffect(() => {
    if (openPanel === "reasoning") setDraftEffort(displayedConfiguredEffort);
  }, [displayedConfiguredEffort, openPanel]);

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
      modelAnchorRef.current = button;
      setModelQuery("");
      setOpenPanel((current) => current === "model" ? null : "model");
    };
    document.addEventListener("click", interceptModelButton, true);
    return () => document.removeEventListener("click", interceptModelButton, true);
  }, []);

  useEffect(() => {
    if (!openPanel) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target instanceof Node ? event.target : null;
      if (!target || panelRef.current?.contains(target)) return;
      if (modelAnchorRef.current?.contains(target) || reasoningAnchorRef.current?.contains(target) || reasoningHost?.contains(target)) return;
      setOpenPanel(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenPanel(null);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [openPanel, reasoningHost]);

  useEffect(() => {
    if (!openPanel) return;
    const update = () => {
      const anchor = openPanel === "model"
        ? modelAnchorRef.current ?? document.querySelector<HTMLElement>(".composer-model-button")
        : reasoningAnchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const desiredWidth = openPanel === "model" ? 372 : 322;
      const width = Math.min(desiredWidth, Math.max(260, window.innerWidth - 24));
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
  }, [openPanel]);

  async function writeReasoningSetting(value: string): Promise<boolean> {
    setSaving("model_reasoning_effort");
    setError(null);
    try {
      await runtime.writeConfigValue({ keyPath: "model_reasoning_effort", value, mergeStrategy: "replace" });
      runtime.refresh();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "推理强度保存失败");
      return false;
    } finally {
      setSaving(null);
    }
  }

  async function selectModel(model: ComposerCatalogModel) {
    setSaving("model");
    setError(null);
    try {
      if (model.providerId) {
        const nextRoute = `hcode:${model.providerId}`;
        if (configuredProviderRoute !== nextRoute) {
          await runtime.writeConfigValue({ keyPath: "model_provider", value: nextRoute, mergeStrategy: "replace" });
        }
      }
      await runtime.writeConfigValue({ keyPath: "model", value: model.model, mergeStrategy: "replace" });
      runtime.refresh();
      setOpenPanel(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "模型切换失败");
    } finally {
      setSaving(null);
    }
  }

  async function commitReasoning(value: string) {
    if (!value || value === configuredEffort) return;
    await writeReasoningSetting(value);
  }

  function effortAtIndex(index: number): string {
    return effortChoices[Math.max(0, Math.min(index, effortChoices.length - 1))]?.value ?? displayedConfiguredEffort;
  }

  function changeMode(mode: ReasoningDisplayMode) {
    setPreferences(writeReasoningPreferences({ mode }));
  }

  const reasoningTrigger = reasoningHost ? createPortal(
    <button
      aria-expanded={openPanel === "reasoning"}
      className="composer-reasoning-trigger"
      onClick={(event) => {
        reasoningAnchorRef.current = event.currentTarget;
        setOpenPanel((current) => current === "reasoning" ? null : "reasoning");
      }}
      title={`推理强度：${currentEffortLabel}`}
      type="button"
    >
      <CircleGauge size={13} />
      <span>{currentEffortLabel}</span>
      <ChevronDown size={12} />
    </button>,
    reasoningHost,
  ) : null;

  const modelPanel = openPanel === "model" ? createPortal(
    <div
      className="composer-experience-popover composer-model-popover"
      ref={panelRef}
      style={{ bottom: position.bottom, left: position.left, width: position.width }}
    >
      <header className="composer-experience-heading">
        <div><span>选择模型</span><small>{models.length} 个可用模型 · Runtime / Provider / 用户</small></div>
        <button aria-label="管理模型" onClick={() => { setOpenPanel(null); onOpenModelSettings(); }} title="在设置中管理模型" type="button"><Settings2 size={13} /></button>
      </header>
      <label className="composer-model-search"><Search size={12} /><input autoFocus onChange={(event) => setModelQuery(event.target.value)} placeholder="搜索模型" value={modelQuery} /></label>
      <div className="composer-model-list" role="listbox" aria-label="已配置模型">
        {filteredModels.map((model) => {
          const selected = model.model.toLocaleLowerCase() === selectedModel?.model.toLocaleLowerCase();
          return <button
            aria-selected={selected}
            className={selected ? "selected" : undefined}
            disabled={saving === "model"}
            key={`${model.source}:${model.id}`}
            onClick={() => void selectModel(model)}
            role="option"
            type="button"
          >
            <span className="composer-model-icon"><Cpu size={13} /></span>
            <span className="composer-model-copy"><strong>{model.displayName || model.model}</strong><small>{model.description || model.model}</small></span>
            <span className={`composer-model-source is-${model.source}`}>{SOURCE_LABELS[model.source]}</span>
            {selected ? <Check className="composer-model-check" size={13} /> : null}
          </button>;
        })}
        {!filteredModels.length ? <div className="composer-model-empty"><Sparkles size={17} /><strong>{models.length ? "没有匹配模型" : "尚未配置模型"}</strong><span>模型会从 Runtime、Provider 默认值、当前配置和用户模型中自动合并。</span></div> : null}
      </div>
      <footer className="composer-model-footer">
        <button onClick={() => { setOpenPanel(null); onOpenModelSettings(); }} type="button"><Plus size={12} /><span><strong>添加或管理模型</strong><small>打开模型与 Provider 设置</small></span></button>
      </footer>
      {error ? <div className="composer-experience-error" role="alert">{error}</div> : null}
    </div>,
    document.body,
  ) : null;

  const sliderStyle = { "--reasoning-progress": `${sliderProgress}%` } as CSSProperties;
  const reasoningPanel = openPanel === "reasoning" ? createPortal(
    <div
      className="composer-experience-popover composer-reasoning-popover"
      ref={panelRef}
      style={{ bottom: position.bottom, left: position.left, width: position.width }}
    >
      <header className="composer-experience-heading">
        <div><span>推理强度</span><small>{selectedModelLabel}</small></div>
        <Brain size={13} />
      </header>
      <div className="composer-reasoning-mode" role="group" aria-label="推理强度显示模式">
        <button aria-pressed={preferences.mode === "simple"} onClick={() => changeMode("simple")} type="button">简洁</button>
        <button aria-pressed={preferences.mode === "advanced"} onClick={() => changeMode("advanced")} type="button">高级</button>
      </div>
      <div className="composer-reasoning-current">
        <span>当前强度</span>
        <strong>{draftChoice?.label ?? currentEffortLabel}</strong>
        <small>{draftChoice?.description ?? reasoningEffortDescription(draftEffort)}</small>
      </div>
      <div className="composer-reasoning-slider" style={sliderStyle}>
        <input
          aria-label="推理强度"
          disabled={saving === "model_reasoning_effort" || effortChoices.length <= 1}
          max={Math.max(0, effortChoices.length - 1)}
          min={0}
          onBlur={(event) => void commitReasoning(effortAtIndex(Number(event.currentTarget.value)))}
          onChange={(event) => setDraftEffort(effortAtIndex(Number(event.target.value)))}
          onKeyUp={(event) => {
            if (["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(event.key)) {
              void commitReasoning(effortAtIndex(Number(event.currentTarget.value)));
            }
          }}
          onPointerUp={(event) => void commitReasoning(effortAtIndex(Number(event.currentTarget.value)))}
          step={1}
          type="range"
          value={draftIndex}
        />
        <div className="composer-reasoning-ticks" style={{ gridTemplateColumns: `repeat(${Math.max(1, effortChoices.length)}, minmax(0, 1fr))` }}>
          {effortChoices.map((choice, index) => <button
            aria-label={`设为${choice.label}`}
            aria-pressed={choice.value === draftEffort}
            key={choice.value}
            onClick={() => {
              setDraftEffort(choice.value);
              void commitReasoning(choice.value);
            }}
            type="button"
          >
            <i className={index <= draftIndex ? "filled" : undefined} />
            <span>{choice.label}</span>
          </button>)}
        </div>
      </div>
      <p className="composer-reasoning-hint">{preferences.mode === "simple" ? "简洁模式固定显示低、中、高三个常用档位。" : "高级模式显示当前模型声明的全部推理档位。"}</p>
      {error ? <div className="composer-experience-error" role="alert">{error}</div> : null}
    </div>,
    document.body,
  ) : null;

  return <>{reasoningTrigger}{modelPanel}{reasoningPanel}</>;
}
