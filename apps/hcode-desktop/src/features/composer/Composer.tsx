import { Bot, Brain, Bug, ChevronDown, FileCode2, Hammer, Mic, Paperclip, Plus, Send, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { ComposerAttachment } from "./ComposerAttachment";
import { attachmentFromPath, type ComposerDraft, type ComposerMention } from "./composerTypes";
import { findComposerTrigger, replaceComposerTrigger } from "./triggers";
import type { HcodeLifecycleRequest } from "../hcode/lifecycleTypes";

type ComposerPanel = "access" | "add" | "harmony" | "model" | "skills" | null;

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

function createSuggestions(runtime: AppServerRuntimeController) {
  const skillItems = (runtime.skills?.data ?? []).flatMap((entry) => entry.skills).slice(0, 24).map((skill) => `$${skill.interface?.displayName ?? skill.name}`);
  const mcpItems = (runtime.mcpServers?.data ?? []).slice(0, 16).map((server) => `@mcp:${server.name}`);
  return {
    "/": ["/analyze", "/build", "/diagnose", "/migrate", "/review", "/search", "/skills", "/threads"],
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
  const [panel, setPanel] = useState<ComposerPanel>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const composerRef = useRef<HTMLElement>(null);
  const cursor = textareaRef.current?.selectionStart ?? draft.text.length;
  const suggestions = useMemo(() => createSuggestions(runtime), [runtime.mcpServers, runtime.skills]);
  const trigger = useMemo(() => findComposerTrigger(draft.text, cursor), [draft.text, cursor]);
  const visibleSuggestions = trigger ? suggestions[trigger.trigger].filter((item) => item.toLowerCase().includes(trigger.query.toLowerCase())) : [];
  const models = (runtime.modelList?.data ?? []).filter((model) => !model.hidden);
  const selectedModel = models.find((model) => model.model === modelLabel || model.id === modelLabel) ?? models.find((model) => model.isDefault) ?? null;
  const configuredEffort = String(runtime.config?.config.model_reasoning_effort ?? selectedModel?.defaultReasoningEffort ?? "medium");
  const approvalMode = String(runtime.config?.config.approval_policy ?? "on-request");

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

  async function submit() {
    const references = draft.attachments.map(({ path }) => `@${path.includes(" ") ? `"${path}"` : path}`).join(" ");
    const text = [references, draft.text.trim()].filter(Boolean).join("\n");
    if (!text || disabled || isSending) return;
    setIsSending(true);
    setDraft({ attachments: [], mentions: [], selectedSkillPaths: [], text: "" });
    try {
      await onSend(text);
    } catch (error) {
      setDraft((current) => ({ ...current, text }));
      throw error;
    } finally {
      setIsSending(false);
    }
  }

  function applySuggestion(item: string) {
    if (!trigger) return;
    const nextValue = replaceComposerTrigger(draft.text, trigger, item);
    const mentionKind: ComposerMention["kind"] = trigger.trigger === "/" ? "command" : trigger.trigger === "$" ? "skill" : item.startsWith("@mcp:") ? "mcp" : item === "@docs" ? "docs" : item === "@workspace" ? "workspace" : "file";
    const mention: ComposerMention = { kind: mentionKind, label: item, range: { start: trigger.start, end: trigger.start + item.length }, value: item };
    setDraft((current) => ({
      ...current,
      mentions: [...current.mentions.filter((entry) => entry.range.end <= trigger.start || entry.range.start >= trigger.end), mention],
      selectedSkillPaths: mentionKind === "skill" ? [...new Set([...current.selectedSkillPaths, item.slice(1)])] : current.selectedSkillPaths,
      text: nextValue,
    }));
    setHighlightedIndex(0);
    requestAnimationFrame(() => {
      const nextCursor = trigger.start + item.length;
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextCursor, nextCursor);
    });
  }

  function appendToken(token: string) {
    setDraft((current) => ({ ...current, text: `${current.text}${current.text && !current.text.endsWith(" ") ? " " : ""}${token} ` }));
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
    <section className="composer" aria-label="HCode 输入区" ref={composerRef}>
      {draft.attachments.length > 0 ? (
        <div className="composer-attachments">
          {draft.attachments.map((attachment) => <ComposerAttachment key={attachment.path} attachment={attachment} onRemove={() => setDraft((current) => ({ ...current, attachments: current.attachments.filter((item) => item.path !== attachment.path) }))} />)}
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
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void submit(); }
        }}
        disabled={disabled || isSending}
        placeholder="要求后续变更"
        rows={1}
      />
      {trigger ? (
        <div className="composer-trigger-popover">
          {visibleSuggestions.length > 0 ? visibleSuggestions.map((item, index) => (
            <button key={item} type="button" className={index === highlightedIndex ? "active" : undefined} onClick={() => applySuggestion(item)}>{item}</button>
          )) : <span>没有匹配项</span>}
        </div>
      ) : null}
      {panel ? (
        <div className={`composer-panel composer-panel-${panel}`}>
          {panel === "add" ? <AddPanel onFiles={() => void selectFiles()} onToken={appendToken} /> : null}
          {panel === "skills" ? <SkillsPanel runtime={runtime} onSelect={appendToken} /> : null}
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
          <button className="composer-model-button" type="button" aria-expanded={panel === "model"} onClick={() => setPanel(panel === "model" ? null : "model")}><span>{modelLabel}</span><span className="composer-effort">{effortLabels[configuredEffort] ?? configuredEffort}</span><ChevronDown size={15} /></button>
          <button className="composer-round-button" type="button" aria-label="语音输入"><Mic size={18} /></button>
          <button className="composer-send-button" type="button" aria-label="发送" disabled={disabled || isSending || (!draft.text.trim() && draft.attachments.length === 0)} onClick={() => void submit()}><Send size={18} /></button>
        </div>
      </footer>
    </section>
  );
}

function AddPanel({ onFiles, onToken }: { onFiles: () => void; onToken: (token: string) => void }) {
  return <div className="composer-menu-list"><button type="button" onClick={onFiles}><Paperclip size={17} /><span><strong>文件</strong><small>选择本地文件并添加到任务</small></span></button><button type="button" onClick={() => onToken("@docs")}><FileCode2 size={17} /><span><strong>文档</strong><small>引用 HCode 文档索引</small></span></button><button type="button" onClick={() => onToken("@mcp:")}><Bot size={17} /><span><strong>MCP</strong><small>选择已连接的 MCP 工具</small></span></button></div>;
}

function SkillsPanel({ onSelect, runtime }: { onSelect: (token: string) => void; runtime: AppServerRuntimeController }) {
  const skills = (runtime.skills?.data ?? []).flatMap((entry) => entry.skills);
  return <div className="composer-menu-list composer-skills-list">{skills.length ? skills.map((skill) => <button key={`${skill.path}-${skill.name}`} type="button" onClick={() => onSelect(`$${skill.name}`)}><Sparkles size={17} /><span><strong>{skill.interface?.displayName ?? skill.name}</strong><small>{skill.description || skill.path}</small></span></button>) : <p>当前 app-server 未返回 Skills</p>}</div>;
}

function HarmonyPanel({ onRun }: { onRun: (request: HcodeLifecycleRequest) => Promise<void> }) {
  const [abilityName, setAbilityName] = useState("EntryAbility");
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
